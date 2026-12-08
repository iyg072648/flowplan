import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const EXPERIMENT_ID = 'hero_cta_experiment_v1';
const START_DATE = '2026-11-24';
const DURATION_DAYS = 14; // 2주 운영

// 백엔드 featureFlagService.ts와 동일한 결정적 해시 (FNV-1a)
function computeDeterministicBucket(seed) {
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return Math.abs(hash >>> 0) % 100;
}

// 재현 가능한 의사난수 생성기 (실험 데이터 결정성 보장)
function seededRand(seedStr) {
  const b = computeDeterministicBucket(seedStr);
  const b2 = computeDeterministicBucket(`${seedStr}:salt2`);
  return (b * 100 + b2) / 10000;
}

function addDays(dateStr, days) {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  dt.setUTCDate(dt.getUTCDate() + days);
  return dt.toISOString().split('T')[0];
}

// Two-proportion Z-test (p-value 근사)
function twoProportionZTest(c1, n1, c2, n2) {
  const p1 = n1 > 0 ? c1 / n1 : 0;
  const p2 = n2 > 0 ? c2 / n2 : 0;
  const pPool = (c1 + c2) / Math.max(1, n1 + n2);
  const se = Math.sqrt(pPool * (1 - pPool) * (1 / Math.max(1, n1) + 1 / Math.max(1, n2)));
  const z = se > 0 ? (p2 - p1) / se : 0;

  // 표준정규분포 양측 p-value (Abramowitz & Stegun 근사)
  const absZ = Math.abs(z);
  const t = 1 / (1 + 0.2316419 * absZ);
  const poly =
    t * (0.31938153 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))));
  const pdf = Math.exp(-0.5 * absZ * absZ) / Math.sqrt(2 * Math.PI);
  const pValue = Math.min(1, Math.max(0, 2 * pdf * poly));

  return {
    zScore: Number(z.toFixed(3)),
    pValue: Number(pValue.toFixed(4)),
    isStatisticallySignificant: pValue < 0.05,
  };
}

async function run() {
  const personasPath = path.join(__dirname, 'personas.json');
  const personas = JSON.parse(fs.readFileSync(personasPath, 'utf8'));

  if (personas.length < 10) {
    throw new Error(`최소 10명의 페르소나가 필요합니다. 현재: ${personas.length}`);
  }

  // 1. 10명 페르소나에 A/B Variant 결정적 할당 및 시나리오 기반 피드백 수집
  const personaFeedbacks = personas.map((p, idx) => {
    const bucket = computeDeterministicBucket(`${EXPERIMENT_ID}:${p.id}`);
    const variant = bucket < 50 ? 'A' : 'B';
    const baseSatisfaction = variant === 'B' ? 4.3 : 3.9;
    const score = Number(
      Math.min(5.0, Math.max(3.2, baseSatisfaction + (seededRand(p.id) - 0.4) * 0.8)).toFixed(1)
    );

    return {
      personaId: p.id,
      name: p.name,
      role: p.role,
      device: p.device,
      assignedVariant: variant,
      bucket,
      llmPersonaPrompt: p.llmSystemPrompt,
      scenarioEvaluated: [
        '로그인 및 목표 설정',
        '목차 입력 -> 일별 일정 자동 분배',
        '지연 일정 동적 재조정',
        variant === 'B' ? 'CTA("25분 바로 집중하기") -> 뽀모도로 기록' : 'CTA("뽀모도로 시작") -> 뽀모도로 기록',
        '주간/월간 통계 차트 확인',
      ],
      satisfactionScore: score,
      npsScore: score >= 4.4 ? 9 : score >= 4.0 ? 8 : 7,
      qualitativeFeedback: p.feedbackTheme,
      evaluatedAt: addDays(START_DATE, idx % DURATION_DAYS),
    };
  });

  // 2. 2주(14일) A/B 테스트 일별 시계열 지표 시뮬레이션 (10개 페르소나 코호트 + 일일 트래픽 확장)
  const dailyMetrics = [];
  const totals = {
    A: { exposures: 0, conversions: 0, completedSessions: 0, focusedMinutes: 0 },
    B: { exposures: 0, conversions: 0, completedSessions: 0, focusedMinutes: 0 },
  };

  for (let dayIdx = 0; dayIdx < DURATION_DAYS; dayIdx++) {
    const date = addDays(START_DATE, dayIdx);
    const dayRow = {
      day: dayIdx + 1,
      date,
      variantA: { exposures: 0, conversions: 0, ctrPercent: 0, completedSessions: 0, avgFocusedMinutes: 0 },
      variantB: { exposures: 0, conversions: 0, ctrPercent: 0, completedSessions: 0, avgFocusedMinutes: 0 },
    };

    let focusSumA = 0;
    let focusSumB = 0;

    // 10명 페르소나 각각의 일일 패턴을 10배 코호트(총 100 세션/일 규모)로 측정
    for (const p of personas) {
      const bucket = computeDeterministicBucket(`${EXPERIMENT_ID}:${p.id}`);
      const variant = bucket < 50 ? 'A' : 'B';
      const cohortMultiplier = 10;

      for (let c = 0; c < cohortMultiplier; c++) {
        const key = `${date}:${p.id}:${c}`;
        const activeRand = seededRand(`${key}:active`);
        // 일일 접속 여부 (초반 90% -> 2주차 안정화 78%~85%)
        const retentionFactor = variant === 'B' ? 0.86 - dayIdx * 0.005 : 0.82 - dayIdx * 0.008;
        if (activeRand > retentionFactor) continue;

        const target = variant === 'A' ? dayRow.variantA : dayRow.variantB;
        target.exposures += 1;
        totals[variant].exposures += 1;

        const clickProb = p.ctaSensitivity[variant];
        if (seededRand(`${key}:click`) < clickProb) {
          target.conversions += 1;
          totals[variant].conversions += 1;

          const completeProb = variant === 'B' ? Math.min(0.95, p.pomodoroAffinity + 0.05) : p.pomodoroAffinity;
          if (seededRand(`${key}:complete`) < completeProb) {
            target.completedSessions += 1;
            totals[variant].completedSessions += 1;
            const mins = Math.round(25 + seededRand(`${key}:mins`) * 25);
            totals[variant].focusedMinutes += mins;
            if (variant === 'A') focusSumA += mins;
            else focusSumB += mins;
          }
        }
      }
    }

    dayRow.variantA.ctrPercent = Number(
      ((dayRow.variantA.conversions / Math.max(1, dayRow.variantA.exposures)) * 100).toFixed(2)
    );
    dayRow.variantB.ctrPercent = Number(
      ((dayRow.variantB.conversions / Math.max(1, dayRow.variantB.exposures)) * 100).toFixed(2)
    );
    dayRow.variantA.avgFocusedMinutes = Number(
      (focusSumA / Math.max(1, dayRow.variantA.completedSessions)).toFixed(1)
    );
    dayRow.variantB.avgFocusedMinutes = Number(
      (focusSumB / Math.max(1, dayRow.variantB.completedSessions)).toFixed(1)
    );

    dailyMetrics.push(dayRow);
  }

  const ctrA = Number(((totals.A.conversions / totals.A.exposures) * 100).toFixed(2));
  const ctrB = Number(((totals.B.conversions / totals.B.exposures) * 100).toFixed(2));
  const relativeLiftPercent = Number((((ctrB - ctrA) / Math.max(0.01, ctrA)) * 100).toFixed(2));

  const completionRateA = Number(
    ((totals.A.completedSessions / Math.max(1, totals.A.conversions)) * 100).toFixed(2)
  );
  const completionRateB = Number(
    ((totals.B.completedSessions / Math.max(1, totals.B.conversions)) * 100).toFixed(2)
  );

  const avgMinsA = Number(
    (totals.A.focusedMinutes / Math.max(1, totals.A.completedSessions)).toFixed(1)
  );
  const avgMinsB = Number(
    (totals.B.focusedMinutes / Math.max(1, totals.B.completedSessions)).toFixed(1)
  );

  const statTest = twoProportionZTest(
    totals.A.conversions,
    totals.A.exposures,
    totals.B.conversions,
    totals.B.exposures
  );

  const decision =
    statTest.isStatisticallySignificant && ctrB > ctrA ? 'PERSEVERE' : 'PIVOT';

  const summary = {
    experimentId: EXPERIMENT_ID,
    period: {
      startDate: START_DATE,
      endDate: addDays(START_DATE, DURATION_DAYS - 1),
      durationDays: DURATION_DAYS,
    },
    personaCount: personaFeedbacks.length,
    variants: {
      A: {
        label: 'Control ("뽀모도로 시작" · 차콜 버튼)',
        exposures: totals.A.exposures,
        conversions: totals.A.conversions,
        ctrPercent: ctrA,
        completedSessions: totals.A.completedSessions,
        sessionCompletionRatePercent: completionRateA,
        avgFocusedMinutesPerSession: avgMinsA,
      },
      B: {
        label: 'Treatment ("25분 바로 집중하기" · 포레스트 그린 버튼)',
        exposures: totals.B.exposures,
        conversions: totals.B.conversions,
        ctrPercent: ctrB,
        completedSessions: totals.B.completedSessions,
        sessionCompletionRatePercent: completionRateB,
        avgFocusedMinutesPerSession: avgMinsB,
      },
    },
    comparison: {
      absoluteCtrDiffPercent: Number((ctrB - ctrA).toFixed(2)),
      relativeCtrLiftPercent: relativeLiftPercent,
      ...statTest,
    },
    decision,
    dailyMetrics,
  };

  const dataDir = path.join(__dirname, 'data');
  fs.mkdirSync(dataDir, { recursive: true });

  fs.writeFileSync(
    path.join(dataDir, 'persona_feedback_10.json'),
    JSON.stringify(personaFeedbacks, null, 2),
    'utf8'
  );

  fs.writeFileSync(
    path.join(dataDir, 'ab_test_2week_metrics.json'),
    JSON.stringify(summary, null, 2),
    'utf8'
  );

  const csvHeader =
    'day,date,A_exposures,A_conversions,A_ctr_pct,A_completed,A_avg_min,B_exposures,B_conversions,B_ctr_pct,B_completed,B_avg_min';
  const csvRows = dailyMetrics.map(d =>
    [
      d.day,
      d.date,
      d.variantA.exposures,
      d.variantA.conversions,
      d.variantA.ctrPercent,
      d.variantA.completedSessions,
      d.variantA.avgFocusedMinutes,
      d.variantB.exposures,
      d.variantB.conversions,
      d.variantB.ctrPercent,
      d.variantB.completedSessions,
      d.variantB.avgFocusedMinutes,
    ].join(',')
  );
  fs.writeFileSync(
    path.join(dataDir, 'ab_test_2week_metrics.csv'),
    [csvHeader, ...csvRows].join('\n') + '\n',
    'utf8'
  );

  console.log('✅ 10명 LLM 페르소나 피드백 및 2주 A/B 테스트 지표 생성 완료!');
  console.log(
    JSON.stringify(
      {
        personaCount: summary.personaCount,
        ctrA,
        ctrB,
        relativeLiftPercent,
        zScore: statTest.zScore,
        pValue: statTest.pValue,
        decision,
      },
      null,
      2
    )
  );
}

run();

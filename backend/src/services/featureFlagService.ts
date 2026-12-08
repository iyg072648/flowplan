export interface FeatureFlagConfig {
  key: string;
  description: string;
  envKey: string;
  defaultEnabled: boolean;
  allowlistUsers: string[];
  rolloutPercent: number; // 0 ~ 100
}

export interface EvaluatedFlag {
  key: string;
  enabled: boolean;
  reason: 'ENV_OVERRIDE' | 'USER_ALLOWLIST' | 'ROLLOUT_BUCKET' | 'DEFAULT';
}

export type ABVariant = 'A' | 'B';

export interface ExperimentAssignment {
  experimentId: string;
  userId: string;
  variant: ABVariant;
  bucket: number; // 0 ~ 99
  label: string;
}

export interface ExperimentEvent {
  id: string;
  experimentId: string;
  userId: string;
  variant: ABVariant;
  eventType: 'exposure' | 'conversion';
  timestamp: string;
  metadata?: Record<string, unknown>;
}

export const DEFAULT_FEATURE_FLAGS: FeatureFlagConfig[] = [
  {
    key: 'pomodoro_timer',
    description: '뽀모도로 집중 타이머 모달 및 과제별 집중 버튼 활성화',
    envKey: 'FF_POMODORO_TIMER',
    defaultEnabled: true,
    allowlistUsers: ['admin', 'beta_tester'],
    rolloutPercent: 100,
  },
  {
    key: 'smart_reschedule',
    description: '밀린 일정 균등 재조정 배너 및 자동 재배치 기능',
    envKey: 'FF_SMART_RESCHEDULE',
    defaultEnabled: true,
    allowlistUsers: ['admin', 'beta_tester'],
    rolloutPercent: 100,
  },
  {
    key: 'weekly_streak_widget',
    description: '대시보드 이번 주 집중 현황 및 연속 학습 스트릭 위젯',
    envKey: 'FF_WEEKLY_STREAK_WIDGET',
    defaultEnabled: true,
    allowlistUsers: ['admin', 'beta_tester'],
    rolloutPercent: 100,
  },
  {
    key: 'study_guide_card',
    description: '대시보드 맞춤형 학습 가이드 카드 표시',
    envKey: 'FF_STUDY_GUIDE_CARD',
    defaultEnabled: true,
    allowlistUsers: ['admin', 'beta_tester'],
    rolloutPercent: 50,
  },
];

/**
 * 결정적 문자열 해시 (0 ~ 99 버킷 반환)
 * 동일한 key + userId 조합은 언제 어디서나 동일한 버킷으로 할당됩니다.
 */
export function computeDeterministicBucket(seed: string): number {
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return Math.abs(hash >>> 0) % 100;
}

/**
 * 단일 Feature Flag 평가
 * 우선순위: 1) 환경변수(FF_*) -> 2) 대상 사용자 allowlist -> 3) 롤아웃 비율 버킷 -> 4) 기본값
 */
export function evaluateFeatureFlag(
  flag: FeatureFlagConfig,
  userId: string,
  env: Record<string, string | undefined> = process.env
): EvaluatedFlag {
  const envVal = env[flag.envKey];
  if (envVal !== undefined && envVal !== '') {
    const normalized = envVal.trim().toLowerCase();
    return {
      key: flag.key,
      enabled: normalized === 'true' || normalized === '1' || normalized === 'on',
      reason: 'ENV_OVERRIDE',
    };
  }

  // 환경변수 기반 추가 대상 사용자 목록 (예: FF_ALLOWLIST_USERS=minsu,jiwon)
  const globalAllowlist = (env.FF_ALLOWLIST_USERS || '')
    .split(',')
    .map(u => u.trim())
    .filter(Boolean);

  if (
    userId &&
    (flag.allowlistUsers.includes(userId) || globalAllowlist.includes(userId))
  ) {
    return {
      key: flag.key,
      enabled: true,
      reason: 'USER_ALLOWLIST',
    };
  }

  if (flag.rolloutPercent >= 100) {
    return { key: flag.key, enabled: flag.defaultEnabled, reason: 'DEFAULT' };
  }
  if (flag.rolloutPercent <= 0) {
    return { key: flag.key, enabled: false, reason: 'ROLLOUT_BUCKET' };
  }

  const bucket = computeDeterministicBucket(`${flag.key}:${userId || 'anonymous'}`);
  return {
    key: flag.key,
    enabled: bucket < flag.rolloutPercent,
    reason: 'ROLLOUT_BUCKET',
  };
}

/**
 * 전체 Feature Flag 일괄 평가
 */
export function evaluateAllFlags(
  userId: string,
  env: Record<string, string | undefined> = process.env,
  flags: FeatureFlagConfig[] = DEFAULT_FEATURE_FLAGS
): Record<string, EvaluatedFlag> {
  const result: Record<string, EvaluatedFlag> = {};
  for (const flag of flags) {
    result[flag.key] = evaluateFeatureFlag(flag, userId, env);
  }
  return result;
}

/**
 * A/B 테스트 Variant 할당 (2개 Variant: A=Control, B=Treatment)
 * 동일 userId는 항상 동일한 Variant를 보장합니다.
 */
export function assignABVariant(
  experimentId: string,
  userId: string,
  splitPercentA = 50
): ExperimentAssignment {
  const bucket = computeDeterministicBucket(`${experimentId}:${userId || 'anonymous'}`);
  const variant: ABVariant = bucket < splitPercentA ? 'A' : 'B';
  return {
    experimentId,
    userId: userId || 'anonymous',
    variant,
    bucket,
    label: variant === 'A' ? 'Control (기본 CTA)' : 'Treatment (강조 집중 CTA)',
  };
}

// 인메모리 실험 이벤트 저장소 (실행 중 추적 및 리포트 집계)
const experimentEvents: ExperimentEvent[] = [];

export function recordExperimentEvent(input: {
  experimentId: string;
  userId: string;
  variant: ABVariant;
  eventType: 'exposure' | 'conversion';
  metadata?: Record<string, unknown>;
}): ExperimentEvent {
  const evt: ExperimentEvent = {
    id: `evt_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    experimentId: input.experimentId,
    userId: input.userId,
    variant: input.variant,
    eventType: input.eventType,
    timestamp: new Date().toISOString(),
    metadata: input.metadata,
  };
  experimentEvents.push(evt);
  return evt;
}

export function getExperimentSummary(experimentId: string) {
  const filtered = experimentEvents.filter(e => e.experimentId === experimentId);
  const stats = {
    A: { exposures: 0, conversions: 0, conversionRate: 0 },
    B: { exposures: 0, conversions: 0, conversionRate: 0 },
  };

  for (const evt of filtered) {
    if (evt.eventType === 'exposure') stats[evt.variant].exposures += 1;
    if (evt.eventType === 'conversion') stats[evt.variant].conversions += 1;
  }

  for (const v of ['A', 'B'] as ABVariant[]) {
    const exp = stats[v].exposures;
    stats[v].conversionRate = exp > 0 ? Number(((stats[v].conversions / exp) * 100).toFixed(2)) : 0;
  }

  return {
    experimentId,
    totalEvents: filtered.length,
    variants: stats,
    recentEvents: filtered.slice(-20),
  };
}

export function clearExperimentEvents(): void {
  experimentEvents.length = 0;
}

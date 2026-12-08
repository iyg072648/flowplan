import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_FEATURE_FLAGS,
  evaluateFeatureFlag,
  evaluateAllFlags,
  assignABVariant,
  recordExperimentEvent,
  getExperimentSummary,
  clearExperimentEvents,
} from './featureFlagService';

test('Feature Flag 1: 최소 3개 이상(4개)의 Feature Flag가 정의되어 있다', () => {
  assert.ok(DEFAULT_FEATURE_FLAGS.length >= 4);
  const keys = DEFAULT_FEATURE_FLAGS.map(f => f.key);
  assert.ok(keys.includes('pomodoro_timer'));
  assert.ok(keys.includes('smart_reschedule'));
  assert.ok(keys.includes('weekly_streak_widget'));
  assert.ok(keys.includes('study_guide_card'));
});

test('Feature Flag 2: 환경 변수(FF_*) 오버라이드가 최우선으로 적용된다', () => {
  const pomodoroFlag = DEFAULT_FEATURE_FLAGS.find(f => f.key === 'pomodoro_timer')!;
  const offResult = evaluateFeatureFlag(pomodoroFlag, 'beta_tester', {
    FF_POMODORO_TIMER: 'false',
  });
  assert.equal(offResult.enabled, false);
  assert.equal(offResult.reason, 'ENV_OVERRIDE');

  const onResult = evaluateFeatureFlag(pomodoroFlag, 'random_user', {
    FF_POMODORO_TIMER: 'true',
  });
  assert.equal(onResult.enabled, true);
  assert.equal(onResult.reason, 'ENV_OVERRIDE');
});

test('Feature Flag 3: 대상 사용자(allowlist) 기준으로 특정 사용자에게만 플래그를 활성화한다', () => {
  const betaFlag = {
    key: 'study_guide_card',
    description: '테스트 플래그',
    envKey: 'FF_STUDY_GUIDE_CARD',
    defaultEnabled: false,
    allowlistUsers: ['vip_user'],
    rolloutPercent: 0,
  };

  const vipEval = evaluateFeatureFlag(betaFlag, 'vip_user', {});
  assert.equal(vipEval.enabled, true);
  assert.equal(vipEval.reason, 'USER_ALLOWLIST');

  const globalAllowEval = evaluateFeatureFlag(betaFlag, 'minsu', {
    FF_ALLOWLIST_USERS: 'minsu,jiwon',
  });
  assert.equal(globalAllowEval.enabled, true);
  assert.equal(globalAllowEval.reason, 'USER_ALLOWLIST');

  const normalEval = evaluateFeatureFlag(betaFlag, 'normal_user', {});
  assert.equal(normalEval.enabled, false);
});

test('A/B 테스트 1: 동일 사용자는 100회 반복 조회해도 항상 동일한 Variant에 할당된다 (일관성 검증)', () => {
  const first = assignABVariant('hero_cta_experiment_v1', 'user_minsu_01');
  for (let i = 0; i < 100; i++) {
    const next = assignABVariant('hero_cta_experiment_v1', 'user_minsu_01');
    assert.equal(next.variant, first.variant);
    assert.equal(next.bucket, first.bucket);
  }
});

test('A/B 테스트 2: 1,000명 할당 시 Variant A/B가 균형 있게 분배된다 (40%~60% 범위)', () => {
  let countA = 0;
  let countB = 0;
  for (let i = 0; i < 1000; i++) {
    const res = assignABVariant('hero_cta_experiment_v1', `student_${i}`);
    if (res.variant === 'A') countA++;
    else countB++;
  }
  assert.ok(countA >= 400 && countA <= 600, `Variant A 분포 이상: ${countA}`);
  assert.ok(countB >= 400 && countB <= 600, `Variant B 분포 이상: ${countB}`);
});

test('A/B 테스트 3: 노출(exposure) 및 전환(conversion) 이벤트 추적 및 전환율 계산 검증', () => {
  clearExperimentEvents();

  recordExperimentEvent({
    experimentId: 'hero_cta_experiment_v1',
    userId: 'u1',
    variant: 'A',
    eventType: 'exposure',
  });
  recordExperimentEvent({
    experimentId: 'hero_cta_experiment_v1',
    userId: 'u2',
    variant: 'A',
    eventType: 'exposure',
  });
  recordExperimentEvent({
    experimentId: 'hero_cta_experiment_v1',
    userId: 'u1',
    variant: 'A',
    eventType: 'conversion',
  });
  recordExperimentEvent({
    experimentId: 'hero_cta_experiment_v1',
    userId: 'u3',
    variant: 'B',
    eventType: 'exposure',
  });
  recordExperimentEvent({
    experimentId: 'hero_cta_experiment_v1',
    userId: 'u3',
    variant: 'B',
    eventType: 'conversion',
  });

  const summary = getExperimentSummary('hero_cta_experiment_v1');
  assert.equal(summary.totalEvents, 5);
  assert.equal(summary.variants.A.exposures, 2);
  assert.equal(summary.variants.A.conversions, 1);
  assert.equal(summary.variants.A.conversionRate, 50);
  assert.equal(summary.variants.B.exposures, 1);
  assert.equal(summary.variants.B.conversions, 1);
  assert.equal(summary.variants.B.conversionRate, 100);

  const allFlags = evaluateAllFlags('beta_tester', {});
  assert.equal(Object.keys(allFlags).length, 4);
});

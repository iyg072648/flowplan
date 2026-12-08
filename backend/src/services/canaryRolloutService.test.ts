import test from 'node:test';
import assert from 'node:assert/strict';
import { executeCanaryRollout } from './canaryRolloutService';

test('Canary 시나리오 1: 1% -> 10% -> 50% -> 100% 모든 단계 헬스체크 통과 시 100% 롤아웃 완료', () => {
  const result = executeCanaryRollout(stagePercent => ({
    stagePercent,
    httpStatus: 200,
    errorRatePercent: 0.1,
    p95LatencyMs: 180,
  }));

  assert.equal(result.finalStatus, 'COMPLETED_100');
  assert.equal(result.activeCanaryPercent, 100);
  assert.equal(result.activeStablePercent, 0);
  assert.equal(result.failedStagePercent, null);
  assert.equal(result.logs.length, 4);
  assert.deepEqual(
    result.logs.map(l => l.stagePercent),
    [1, 10, 50, 100]
  );
});

test('Canary 시나리오 2: 10% 단계에서 에러율 급증(3.5%) 감지 시 즉시 Stable 100% 자동 롤백', () => {
  const result = executeCanaryRollout(stagePercent => {
    if (stagePercent === 10) {
      return {
        stagePercent,
        httpStatus: 200,
        errorRatePercent: 3.5, // 임계치 1.0% 초과
        p95LatencyMs: 220,
      };
    }
    return {
      stagePercent,
      httpStatus: 200,
      errorRatePercent: 0.2,
      p95LatencyMs: 160,
    };
  });

  assert.equal(result.finalStatus, 'ROLLED_BACK');
  assert.equal(result.activeCanaryPercent, 0);
  assert.equal(result.activeStablePercent, 100);
  assert.equal(result.failedStagePercent, 10);
  assert.equal(result.logs.length, 2); // 1% 통과, 10% 실패 후 중단
  assert.equal(result.logs[1].status, 'FAILED_ROLLBACK');
});

test('Canary 시나리오 3: 50% 단계에서 /health HTTP 503 장애 발생 시 즉시 자동 롤백', () => {
  const result = executeCanaryRollout(stagePercent => {
    if (stagePercent === 50) {
      return {
        stagePercent,
        httpStatus: 503,
        errorRatePercent: 12.0,
        p95LatencyMs: 2500,
      };
    }
    return {
      stagePercent,
      httpStatus: 200,
      errorRatePercent: 0.0,
      p95LatencyMs: 140,
    };
  });

  assert.equal(result.finalStatus, 'ROLLED_BACK');
  assert.equal(result.activeCanaryPercent, 0);
  assert.equal(result.activeStablePercent, 100);
  assert.equal(result.failedStagePercent, 50);
  assert.equal(result.logs.length, 3); // 1%, 10% 통과 -> 50% 롤백
});

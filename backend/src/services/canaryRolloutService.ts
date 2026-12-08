export interface CanaryStageHealth {
  stagePercent: number;
  httpStatus: number;
  errorRatePercent: number;
  p95LatencyMs: number;
}

export interface CanaryThresholds {
  maxErrorRatePercent: number;
  maxP95LatencyMs: number;
}

export interface CanaryStageLog {
  stagePercent: number;
  status: 'PASSED' | 'FAILED_ROLLBACK';
  httpStatus: number;
  errorRatePercent: number;
  p95LatencyMs: number;
  reason: string;
}

export interface CanaryRolloutResult {
  finalStatus: 'COMPLETED_100' | 'ROLLED_BACK';
  activeCanaryPercent: number;
  activeStablePercent: number;
  failedStagePercent: number | null;
  logs: CanaryStageLog[];
}

export const CANARY_STAGES = [1, 10, 50, 100] as const;

export const DEFAULT_CANARY_THRESHOLDS: CanaryThresholds = {
  maxErrorRatePercent: 1.0,
  maxP95LatencyMs: 1000,
};

/**
 * Canary 1% -> 10% -> 50% -> 100% 단계별 롤아웃 및 헬스체크 기반 자동 롤백 평가 엔진
 */
export function executeCanaryRollout(
  healthProbe: (stagePercent: number) => CanaryStageHealth,
  thresholds: CanaryThresholds = DEFAULT_CANARY_THRESHOLDS
): CanaryRolloutResult {
  const logs: CanaryStageLog[] = [];

  for (const stage of CANARY_STAGES) {
    const health = healthProbe(stage);
    const isHttpOk = health.httpStatus === 200;
    const isErrorOk = health.errorRatePercent <= thresholds.maxErrorRatePercent;
    const isLatencyOk = health.p95LatencyMs <= thresholds.maxP95LatencyMs;

    if (!isHttpOk || !isErrorOk || !isLatencyOk) {
      const reasons: string[] = [];
      if (!isHttpOk) reasons.push(`HTTP ${health.httpStatus} (기대: 200)`);
      if (!isErrorOk) {
        reasons.push(
          `에러율 ${health.errorRatePercent}% > 임계치 ${thresholds.maxErrorRatePercent}%`
        );
      }
      if (!isLatencyOk) {
        reasons.push(
          `P95 지연 ${health.p95LatencyMs}ms > 임계치 ${thresholds.maxP95LatencyMs}ms`
        );
      }

      logs.push({
        stagePercent: stage,
        status: 'FAILED_ROLLBACK',
        httpStatus: health.httpStatus,
        errorRatePercent: health.errorRatePercent,
        p95LatencyMs: health.p95LatencyMs,
        reason: `헬스체크 실패 (${reasons.join(', ')}) -> Stable 100% 자동 롤백`,
      });

      return {
        finalStatus: 'ROLLED_BACK',
        activeCanaryPercent: 0,
        activeStablePercent: 100,
        failedStagePercent: stage,
        logs,
      };
    }

    logs.push({
      stagePercent: stage,
      status: 'PASSED',
      httpStatus: health.httpStatus,
      errorRatePercent: health.errorRatePercent,
      p95LatencyMs: health.p95LatencyMs,
      reason: `헬스체크 정상 (HTTP 200, 에러율 ${health.errorRatePercent}%, P95 ${health.p95LatencyMs}ms)`,
    });
  }

  return {
    finalStatus: 'COMPLETED_100',
    activeCanaryPercent: 100,
    activeStablePercent: 0,
    failedStagePercent: null,
    logs,
  };
}

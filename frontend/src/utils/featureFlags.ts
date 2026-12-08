import { getApiBaseUrl } from '../store/flowPlanStore';

export type FeatureFlagKey =
  | 'pomodoro_timer'
  | 'smart_reschedule'
  | 'weekly_streak_widget'
  | 'study_guide_card';

export interface ClientFlagDefinition {
  key: FeatureFlagKey;
  label: string;
  description: string;
  envKey: string;
  defaultEnabled: boolean;
  allowlistUsers: string[];
  rolloutPercent: number;
}

export const CLIENT_FEATURE_FLAGS: ClientFlagDefinition[] = [
  {
    key: 'pomodoro_timer',
    label: '뽀모도로 집중 타이머',
    description: '홈 포커스 카드 및 과제별 집중 타이머 버튼 노출',
    envKey: 'VITE_FF_POMODORO_TIMER',
    defaultEnabled: true,
    allowlistUsers: ['admin', 'beta_tester'],
    rolloutPercent: 100,
  },
  {
    key: 'smart_reschedule',
    label: '지연 일정 자동 재조정',
    description: '밀린 학습 감지 배너 및 남은 기간 균등 재배치 기능',
    envKey: 'VITE_FF_SMART_RESCHEDULE',
    defaultEnabled: true,
    allowlistUsers: ['admin', 'beta_tester'],
    rolloutPercent: 100,
  },
  {
    key: 'weekly_streak_widget',
    label: '주간 집중 스트릭 위젯',
    description: '대시보드 이번 주 집중 시간 및 연속 학습 스트릭 카드',
    envKey: 'VITE_FF_WEEKLY_STREAK_WIDGET',
    defaultEnabled: true,
    allowlistUsers: ['admin', 'beta_tester'],
    rolloutPercent: 100,
  },
  {
    key: 'study_guide_card',
    label: '맞춤형 학습 가이드',
    description: '진도율 기반 학습 코칭 가이드 카드 표시',
    envKey: 'VITE_FF_STUDY_GUIDE_CARD',
    defaultEnabled: true,
    allowlistUsers: ['admin', 'beta_tester'],
    rolloutPercent: 100,
  },
];

export type ABVariant = 'A' | 'B';

export interface ClientExperimentEvent {
  id: string;
  experimentId: string;
  userId: string;
  variant: ABVariant;
  eventType: 'exposure' | 'conversion';
  timestamp: string;
}

const FLAG_OVERRIDE_STORAGE_KEY = 'flowplan_feature_flag_overrides_v1';
const EXPERIMENT_LOG_STORAGE_KEY = 'flowplan_experiment_events_v1';

export const HERO_CTA_EXPERIMENT_ID = 'hero_cta_experiment_v1';

/**
 * 결정적 해시 (백엔드 featureFlagService.ts와 동일한 FNV-1a 알고리즘)
 */
export function computeDeterministicBucket(seed: string): number {
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return Math.abs(hash >>> 0) % 100;
}

export function loadFlagOverrides(): Partial<Record<FeatureFlagKey, boolean>> {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return {};
    const raw = window.localStorage.getItem(FLAG_OVERRIDE_STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export function saveFlagOverride(key: FeatureFlagKey, enabled: boolean): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    const current = loadFlagOverrides();
    current[key] = enabled;
    window.localStorage.setItem(FLAG_OVERRIDE_STORAGE_KEY, JSON.stringify(current));
  } catch {
    // ignore storage errors
  }
}

export function evaluateClientFlags(userId: string): Record<FeatureFlagKey, boolean> {
  const overrides = loadFlagOverrides();
  const env = ((import.meta as any)?.env || {}) as Record<string, string | undefined>;
  const result = {} as Record<FeatureFlagKey, boolean>;

  for (const def of CLIENT_FEATURE_FLAGS) {
    // 1. 사용자 로컬 토글 오버라이드
    if (typeof overrides[def.key] === 'boolean') {
      result[def.key] = overrides[def.key]!;
      continue;
    }
    // 2. 환경변수 오버라이드 (VITE_FF_*)
    const envVal = env[def.envKey];
    if (envVal !== undefined && envVal !== '') {
      const norm = envVal.trim().toLowerCase();
      result[def.key] = norm === 'true' || norm === '1' || norm === 'on';
      continue;
    }
    // 3. 대상 사용자 allowlist
    if (userId && def.allowlistUsers.includes(userId)) {
      result[def.key] = true;
      continue;
    }
    // 4. 롤아웃 비율 버킷
    if (def.rolloutPercent >= 100) {
      result[def.key] = def.defaultEnabled;
    } else if (def.rolloutPercent <= 0) {
      result[def.key] = false;
    } else {
      const bucket = computeDeterministicBucket(`${def.key}:${userId || 'anonymous'}`);
      result[def.key] = bucket < def.rolloutPercent;
    }
  }

  return result;
}

export function assignClientABVariant(
  experimentId: string,
  userId: string
): { variant: ABVariant; bucket: number; label: string } {
  const bucket = computeDeterministicBucket(`${experimentId}:${userId || 'anonymous'}`);
  const variant: ABVariant = bucket < 50 ? 'A' : 'B';
  return {
    variant,
    bucket,
    label: variant === 'A' ? 'Control (기본 CTA)' : 'Treatment (강조 집중 CTA)',
  };
}

export function loadExperimentEvents(): ClientExperimentEvent[] {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return [];
    const raw = window.localStorage.getItem(EXPERIMENT_LOG_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function trackClientExperimentEvent(
  experimentId: string,
  userId: string,
  variant: ABVariant,
  eventType: 'exposure' | 'conversion'
): void {
  const evt: ClientExperimentEvent = {
    id: `evt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    experimentId,
    userId: userId || 'anonymous',
    variant,
    eventType,
    timestamp: new Date().toISOString(),
  };

  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const existing = loadExperimentEvents();
      const updated = [...existing.slice(-99), evt];
      window.localStorage.setItem(EXPERIMENT_LOG_STORAGE_KEY, JSON.stringify(updated));
    }
  } catch {
    // ignore storage errors
  }

  // 백엔드 API 설정 시 서버에도 실험 이벤트 전송
  const apiBase = getApiBaseUrl();
  if (apiBase) {
    fetch(`${apiBase}/api/flags/events`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        experimentId,
        userId: evt.userId,
        variant,
        eventType,
      }),
    }).catch(() => {});
  }
}

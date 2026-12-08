export interface UserProfile {
  nickname: string;
  targetExam: string;
  token: string;
}

export interface GoalItem {
  id: string;
  name: string;
  endDate: string; // YYYY-MM-DD
  color: string;
  dailyMinutes: number;
  studyDays?: number[]; // 0(일) ~ 6(토), 미지정 시 매일
  weekendDoubleWeight?: boolean; // 주말(토/일) 2배 가중치 배정
  createdAt: string;
}

export interface TaskItem {
  id: string;
  goalId: string;
  goalName: string;
  goalColor: string;
  title: string;
  description?: string;
  memo?: string;
  referenceUrl?: string;
  reviewCreated?: boolean;
  durationMinutes: number;
  scheduledDate: string; // YYYY-MM-DD
  isDone: boolean;
  isDeferred?: boolean;
}

export interface StudySessionItem {
  id: string;
  taskId?: string;
  focusedMinutes: number;
  date: string; // YYYY-MM-DD
  startTime: string;
  endTime: string;
}

export interface FlowPlanState {
  user: UserProfile | null;
  goals: GoalItem[];
  tasks: TaskItem[];
  sessions: StudySessionItem[];
}

export interface ScheduleOptions {
  studyDays?: number[];
  weekendDoubleWeight?: boolean;
}

export type RescheduleMode = 'FORCE_FIT' | 'EXTEND_DEADLINE' | 'DEFER_EXCESS';

export interface OverloadPreview {
  delayedCount: number;
  isOverloaded: boolean;
  peakDailyMinutes: number;
  peakDailyTasks: number;
  currentEndDate: string;
  suggestedExtendDays: number;
  extendedEndDate: string;
  deferrableCount: number;
}

const STORAGE_KEY = 'flowplan_app_state_v1';

export const GOAL_COLORS = ['#14532D', '#1D4ED8', '#B45309', '#9F1239', '#0F766E', '#4338CA'];

export const getTodayDateStr = (): string => {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

export const addDaysToDateStr = (baseDateStr: string, days: number): string => {
  const [y, m, d] = baseDateStr.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  dt.setDate(dt.getDate() + days);
  const ny = dt.getFullYear();
  const nm = String(dt.getMonth() + 1).padStart(2, '0');
  const nd = String(dt.getDate()).padStart(2, '0');
  return `${ny}-${nm}-${nd}`;
};

export const getApiBaseUrl = (): string => {
  try {
    const envUrl = (import.meta as any)?.env?.VITE_API_BASE_URL;
    return typeof envUrl === 'string' ? envUrl.replace(/\/$/, '') : '';
  } catch {
    return '';
  }
};

export const loadFlowPlanState = (): FlowPlanState => {
  const empty: FlowPlanState = {
    user: null,
    goals: [],
    tasks: [],
    sessions: [],
  };

  try {
    if (typeof window === 'undefined' || !window.localStorage) return empty;
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return empty;
    const parsed = JSON.parse(raw);
    return {
      user: parsed.user || null,
      goals: Array.isArray(parsed.goals) ? parsed.goals : [],
      tasks: Array.isArray(parsed.tasks) ? parsed.tasks : [],
      sessions: Array.isArray(parsed.sessions) ? parsed.sessions : [],
    };
  } catch {
    return empty;
  }
};

export const saveFlowPlanState = (state: FlowPlanState): void => {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    }
  } catch {
    // storage quota 예외 무시
  }
};

/**
 * 휴무 요일 제외 및 주말 2배 가중치를 지원하는 스마트 날짜 배정기
 */
export const generateScheduleDates = (
  startDateStr: string,
  endDateStr: string,
  count: number,
  options?: ScheduleOptions
): string[] => {
  if (count <= 0) return [];
  const [sy, sm, sd] = startDateStr.split('-').map(Number);
  const [ey, em, ed] = endDateStr.split('-').map(Number);
  const start = new Date(sy, sm - 1, sd);
  const end = new Date(ey, em - 1, ed);

  const allowedDays =
    options?.studyDays && options.studyDays.length > 0
      ? new Set(options.studyDays)
      : new Set([0, 1, 2, 3, 4, 5, 6]);
  const weekendDouble = Boolean(options?.weekendDoubleWeight);

  const weightedSlots: string[] = [];
  if (!isNaN(start.getTime()) && !isNaN(end.getTime()) && start <= end) {
    const cur = new Date(start);
    while (cur <= end) {
      const dow = cur.getDay();
      if (allowedDays.has(dow)) {
        const y = cur.getFullYear();
        const m = String(cur.getMonth() + 1).padStart(2, '0');
        const d = String(cur.getDate()).padStart(2, '0');
        const dateStr = `${y}-${m}-${d}`;
        weightedSlots.push(dateStr);
        // 주말(토=6, 일=0) 2배 가중치 옵션 시 슬롯을 한 번 더 추가해 2배 비율로 배정
        if (weekendDouble && (dow === 0 || dow === 6)) {
          weightedSlots.push(dateStr);
        }
      }
      cur.setDate(cur.getDate() + 1);
    }
  }

  // 선택한 기간 내에 허용된 요일이 하나도 없으면 시작일 이후 허용 요일을 찾아 배정
  if (weightedSlots.length === 0) {
    const fallbackDates: string[] = [];
    let offset = 0;
    while (fallbackDates.length < count && offset < 365) {
      const candidate = addDaysToDateStr(startDateStr, offset);
      const [cy, cm, cd] = candidate.split('-').map(Number);
      const dow = new Date(cy, cm - 1, cd).getDay();
      if (allowedDays.has(dow)) {
        fallbackDates.push(candidate);
      }
      offset += 1;
    }
    return fallbackDates.length === count
      ? fallbackDates
      : Array.from({ length: count }, (_, idx) => addDaysToDateStr(startDateStr, idx));
  }

  return Array.from({ length: count }, (_, idx) => {
    const slotIdx = Math.floor((idx * weightedSlots.length) / count);
    return weightedSlots[Math.min(slotIdx, weightedSlots.length - 1)];
  });
};

function getMergedScheduleOptions(goals: GoalItem[]): ScheduleOptions {
  if (goals.length === 0) return {};
  const primary = goals[0];
  return {
    studyDays: primary.studyDays,
    weekendDoubleWeight: primary.weekendDoubleWeight,
  };
}

/**
 * 재조정 실행 전 과부하 폭탄 발생 여부를 사전 시뮬레이션
 */
export const analyzeRescheduleOverload = (
  tasks: TaskItem[],
  goals: GoalItem[],
  dailyMaxMinutes = 150
): OverloadPreview => {
  const today = getTodayDateStr();
  const delayed = tasks.filter(t => !t.isDone && t.scheduledDate < today);
  const maxGoalEnd = goals
    .map(g => g.endDate)
    .filter(d => d >= today)
    .sort()
    .pop();
  const currentEndDate = maxGoalEnd || addDaysToDateStr(today, Math.max(5, delayed.length));

  if (delayed.length === 0) {
    return {
      delayedCount: 0,
      isOverloaded: false,
      peakDailyMinutes: 0,
      peakDailyTasks: 0,
      currentEndDate,
      suggestedExtendDays: 0,
      extendedEndDate: currentEndDate,
      deferrableCount: 0,
    };
  }

  const opts = getMergedScheduleOptions(goals);
  const assignedDates = generateScheduleDates(today, currentEndDate, delayed.length, opts);

  // 미래 기존 미완료 일정 + 재배치될 일정의 날짜별 부하 합산
  const dayMinutes = new Map<string, number>();
  const dayCounts = new Map<string, number>();

  tasks
    .filter(t => !t.isDone && t.scheduledDate >= today)
    .forEach(t => {
      dayMinutes.set(t.scheduledDate, (dayMinutes.get(t.scheduledDate) || 0) + t.durationMinutes);
      dayCounts.set(t.scheduledDate, (dayCounts.get(t.scheduledDate) || 0) + 1);
    });

  delayed.forEach((t, idx) => {
    const d = assignedDates[idx];
    dayMinutes.set(d, (dayMinutes.get(d) || 0) + t.durationMinutes);
    dayCounts.set(d, (dayCounts.get(d) || 0) + 1);
  });

  const peakDailyMinutes = Math.max(...Array.from(dayMinutes.values()), 0);
  const peakDailyTasks = Math.max(...Array.from(dayCounts.values()), 0);
  const isOverloaded = peakDailyMinutes > dailyMaxMinutes || peakDailyTasks >= 4;

  const totalPendingMinutes = tasks
    .filter(t => !t.isDone)
    .reduce((sum, t) => sum + t.durationMinutes, 0);
  const targetDaysNeeded = Math.ceil(totalPendingMinutes / Math.max(60, dailyMaxMinutes * 0.8));
  const suggestedExtendDays = Math.max(3, Math.min(14, Math.ceil(delayed.length * 0.8) + Math.max(0, targetDaysNeeded - 4)));
  const extendedEndDate = addDaysToDateStr(currentEndDate, suggestedExtendDays);
  const deferrableCount = Math.max(1, Math.ceil(delayed.length / 2));

  return {
    delayedCount: delayed.length,
    isOverloaded,
    peakDailyMinutes,
    peakDailyTasks,
    currentEndDate,
    suggestedExtendDays,
    extendedEndDate,
    deferrableCount,
  };
};

/**
 * 선택한 해소 전략(FORCE_FIT / EXTEND_DEADLINE / DEFER_EXCESS)으로 밀린 일정 재조정
 */
export const rescheduleDelayedTasksWithMode = (
  tasks: TaskItem[],
  goals: GoalItem[],
  mode: RescheduleMode = 'FORCE_FIT'
): { updatedTasks: TaskItem[]; updatedGoals: GoalItem[]; movedCount: number; deferredCount: number } => {
  const today = getTodayDateStr();
  const delayed = tasks.filter(t => !t.isDone && t.scheduledDate < today);
  if (delayed.length === 0) {
    return { updatedTasks: tasks, updatedGoals: goals, movedCount: 0, deferredCount: 0 };
  }

  const preview = analyzeRescheduleOverload(tasks, goals);
  const opts = getMergedScheduleOptions(goals);

  let targetEndDate = preview.currentEndDate;
  let updatedGoals = goals;

  if (mode === 'EXTEND_DEADLINE') {
    targetEndDate = preview.extendedEndDate;
    updatedGoals = goals.map(g =>
      g.endDate >= today || g.endDate === preview.currentEndDate
        ? { ...g, endDate: g.endDate < targetEndDate ? targetEndDate : g.endDate }
        : g
    );
  }

  if (mode === 'DEFER_EXCESS') {
    const keepCount = Math.max(1, delayed.length - preview.deferrableCount);
    const activeBatch = delayed.slice(0, keepCount);
    const deferredBatch = delayed.slice(keepCount);

    const activeDates = generateScheduleDates(today, targetEndDate, activeBatch.length, opts);
    const deferStart = addDaysToDateStr(targetEndDate, 1);
    const deferEnd = addDaysToDateStr(deferStart, Math.max(3, deferredBatch.length));
    const deferDates = generateScheduleDates(deferStart, deferEnd, deferredBatch.length, opts);

    const reassignmentMap = new Map<string, { date: string; deferred: boolean }>();
    activeBatch.forEach((t, idx) =>
      reassignmentMap.set(t.id, { date: activeDates[idx], deferred: false })
    );
    deferredBatch.forEach((t, idx) =>
      reassignmentMap.set(t.id, { date: deferDates[idx], deferred: true })
    );

    const updatedTasks = tasks.map(t => {
      const info = reassignmentMap.get(t.id);
      if (!info) return t;
      return {
        ...t,
        scheduledDate: info.date,
        isDeferred: info.deferred,
        title:
          info.deferred && !t.title.startsWith('[보류] ')
            ? `[보류] ${t.title}`
            : t.title,
      };
    });

    return {
      updatedTasks,
      updatedGoals,
      movedCount: activeBatch.length,
      deferredCount: deferredBatch.length,
    };
  }

  const assignedDates = generateScheduleDates(today, targetEndDate, delayed.length, opts);
  const reassignmentMap = new Map<string, string>();
  delayed.forEach((task, idx) => {
    reassignmentMap.set(task.id, assignedDates[idx]);
  });

  const updatedTasks = tasks.map(t =>
    reassignmentMap.has(t.id)
      ? { ...t, scheduledDate: reassignmentMap.get(t.id)! }
      : t
  );

  return {
    updatedTasks,
    updatedGoals,
    movedCount: delayed.length,
    deferredCount: 0,
  };
};

export const rescheduleDelayedTasksLocally = (
  tasks: TaskItem[],
  goals: GoalItem[]
): { updatedTasks: TaskItem[]; movedCount: number } => {
  const res = rescheduleDelayedTasksWithMode(tasks, goals, 'FORCE_FIT');
  return { updatedTasks: res.updatedTasks, movedCount: res.movedCount };
};

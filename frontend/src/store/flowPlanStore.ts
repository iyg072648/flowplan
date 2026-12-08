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
  createdAt: string;
}

export interface TaskItem {
  id: string;
  goalId: string;
  goalName: string;
  goalColor: string;
  title: string;
  description?: string;
  durationMinutes: number;
  scheduledDate: string; // YYYY-MM-DD
  isDone: boolean;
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

const STORAGE_KEY = 'flowplan_app_state_v1';

export const GOAL_COLORS = ['#4F46E5', '#10B981', '#8B5CF6', '#F59E0B', '#EC4899', '#0EA5E9'];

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
    // storage quota 등 예외 무시
  }
};

export const generateScheduleDates = (
  startDateStr: string,
  endDateStr: string,
  count: number
): string[] => {
  if (count <= 0) return [];
  const [sy, sm, sd] = startDateStr.split('-').map(Number);
  const [ey, em, ed] = endDateStr.split('-').map(Number);
  const start = new Date(sy, sm - 1, sd);
  const end = new Date(ey, em - 1, ed);

  const availableDates: string[] = [];
  if (!isNaN(start.getTime()) && !isNaN(end.getTime()) && start <= end) {
    const cur = new Date(start);
    while (cur <= end) {
      const y = cur.getFullYear();
      const m = String(cur.getMonth() + 1).padStart(2, '0');
      const d = String(cur.getDate()).padStart(2, '0');
      availableDates.push(`${y}-${m}-${d}`);
      cur.setDate(cur.getDate() + 1);
    }
  }

  if (availableDates.length === 0) {
    return Array.from({ length: count }, (_, idx) => addDaysToDateStr(startDateStr, idx));
  }

  return Array.from({ length: count }, (_, idx) => {
    const dateIdx = Math.floor((idx * availableDates.length) / count);
    return availableDates[Math.min(dateIdx, availableDates.length - 1)];
  });
};

export const rescheduleDelayedTasksLocally = (
  tasks: TaskItem[],
  goals: GoalItem[]
): { updatedTasks: TaskItem[]; movedCount: number } => {
  const today = getTodayDateStr();
  const delayed = tasks.filter(t => !t.isDone && t.scheduledDate < today);
  if (delayed.length === 0) {
    return { updatedTasks: tasks, movedCount: 0 };
  }

  const maxGoalEnd = goals
    .map(g => g.endDate)
    .filter(d => d >= today)
    .sort()
    .pop();
  const endDate = maxGoalEnd || addDaysToDateStr(today, Math.max(7, delayed.length));
  const assignedDates = generateScheduleDates(today, endDate, delayed.length);

  const reassignmentMap = new Map<string, string>();
  delayed.forEach((task, idx) => {
    reassignmentMap.set(task.id, assignedDates[idx]);
  });

  const updatedTasks = tasks.map(t =>
    reassignmentMap.has(t.id)
      ? { ...t, scheduledDate: reassignmentMap.get(t.id)! }
      : t
  );

  return { updatedTasks, movedCount: delayed.length };
};

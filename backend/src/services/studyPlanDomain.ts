export interface DdayStatus {
  daysRemaining: number;
  label: string;
  urgency: 'COMPLETED' | 'OVERDUE' | 'URGENT' | 'NORMAL';
}

export interface StreakResult {
  currentStreak: number;
  longestStreak: number;
}

export interface GoalRiskResult {
  riskScore: number; // 0 ~ 100
  level: 'SAFE' | 'WARNING' | 'CRITICAL';
  requiredMinutesPerDay: number;
}

export interface OverloadedDay {
  date: string;
  totalMinutes: number;
  excessMinutes: number;
}

export interface FocusTaskCandidate {
  id: string;
  title: string;
  dueDate: string; // YYYY-MM-DD
  durationMinutes: number;
  difficulty?: number; // 1 ~ 5
  isDone: boolean;
}

const MS_PER_DAY = 24 * 60 * 60 * 1000;

function parseUtcDate(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

function diffDays(targetDateStr: string, baseDateStr: string): number {
  const target = parseUtcDate(targetDateStr);
  const base = parseUtcDate(baseDateStr);
  return Math.round((target.getTime() - base.getTime()) / MS_PER_DAY);
}

function shiftDate(dateStr: string, deltaDays: number): string {
  const dt = parseUtcDate(dateStr);
  dt.setUTCDate(dt.getUTCDate() + deltaDays);
  return dt.toISOString().split('T')[0];
}

/**
 * 1. 목표 마감일 기준 D-Day 및 긴급도 산출
 */
export function calculateDdayStatus(
  endDateStr: string,
  todayStr: string,
  isCompleted = false
): DdayStatus {
  const daysRemaining = diffDays(endDateStr, todayStr);

  if (isCompleted) {
    return { daysRemaining, label: '완료', urgency: 'COMPLETED' };
  }
  if (daysRemaining < 0) {
    return {
      daysRemaining,
      label: `D+${Math.abs(daysRemaining)}`,
      urgency: 'OVERDUE',
    };
  }
  if (daysRemaining === 0) {
    return { daysRemaining: 0, label: 'D-Day', urgency: 'URGENT' };
  }
  if (daysRemaining <= 3) {
    return { daysRemaining, label: `D-${daysRemaining}`, urgency: 'URGENT' };
  }
  return { daysRemaining, label: `D-${daysRemaining}`, urgency: 'NORMAL' };
}

/**
 * 2. 학습 세션 날짜 목록 기반 현재·최장 연속 학습일(Streak) 산출
 */
export function calculateDailyStudyStreak(
  studiedDates: string[],
  todayStr: string
): StreakResult {
  const uniqueSorted = Array.from(new Set(studiedDates.filter(Boolean))).sort();
  if (uniqueSorted.length === 0) {
    return { currentStreak: 0, longestStreak: 0 };
  }

  const dateSet = new Set(uniqueSorted);

  // 현재 연속 학습일 계산 (오늘부터 역산)
  let currentStreak = 0;
  let cursor = todayStr;
  while (dateSet.has(cursor)) {
    currentStreak += 1;
    cursor = shiftDate(cursor, -1);
  }

  // 최장 연속 학습일 계산
  let longestStreak = 1;
  let running = 1;
  for (let i = 1; i < uniqueSorted.length; i++) {
    if (diffDays(uniqueSorted[i], uniqueSorted[i - 1]) === 1) {
      running += 1;
      if (running > longestStreak) longestStreak = running;
    } else {
      running = 1;
    }
  }

  return { currentStreak, longestStreak };
}

/**
 * 3. 잔여 분량·남은 일수·일일 역량 기반 목표 지연 위험도(0~100) 산출
 */
export function calculateGoalRiskScore(input: {
  remainingMinutes: number;
  daysLeft: number;
  dailyCapacityMinutes: number;
}): GoalRiskResult {
  const remaining = Math.max(0, input.remainingMinutes);
  const capacity = Math.max(1, input.dailyCapacityMinutes);

  if (remaining === 0) {
    return { riskScore: 0, level: 'SAFE', requiredMinutesPerDay: 0 };
  }

  if (input.daysLeft <= 0) {
    return {
      riskScore: 100,
      level: 'CRITICAL',
      requiredMinutesPerDay: remaining,
    };
  }

  const requiredMinutesPerDay = Math.ceil(remaining / input.daysLeft);
  const ratio = requiredMinutesPerDay / capacity;
  const riskScore = Math.min(100, Math.round(ratio * 100));

  let level: 'SAFE' | 'WARNING' | 'CRITICAL' = 'SAFE';
  if (riskScore >= 100) level = 'CRITICAL';
  else if (riskScore >= 70) level = 'WARNING';

  return { riskScore, level, requiredMinutesPerDay };
}

/**
 * 4. 일자별 미완료 학습 총합이 일일 상한을 초과하는 과부하 날짜 탐지
 */
export function detectOverloadedDays(
  tasks: Array<{ scheduledDate: string; durationMinutes: number; isDone?: boolean }>,
  dailyMaxMinutes: number
): OverloadedDay[] {
  const dailyTotals = new Map<string, number>();

  for (const task of tasks) {
    if (task.isDone) continue;
    const prev = dailyTotals.get(task.scheduledDate) || 0;
    dailyTotals.set(task.scheduledDate, prev + Math.max(0, task.durationMinutes));
  }

  return Array.from(dailyTotals.entries())
    .filter(([, total]) => total > dailyMaxMinutes)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, totalMinutes]) => ({
      date,
      totalMinutes,
      excessMinutes: totalMinutes - dailyMaxMinutes,
    }));
}

/**
 * 5. 마감 임박도·난이도 기반 다음 집중 과제 1건 추천
 */
export function recommendNextFocusTask(
  tasks: FocusTaskCandidate[],
  todayStr: string
): FocusTaskCandidate | null {
  const pending = tasks.filter(t => !t.isDone);
  if (pending.length === 0) return null;

  const scoreTask = (t: FocusTaskCandidate): number => {
    const days = diffDays(t.dueDate, todayStr);
    const urgencyScore = days <= 0 ? 100 : Math.max(0, 60 - days * 4);
    const difficultyScore = (t.difficulty ?? 3) * 8;
    return urgencyScore + difficultyScore;
  };

  return [...pending].sort((a, b) => scoreTask(b) - scoreTask(a))[0];
}

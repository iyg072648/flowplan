import {
  calculateDdayStatus,
  calculateDailyStudyStreak,
  calculateGoalRiskScore,
  detectOverloadedDays,
  recommendNextFocusTask,
} from './studyPlanDomain';

describe('TDD 핵심 기능 5종 (studyPlanDomain)', () => {
  describe('1. calculateDdayStatus: 목표 마감일 기준 D-Day 및 긴급도 판별', () => {
    it('완료된 목표는 COMPLETED 상태를 반환한다', () => {
      expect(calculateDdayStatus('2026-12-20', '2026-12-08', true)).toEqual({
        daysRemaining: 12,
        label: '완료',
        urgency: 'COMPLETED',
      });
    });

    it('마감 당일은 D-Day, URGENT로 판별한다', () => {
      expect(calculateDdayStatus('2026-12-08', '2026-12-08')).toEqual({
        daysRemaining: 0,
        label: 'D-Day',
        urgency: 'URGENT',
      });
    });

    it('마감 3일 이내(1~3일)는 URGENT로 판별한다', () => {
      expect(calculateDdayStatus('2026-12-10', '2026-12-08')).toEqual({
        daysRemaining: 2,
        label: 'D-2',
        urgency: 'URGENT',
      });
    });

    it('마감일이 지난 경우 OVERDUE와 D+N 라벨을 반환한다', () => {
      expect(calculateDdayStatus('2026-12-05', '2026-12-08')).toEqual({
        daysRemaining: -3,
        label: 'D+3',
        urgency: 'OVERDUE',
      });
    });

    it('여유가 4일 이상이면 NORMAL로 판별한다', () => {
      expect(calculateDdayStatus('2026-12-20', '2026-12-08')).toEqual({
        daysRemaining: 12,
        label: 'D-12',
        urgency: 'NORMAL',
      });
    });
  });

  describe('2. calculateDailyStudyStreak: 현재 및 최장 연속 학습일 계산', () => {
    it('오늘까지 연속 3일 학습 시 currentStreak=3, longestStreak=3을 반환한다', () => {
      const dates = ['2026-12-06', '2026-12-07', '2026-12-08', '2026-12-08'];
      expect(calculateDailyStudyStreak(dates, '2026-12-08')).toEqual({
        currentStreak: 3,
        longestStreak: 3,
      });
    });

    it('과거에 더 긴 4일 연속 기록이 있고 오늘은 1일이면 current=1, longest=4를 반환한다', () => {
      const dates = [
        '2026-11-20',
        '2026-11-21',
        '2026-11-22',
        '2026-11-23',
        '2026-12-08',
      ];
      expect(calculateDailyStudyStreak(dates, '2026-12-08')).toEqual({
        currentStreak: 1,
        longestStreak: 4,
      });
    });

    it('학습 기록이 없으면 0을 반환한다', () => {
      expect(calculateDailyStudyStreak([], '2026-12-08')).toEqual({
        currentStreak: 0,
        longestStreak: 0,
      });
    });
  });

  describe('3. calculateGoalRiskScore: 잔여 분량 기반 목표 지연 위험도 산출', () => {
    it('잔여 시간이 0이면 SAFE(0점)를 반환한다', () => {
      expect(
        calculateGoalRiskScore({
          remainingMinutes: 0,
          daysLeft: 5,
          dailyCapacityMinutes: 60,
        })
      ).toEqual({ riskScore: 0, level: 'SAFE', requiredMinutesPerDay: 0 });
    });

    it('남은 일수가 0 이하인데 잔여 분량이 있으면 CRITICAL(100점)을 반환한다', () => {
      expect(
        calculateGoalRiskScore({
          remainingMinutes: 120,
          daysLeft: 0,
          dailyCapacityMinutes: 60,
        })
      ).toEqual({ riskScore: 100, level: 'CRITICAL', requiredMinutesPerDay: 120 });
    });

    it('일일 필요 시간이 역량의 90%이면 WARNING을 반환한다', () => {
      const res = calculateGoalRiskScore({
        remainingMinutes: 270,
        daysLeft: 5,
        dailyCapacityMinutes: 60,
      });
      expect(res.level).toBe('WARNING');
      expect(res.requiredMinutesPerDay).toBe(54);
    });

    it('일일 필요 시간이 역량의 50% 이하이면 SAFE를 반환한다', () => {
      const res = calculateGoalRiskScore({
        remainingMinutes: 150,
        daysLeft: 5,
        dailyCapacityMinutes: 60,
      });
      expect(res.level).toBe('SAFE');
      expect(res.riskScore).toBeLessThanOrEqual(50);
    });
  });

  describe('4. detectOverloadedDays: 일일 상한 초과 과부하 날짜 탐지', () => {
    it('미완료 과제 합계가 상한(120분)을 초과한 날짜만 날짜순으로 반환한다', () => {
      const tasks = [
        { scheduledDate: '2026-12-10', durationMinutes: 80, isDone: false },
        { scheduledDate: '2026-12-10', durationMinutes: 60, isDone: false },
        { scheduledDate: '2026-12-09', durationMinutes: 150, isDone: true }, // 완료 제외
        { scheduledDate: '2026-12-08', durationMinutes: 130, isDone: false },
      ];

      expect(detectOverloadedDays(tasks, 120)).toEqual([
        { date: '2026-12-08', totalMinutes: 130, excessMinutes: 10 },
        { date: '2026-12-10', totalMinutes: 140, excessMinutes: 20 },
      ]);
    });
  });

  describe('5. recommendNextFocusTask: 마감 임박도·난이도 기반 다음 집중 과제 추천', () => {
    it('모든 과제가 완료되었으면 null을 반환한다', () => {
      const res = recommendNextFocusTask(
        [{ id: '1', title: '완료 과제', dueDate: '2026-12-08', durationMinutes: 30, isDone: true }],
        '2026-12-08'
      );
      expect(res).toBeNull();
    });

    it('마감이 가장 임박하고 난이도가 높은 미완료 과제를 우선 추천한다', () => {
      const tasks = [
        { id: 't1', title: '여유 과제', dueDate: '2026-12-20', durationMinutes: 40, difficulty: 5, isDone: false },
        { id: 't2', title: '오늘 마감 보통', dueDate: '2026-12-08', durationMinutes: 30, difficulty: 2, isDone: false },
        { id: 't3', title: '오늘 마감 핵심', dueDate: '2026-12-08', durationMinutes: 45, difficulty: 5, isDone: false },
      ];
      const recommended = recommendNextFocusTask(tasks, '2026-12-08');
      expect(recommended?.id).toBe('t3');
    });
  });
});

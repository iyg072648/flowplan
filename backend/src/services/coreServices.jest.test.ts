import axios from 'axios';
import {
  getAvailableDates as getAiDates,
  buildPrompt,
  fallbackSplit,
  splitTasksWithAI,
} from './aiService';
import {
  getAvailableDates as getRescheduleDates,
  calculateReschedule,
} from './rescheduleService';
import {
  formatFocusedTime,
  validateSessionInput,
  calculateTodaySummary,
} from './timerService';
import {
  calculateAchievementRate,
  formatFocusTime,
  generateStudyFeedback,
  normalizeChartData,
  aggregateGoalStats,
} from './statsService';
import {
  DEFAULT_FEATURE_FLAGS,
  evaluateFeatureFlag,
  evaluateAllFlags,
  assignABVariant,
  recordExperimentEvent,
  getExperimentSummary,
  clearExperimentEvents,
} from './featureFlagService';
import { executeCanaryRollout } from './canaryRolloutService';

describe('FlowPlan 백엔드 핵심 서비스 통합 Jest 단위 테스트 (80%+ 커버리지)', () => {
  describe('aiService', () => {
    it('지정된 요일만 필터링하고 역전 날짜는 빈 배열을 반환한다', () => {
      expect(getAiDates('2026-11-02', '2026-11-08', [1, 3, 5])).toEqual([
        '2026-11-02',
        '2026-11-04',
        '2026-11-06',
      ]);
      expect(getAiDates('2026-11-10', '2026-11-01', [1])).toEqual([]);
    });

    it('buildPrompt 및 fallbackSplit, splitTasksWithAI가 정상 동작한다', async () => {
      const prompt = buildPrompt(
        {
          goalName: '정보처리기사',
          startDate: '2026-12-01',
          endDate: '2026-12-05',
          dailyMinutes: 60,
          materials: ['1장', '2장'],
        },
        ['2026-12-01', '2026-12-02']
      );
      expect(prompt.systemPrompt).toContain('JSON');
      expect(prompt.userPrompt).toContain('정보처리기사');

      const fb = fallbackSplit(
        { startDate: '2026-12-01', endDate: '2026-12-03', materials: ['A', 'B'] },
        ['2026-12-01', '2026-12-02']
      );
      expect(fb.length).toBe(2);

      const fbEmpty = fallbackSplit(
        { startDate: '2026-12-01', endDate: '2026-12-03', materials: ['A'] },
        []
      );
      expect(fbEmpty).toEqual([]);

      const origKey = process.env.OPENAI_API_KEY;
      delete process.env.OPENAI_API_KEY;
      const splitRes = await splitTasksWithAI({
        goalName: '테스트 목표',
        startDate: '2026-12-01',
        endDate: '2026-12-05',
        materials: ['단원1', '단원2'],
      });
      expect(splitRes.total_tasks).toBe(2);
      expect(splitRes.source).toBe('fallback');

      // OpenAI 성공 응답 mock 검증
      process.env.OPENAI_API_KEY = 'sk-test-mock-key';
      const postSpy = jest.spyOn(axios, 'post').mockResolvedValueOnce({
        data: {
          choices: [
            {
              message: {
                content: JSON.stringify({
                  tasks: [
                    {
                      title: '단원1 학습',
                      scheduled_date: '2026-12-01',
                      duration_minutes: 50,
                      description: '핵심 정리',
                    },
                  ],
                }),
              },
            },
          ],
        },
      } as any);
      const aiSuccess = await splitTasksWithAI({
        goalName: '테스트 목표',
        startDate: '2026-12-01',
        endDate: '2026-12-05',
        materials: ['단원1'],
      });
      expect(aiSuccess.source).toBe('openai');
      expect(aiSuccess.total_tasks).toBe(1);

      // OpenAI 실패 시 Fallback 전환 검증
      postSpy.mockRejectedValueOnce(new Error('network error'));
      const aiFailFallback = await splitTasksWithAI({
        goalName: '테스트 목표',
        startDate: '2026-12-01',
        endDate: '2026-12-05',
        materials: ['단원1'],
      });
      expect(aiFailFallback.source).toBe('fallback');
      postSpy.mockRestore();
      if (origKey !== undefined) process.env.OPENAI_API_KEY = origKey;
      else delete process.env.OPENAI_API_KEY;
    });
  });

  describe('rescheduleService', () => {
    it('가용 날짜 계산 및 EVEN_DISTRIBUTION / DIFFICULTY_BASED 재조정을 수행한다', () => {
      expect(getRescheduleDates('2026-12-01', '2026-12-03')).toHaveLength(3);
      expect(getRescheduleDates('2026-12-05', '2026-12-01')).toEqual([]);

      const evenRes = calculateReschedule({
        delayedTasks: [
          { id: '1', title: 'T1', duration_minutes: 40, scheduled_date: '2026-11-28' },
          { id: '2', title: 'T2', duration_minutes: 50, scheduled_date: '2026-11-29' },
        ],
        remainingTasks: [
          { id: '3', title: 'T3', duration_minutes: 90, scheduled_date: '2026-12-01' },
        ],
        startDate: '2026-12-01',
        endDate: '2026-12-03',
        strategy: 'EVEN_DISTRIBUTION',
      });
      expect(evenRes.totalDelayedCount).toBe(2);

      const diffRes = calculateReschedule({
        delayedTasks: [
          { id: '1', title: '쉬움', duration_minutes: 30, scheduled_date: '2026-11-28', difficulty: 1 },
          { id: '2', title: '어려움', duration_minutes: 60, scheduled_date: '2026-11-29', difficulty: 5 },
        ],
        startDate: '2026-12-01',
        endDate: '2026-12-03',
        strategy: 'DIFFICULTY_BASED',
      });
      expect(diffRes.rescheduledTasks[0].title).toBe('어려움');

      expect(() =>
        calculateReschedule({
          delayedTasks: [{ id: '1', title: 'T', duration_minutes: 30, scheduled_date: '2026-11-28' }],
          startDate: '2026-12-10',
          endDate: '2026-12-01',
        })
      ).toThrow();
    });
  });

  describe('timerService', () => {
    it('시간 포맷, 입력 검증, 오늘 요약을 정확히 처리한다', () => {
      expect(formatFocusedTime(95)).toBe('1시간 35분');
      expect(formatFocusedTime(-5)).toBe('0시간 0분');

      expect(
        validateSessionInput({
          userId: '',
          focusedMinutes: 25,
          startTime: '2026-12-08T01:00:00Z',
          endTime: '2026-12-08T01:25:00Z',
        }).valid
      ).toBe(false);

      expect(
        validateSessionInput({
          userId: 'u1',
          focusedMinutes: 0,
          startTime: '2026-12-08T01:00:00Z',
          endTime: '2026-12-08T01:25:00Z',
        }).valid
      ).toBe(false);

      expect(
        validateSessionInput({
          userId: 'u1',
          focusedMinutes: 25,
          startTime: 'invalid-date',
          endTime: '2026-12-08T01:25:00Z',
        }).valid
      ).toBe(false);

      expect(
        validateSessionInput({
          userId: 'u1',
          focusedMinutes: 25,
          startTime: '2026-12-08T02:00:00Z',
          endTime: '2026-12-08T01:25:00Z',
        }).valid
      ).toBe(false);

      expect(
        validateSessionInput({
          userId: 'u1',
          focusedMinutes: 25,
          startTime: '2026-12-08T01:00:00Z',
          endTime: '2026-12-08T01:25:00Z',
        }).valid
      ).toBe(true);

      const summary = calculateTodaySummary([{ focused_minutes: 50 }, { focused_minutes: 25 }]);
      expect(summary.totalFocusedMinutes).toBe(75);
      expect(summary.pomodoroCycles).toBe(3);
    });
  });

  describe('statsService', () => {
    it('달성률, 집중시간, 피드백, 차트 정규화, 목표 집계를 처리한다', () => {
      expect(calculateAchievementRate(3, 4)).toBe(75);
      expect(calculateAchievementRate(0, 0)).toBe(0);
      expect(formatFocusTime(125).formatted).toBe('2시간 5분');

      expect(generateStudyFeedback(85, 120).tag).toContain('EXCELLENT');
      expect(generateStudyFeedback(55, 60).tag).toContain('ON TRACK');
      expect(generateStudyFeedback(10, 30).tag).toContain('STARTING UP');
      expect(generateStudyFeedback(0, 0).tag).toContain('READY');

      expect(normalizeChartData([]).maxMinutes).toBe(60);
      const norm = normalizeChartData([
        { day: '월', date: '2026-12-07', minutes: 30 },
        { day: '화', date: '2026-12-08', minutes: 120 },
      ]);
      expect(norm.chartData[1].isPeak).toBe(true);

      const goals = aggregateGoalStats([
        { id: 'g1', name: '목표1', totalTasks: 10, completedTasks: 6 },
      ]);
      expect(goals[0].progressPercent).toBe(60);
    });
  });

  describe('featureFlagService & canaryRolloutService', () => {
    it('Feature Flag 평가, A/B 일관 할당, 이벤트 추적 및 Canary 롤아웃을 검증한다', () => {
      const f = DEFAULT_FEATURE_FLAGS[0];
      expect(evaluateFeatureFlag(f, 'u1', { FF_POMODORO_TIMER: 'false' }).enabled).toBe(false);
      expect(evaluateFeatureFlag(f, 'beta_tester', {}).reason).toBe('USER_ALLOWLIST');
      expect(
        evaluateFeatureFlag({ ...f, rolloutPercent: 0, allowlistUsers: [] }, 'u9', {}).enabled
      ).toBe(false);
      expect(
        evaluateFeatureFlag({ ...f, rolloutPercent: 50, allowlistUsers: [] }, 'u9', {}).reason
      ).toBe('ROLLOUT_BUCKET');
      expect(Object.keys(evaluateAllFlags('u1', {})).length).toBe(4);

      const ab1 = assignABVariant('hero_cta_experiment_v1', 'user_x');
      const ab2 = assignABVariant('hero_cta_experiment_v1', 'user_x');
      expect(ab1.variant).toBe(ab2.variant);

      clearExperimentEvents();
      recordExperimentEvent({
        experimentId: 'hero_cta_experiment_v1',
        userId: 'user_x',
        variant: 'A',
        eventType: 'exposure',
      });
      recordExperimentEvent({
        experimentId: 'hero_cta_experiment_v1',
        userId: 'user_x',
        variant: 'A',
        eventType: 'conversion',
      });
      expect(getExperimentSummary('hero_cta_experiment_v1').variants.A.conversionRate).toBe(100);

      const okCanary = executeCanaryRollout(stagePercent => ({
        stagePercent,
        httpStatus: 200,
        errorRatePercent: 0.1,
        p95LatencyMs: 150,
      }));
      expect(okCanary.finalStatus).toBe('COMPLETED_100');

      const failCanary = executeCanaryRollout(stagePercent => ({
        stagePercent,
        httpStatus: stagePercent === 10 ? 500 : 200,
        errorRatePercent: stagePercent === 10 ? 5.0 : 0.1,
        p95LatencyMs: stagePercent === 10 ? 1500 : 150,
      }));
      expect(failCanary.finalStatus).toBe('ROLLED_BACK');
      expect(failCanary.activeStablePercent).toBe(100);

      // 지연 시간(P95)만 초과하는 케이스 커버
      const latencyFailCanary = executeCanaryRollout(stagePercent => ({
        stagePercent,
        httpStatus: 200,
        errorRatePercent: 0.1,
        p95LatencyMs: stagePercent === 1 ? 1500 : 100,
      }));
      expect(latencyFailCanary.finalStatus).toBe('ROLLED_BACK');
      expect(latencyFailCanary.failedStagePercent).toBe(1);
    });
  });
});

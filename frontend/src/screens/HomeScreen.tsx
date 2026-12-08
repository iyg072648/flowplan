import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  useWindowDimensions,
  ActivityIndicator,
} from 'react-native';
import {
  Timer,
  ArrowRight,
  Check,
  Clock,
  Calendar as CalendarIcon,
  Plus,
  Flame,
  Compass,
  FileText,
  Target,
  Sparkles,
} from 'lucide-react';
import { PomodoroTimerModal } from '../components/PomodoroTimerModal';
import {
  GoalItem,
  TaskItem,
  StudySessionItem,
  getTodayDateStr,
  addDaysToDateStr,
} from '../store/flowPlanStore';
import {
  evaluateClientFlags,
  assignClientABVariant,
  trackClientExperimentEvent,
  HERO_CTA_EXPERIMENT_ID,
} from '../utils/featureFlags';
import { THEME } from '../theme/tokens';

interface HomeScreenProps {
  nickname: string;
  targetExam: string;
  accessToken?: string;
  goals?: GoalItem[];
  tasks: TaskItem[];
  sessions: StudySessionItem[];
  onToggleTask: (taskId: string) => void;
  onOpenTaskDetail?: (task: TaskItem) => void;
  onRescheduleDelayed: () => number;
  onRecordSession: (payload: {
    focusedMinutes: number;
    taskId?: string;
    startTime: string;
    endTime: string;
    completeTask?: boolean;
  }) => void;
  onNavigateToCalendar: () => void;
  onNavigateToGoalCreate: () => void;
}

const DAY_NAMES = ['일', '월', '화', '수', '목', '금', '토'];

const diffDaysBetween = (fromStr: string, toStr: string): number => {
  const [fy, fm, fd] = fromStr.split('-').map(Number);
  const [ty, tm, td] = toStr.split('-').map(Number);
  const fromUtc = Date.UTC(fy, fm - 1, fd);
  const toUtc = Date.UTC(ty, tm - 1, td);
  return Math.round((toUtc - fromUtc) / (1000 * 60 * 60 * 24));
};

export const HomeScreen: React.FC<HomeScreenProps> = ({
  nickname,
  targetExam,
  accessToken,
  goals = [],
  tasks,
  sessions,
  onToggleTask,
  onOpenTaskDetail,
  onRescheduleDelayed,
  onRecordSession,
  onNavigateToCalendar,
  onNavigateToGoalCreate,
}) => {
  const { width } = useWindowDimensions();
  const isDesktop = width >= 860;

  // Feature Flag 평가 및 A/B 테스트 Variant 일관 할당
  const flags = useMemo(() => evaluateClientFlags(nickname || 'anonymous'), [nickname]);
  const abAssignment = useMemo(
    () => assignClientABVariant(HERO_CTA_EXPERIMENT_ID, nickname || 'anonymous'),
    [nickname]
  );

  // 노출(exposure) 이벤트 최초 1회 기록
  const exposureLoggedRef = useRef(false);
  useEffect(() => {
    if (!exposureLoggedRef.current) {
      exposureLoggedRef.current = true;
      trackClientExperimentEvent(
        HERO_CTA_EXPERIMENT_ID,
        nickname || 'anonymous',
        abAssignment.variant,
        'exposure'
      );
    }
  }, [nickname, abAssignment.variant]);

  const todayStr = getTodayDateStr();
  const now = new Date();
  const todayFormatted = `${now.getFullYear()}. ${String(now.getMonth() + 1).padStart(
    2,
    '0'
  )}. ${String(now.getDate()).padStart(2, '0')} (${DAY_NAMES[now.getDay()]})`;

  const todayTasks = useMemo(
    () => tasks.filter(t => t.scheduledDate === todayStr),
    [tasks, todayStr]
  );

  const delayedCount = useMemo(
    () => tasks.filter(t => !t.isDone && t.scheduledDate < todayStr).length,
    [tasks, todayStr]
  );

  const todayFocusedMinutes = useMemo(
    () =>
      sessions
        .filter(s => s.date === todayStr)
        .reduce((sum, s) => sum + (s.focusedMinutes || 0), 0),
    [sessions, todayStr]
  );

  const { weekActivity, streakDays } = useMemo(() => {
    const studiedDates = new Set(
      sessions.filter(s => s.focusedMinutes > 0).map(s => s.date)
    );
    tasks.forEach(t => {
      if (t.isDone) studiedDates.add(t.scheduledDate);
    });

    const todayDow = now.getDay();
    const sundayStr = addDaysToDateStr(todayStr, -todayDow);
    const weekActivityArr = DAY_NAMES.map((day, idx) => {
      const dateStr = addDaysToDateStr(sundayStr, idx);
      return {
        day,
        isToday: idx === todayDow,
        isDone: studiedDates.has(dateStr),
      };
    });

    let streak = 0;
    let cursor = todayStr;
    while (studiedDates.has(cursor)) {
      streak += 1;
      cursor = addDaysToDateStr(cursor, -1);
    }

    return { weekActivity: weekActivityArr, streakDays: streak };
  }, [sessions, tasks, todayStr]);

  const [isRescheduling, setIsRescheduling] = useState(false);
  const [isTimerModalOpen, setIsTimerModalOpen] = useState(false);
  const [timerTargetTask, setTimerTargetTask] = useState<{ id?: string; title: string }>({
    title: '오늘의 집중 학습',
  });

  const openTimerForTask = (task?: TaskItem) => {
    if (task) {
      setTimerTargetTask({ id: task.id, title: task.title });
    } else {
      setTimerTargetTask({ title: '오늘의 집중 학습' });
    }
    setIsTimerModalOpen(true);
  };

  const handleSessionSaved = (
    minutes: number,
    completedTaskId?: string,
    startTime?: string,
    endTime?: string
  ) => {
    const endIso = endTime || new Date().toISOString();
    const startIso =
      startTime || new Date(Date.now() - minutes * 60 * 1000).toISOString();
    onRecordSession({
      focusedMinutes: minutes,
      taskId: completedTaskId || timerTargetTask.id,
      startTime: startIso,
      endTime: endIso,
      completeTask: Boolean(completedTaskId),
    });
  };

  const handleReschedule = () => {
    if (isRescheduling) return;
    setIsRescheduling(true);
    try {
      const moved = onRescheduleDelayed();
      if (moved > 0) {
        alert(`밀린 학습 ${moved}개를 오늘부터 남은 일정으로 재조정했습니다.`);
      }
    } finally {
      setIsRescheduling(false);
    }
  };

  const completedCount = todayTasks.filter(t => t.isDone).length;
  const totalCount = todayTasks.length;
  const progressPercent = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

  // D-Day 카운트다운 · 지연 위험도 · 오늘의 최우선 집중 추천 계산
  const { focusGoalInsight, topRecommendedTask } = useMemo(() => {
    const activeGoals = goals
      .map(g => {
        const gTasks = tasks.filter(t => t.goalId === g.id);
        const pendingTasks = gTasks.filter(t => !t.isDone);
        const remainingMinutes = pendingTasks.reduce((sum, t) => sum + (t.durationMinutes || 0), 0);
        const diffDays = diffDaysBetween(todayStr, g.endDate);
        const availableDays = Math.max(1, diffDays + 1);
        const requiredDaily = Math.ceil(remainingMinutes / availableDays);
        const dailyCap = Math.max(15, g.dailyMinutes || 60);
        const ratio = remainingMinutes > 0 ? requiredDaily / dailyCap : 0;

        let riskLevel: 'SAFE' | 'WARN' | 'DANGER' = 'SAFE';
        let riskLabel = '안전';
        if (remainingMinutes > 0 && (diffDays < 0 || ratio > 1.35)) {
          riskLevel = 'DANGER';
          riskLabel = '위험';
        } else if (remainingMinutes > 0 && ratio > 1.0) {
          riskLevel = 'WARN';
          riskLabel = '주의';
        }

        const ddayLabel =
          diffDays > 0 ? `D-${diffDays}` : diffDays === 0 ? 'D-Day' : `D+${Math.abs(diffDays)}`;

        return {
          goal: g,
          diffDays,
          ddayLabel,
          pendingCount: pendingTasks.length,
          remainingMinutes,
          requiredDaily,
          riskLevel,
          riskLabel,
        };
      })
      .sort((a, b) => {
        if ((a.pendingCount > 0) !== (b.pendingCount > 0)) return a.pendingCount > 0 ? -1 : 1;
        return a.diffDays - b.diffDays;
      });

    const pendingAll = tasks
      .filter(t => !t.isDone)
      .sort((a, b) => {
        if (a.scheduledDate !== b.scheduledDate) {
          return a.scheduledDate < b.scheduledDate ? -1 : 1;
        }
        return a.durationMinutes - b.durationMinutes;
      });

    return {
      focusGoalInsight: activeGoals[0] || null,
      topRecommendedTask: pendingAll[0] || null,
    };
  }, [goals, tasks, todayStr]);

  const renderDdayAndRecommendationWidget = () => {
    if (!focusGoalInsight && !topRecommendedTask) return null;

    const riskStyle =
      focusGoalInsight?.riskLevel === 'DANGER'
        ? { bg: THEME.dangerBg, border: '#FECACA', text: THEME.dangerText }
        : focusGoalInsight?.riskLevel === 'WARN'
        ? { bg: THEME.warnBg, border: THEME.warnBorder, text: THEME.warnText }
        : { bg: THEME.accentSoft, border: THEME.accentBorder, text: THEME.accentText };

    return (
      <View style={styles.insightCard}>
        {focusGoalInsight && (
          <View style={styles.ddayHeader}>
            <View style={styles.ddayLeft}>
              <View style={styles.ddayPill}>
                <Target size={13} color="#FFFFFF" strokeWidth={2.2} />
                <Text style={styles.ddayPillText}>{focusGoalInsight.ddayLabel}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.ddayGoalName} numberOfLines={1}>
                  {focusGoalInsight.goal.name}
                </Text>
                <Text style={styles.ddayGoalMeta}>
                  마감 {focusGoalInsight.goal.endDate} · 잔여 {focusGoalInsight.pendingCount}개 (일 권장{' '}
                  {focusGoalInsight.requiredDaily}분)
                </Text>
              </View>
            </View>
            <View
              style={[
                styles.riskBadge,
                { backgroundColor: riskStyle.bg, borderColor: riskStyle.border },
              ]}
            >
              <Text style={[styles.riskBadgeText, { color: riskStyle.text }]}>
                지연 위험 · {focusGoalInsight.riskLabel}
              </Text>
            </View>
          </View>
        )}

        {topRecommendedTask && (
          <View style={styles.recommendBox}>
            <View style={styles.recommendLeft}>
              <View style={styles.recommendTagRow}>
                <Sparkles size={12} color={THEME.accent} strokeWidth={2.2} />
                <Text style={styles.recommendTag}>오늘의 최우선 집중 추천</Text>
                {topRecommendedTask.scheduledDate < todayStr && (
                  <Text style={styles.overdueTag}>지연됨</Text>
                )}
              </View>
              <Text style={styles.recommendTitle} numberOfLines={1}>
                {topRecommendedTask.title}
              </Text>
              <Text style={styles.recommendMeta}>
                {topRecommendedTask.goalName} · {topRecommendedTask.durationMinutes}분 ·{' '}
                {topRecommendedTask.scheduledDate}
              </Text>
            </View>
            {flags.pomodoro_timer && (
              <TouchableOpacity
                style={styles.recommendStartBtn}
                onPress={() => openTimerForTask(topRecommendedTask)}
                activeOpacity={0.85}
              >
                <Timer size={13} color="#FFFFFF" strokeWidth={2.2} />
                <Text style={styles.recommendStartBtnText}>바로 집중</Text>
              </TouchableOpacity>
            )}
          </View>
        )}
      </View>
    );
  };

  const renderFocusHeroCard = () => (
    <View style={[styles.heroCard, isDesktop && styles.heroCardDesktop]}>
      <View style={styles.heroLeft}>
        <View style={styles.focusBadge}>
          <View style={styles.focusDot} />
          <Text style={styles.focusBadgeText}>오늘의 집중</Text>
        </View>
        <Text style={[styles.heroTitle, isDesktop && styles.heroTitleDesktop]}>
          오늘 할 일 {totalCount}개 중{'\n'}
          {completedCount}개를 완료했습니다
        </Text>
        <Text style={styles.heroSubtext}>
          핵심 목표 · {targetExam}
        </Text>

        <View style={styles.heroActionRow}>
          {flags.pomodoro_timer && (
            <TouchableOpacity
              style={[
                styles.primaryActionBtn,
                abAssignment.variant === 'B' && { backgroundColor: THEME.accent },
              ]}
              onPress={() => {
                trackClientExperimentEvent(
                  HERO_CTA_EXPERIMENT_ID,
                  nickname || 'anonymous',
                  abAssignment.variant,
                  'conversion'
                );
                openTimerForTask();
              }}
              activeOpacity={0.85}
            >
              <Timer size={15} color="#FFFFFF" strokeWidth={2} />
              <Text style={styles.primaryActionBtnText}>
                {abAssignment.variant === 'B' ? '25분 바로 집중하기' : '뽀모도로 시작'}
              </Text>
            </TouchableOpacity>
          )}
          <TouchableOpacity
            style={styles.secondaryActionBtn}
            onPress={onNavigateToCalendar}
            activeOpacity={0.8}
          >
            <Text style={styles.secondaryActionBtnText}>일정 보기</Text>
            <ArrowRight size={14} color={THEME.ink} strokeWidth={2} />
          </TouchableOpacity>
        </View>
      </View>

      <View style={styles.progressSummaryBox}>
        <Text style={styles.progressNumber}>{progressPercent}%</Text>
        <Text style={styles.progressLabel}>오늘 달성률</Text>
        <View style={styles.progressTrack}>
          <View style={[styles.progressFill, { width: `${progressPercent}%` }]} />
        </View>
      </View>
    </View>
  );

  const renderRescheduleBanner = () =>
    flags.smart_reschedule && delayedCount > 0 ? (
      <View style={styles.rescheduleBanner}>
        <View style={styles.warnIconBox}>
          <Clock size={18} color={THEME.warnAccent} strokeWidth={2} />
        </View>
        <View style={styles.rescheduleContent}>
          <Text style={styles.rescheduleTitle}>밀린 학습이 {delayedCount}개 있습니다</Text>
          <Text style={styles.rescheduleDesc}>
            남은 기간에 맞게 일정을 균등하게 재배치할 수 있습니다.
          </Text>
        </View>
        <TouchableOpacity
          style={styles.rescheduleAction}
          onPress={handleReschedule}
          activeOpacity={0.8}
          disabled={isRescheduling}
        >
          {isRescheduling ? (
            <ActivityIndicator size="small" color={THEME.warnAccent} />
          ) : (
            <Text style={styles.rescheduleActionText}>재조정</Text>
          )}
        </TouchableOpacity>
      </View>
    ) : null;

  const renderDailyTasksCard = () => (
    <View style={styles.sectionBlock}>
      <View style={styles.sectionHeader}>
        <View style={styles.sectionTitleRow}>
          <Text style={styles.sectionTitle}>오늘의 할 일</Text>
          <View style={styles.countChip}>
            <Text style={styles.countChipText}>{totalCount}</Text>
          </View>
        </View>
        <TouchableOpacity
          style={styles.linkBtn}
          onPress={onNavigateToCalendar}
          activeOpacity={0.7}
        >
          <Text style={styles.linkBtnText}>전체 일정</Text>
          <ArrowRight size={14} color={THEME.inkSecondary} strokeWidth={2} />
        </TouchableOpacity>
      </View>

      <View style={styles.cardSurface}>
        {todayTasks.length === 0 ? (
          <View style={styles.emptyState}>
            <Text style={styles.emptyTitle}>오늘 예정된 학습이 없습니다</Text>
            <Text style={styles.emptyDesc}>
              새 목표를 등록하면 오늘부터 마감일까지 일별 일정이 자동으로 배정됩니다.
            </Text>
            <TouchableOpacity
              style={styles.emptyActionBtn}
              onPress={onNavigateToGoalCreate}
              activeOpacity={0.85}
            >
              <Plus size={15} color="#FFFFFF" strokeWidth={2.2} />
              <Text style={styles.emptyActionBtnText}>새 목표 만들기</Text>
            </TouchableOpacity>
          </View>
        ) : (
          todayTasks.map((task, idx) => (
            <View key={task.id}>
              <TouchableOpacity
                style={styles.taskRow}
                onPress={() => onToggleTask(task.id)}
                activeOpacity={0.7}
              >
                <View style={[styles.checkbox, task.isDone && styles.checkboxChecked]}>
                  {task.isDone && <Check size={13} color="#FFFFFF" strokeWidth={2.75} />}
                </View>

                <View style={styles.taskInfo}>
                  <Text style={[styles.taskTitle, task.isDone && styles.taskTitleDone]}>
                    {task.title}
                  </Text>
                  <View style={styles.taskMeta}>
                    <View style={[styles.goalDot, { backgroundColor: task.goalColor }]} />
                    <Text style={styles.goalText}>{task.goalName}</Text>
                    <Text style={styles.metaSep}>·</Text>
                    <Text style={styles.durationText}>{task.durationMinutes}분</Text>
                    {(task.memo || task.referenceUrl) && (
                      <>
                        <Text style={styles.metaSep}>·</Text>
                        <Text style={styles.memoBadgeText}>메모</Text>
                      </>
                    )}
                  </View>
                </View>

                {onOpenTaskDetail && (
                  <TouchableOpacity
                    style={[
                      styles.detailChip,
                      (task.memo || task.referenceUrl) && styles.detailChipActive,
                    ]}
                    onPress={() => onOpenTaskDetail(task)}
                    activeOpacity={0.75}
                  >
                    <FileText
                      size={13}
                      color={task.memo || task.referenceUrl ? THEME.accentText : THEME.inkMuted}
                      strokeWidth={2}
                    />
                  </TouchableOpacity>
                )}

                {flags.pomodoro_timer && (
                  <TouchableOpacity
                    style={styles.timerChip}
                    onPress={() => openTimerForTask(task)}
                    activeOpacity={0.75}
                  >
                    <Timer size={13} color={THEME.accentText} strokeWidth={2} />
                    <Text style={styles.timerChipText}>집중</Text>
                  </TouchableOpacity>
                )}
              </TouchableOpacity>
              {idx < todayTasks.length - 1 && <View style={styles.divider} />}
            </View>
          ))
        )}
      </View>
    </View>
  );

  const renderWeeklySummaryWidget = () => (
    <View style={styles.sideCard}>
      <View style={styles.sideHeader}>
        <Text style={styles.sideTitle}>이번 주 집중 현황</Text>
        <View style={styles.streakBadge}>
          <Flame size={13} color={THEME.warnAccent} strokeWidth={2} />
          <Text style={styles.streakBadgeText}>{streakDays}일 연속</Text>
        </View>
      </View>

      <View style={styles.metricRow}>
        <View style={styles.metricBox}>
          <Text style={styles.metricValue}>
            {Math.floor(todayFocusedMinutes / 60)}시간 {todayFocusedMinutes % 60}분
          </Text>
          <Text style={styles.metricLabel}>오늘 누적 집중</Text>
        </View>
        <View style={styles.metricDivider} />
        <View style={styles.metricBox}>
          <Text style={styles.metricValue}>
            {completedCount}/{totalCount}
          </Text>
          <Text style={styles.metricLabel}>오늘 완료 과제</Text>
        </View>
      </View>

      <View style={styles.weekRow}>
        {weekActivity.map(item => (
          <View key={item.day} style={styles.weekCol}>
            <View
              style={[
                styles.weekDot,
                item.isDone && styles.weekDotDone,
                item.isToday && !item.isDone && styles.weekDotToday,
              ]}
            >
              {item.isDone && <Check size={12} color="#FFFFFF" strokeWidth={2.5} />}
            </View>
            <Text style={[styles.weekDay, item.isToday && styles.weekDayToday]}>
              {item.day}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );

  const renderStudyNoteWidget = () => (
    <View style={styles.noteCard}>
      <View style={styles.noteHeader}>
        <Compass size={16} color={THEME.accent} strokeWidth={2} />
        <Text style={styles.noteTitle}>학습 가이드</Text>
      </View>
      <Text style={styles.noteBody}>
        {totalCount === 0
          ? `${targetExam} 목표를 작은 단위로 나누어 등록해 보세요. 하루 25분 집중 세션부터 시작하면 부담 없이 흐름을 만들 수 있습니다.`
          : progressPercent === 100
          ? `오늘 예정된 ${totalCount}개의 학습을 모두 마쳤습니다. 캘린더에서 내일 일정을 미리 확인해 보세요.`
          : `오늘 달성률은 ${progressPercent}%입니다. 남은 ${
              totalCount - completedCount
            }개의 과제를 타이머로 하나씩 마무리해 보세요.`}
      </Text>
      <TouchableOpacity
        style={styles.noteBtn}
        onPress={onNavigateToGoalCreate}
        activeOpacity={0.8}
      >
        <Text style={styles.noteBtnText}>새 목표 추가하기</Text>
        <ArrowRight size={13} color={THEME.ink} strokeWidth={2} />
      </TouchableOpacity>
    </View>
  );

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={[styles.content, isDesktop && styles.contentDesktop]}
    >
      {/* 상단 인사 헤더 */}
      <View style={[styles.headerSection, isDesktop && styles.headerSectionDesktop]}>
        <View>
          <Text style={[styles.greetingTitle, isDesktop && styles.greetingTitleDesktop]}>
            안녕하세요, {nickname}님
          </Text>
          <Text style={styles.greetingSub}>오늘의 학습 계획을 차분하게 정리해 보세요.</Text>
        </View>
        <View style={styles.datePill}>
          <CalendarIcon size={14} color={THEME.inkSecondary} strokeWidth={1.85} />
          <Text style={styles.datePillText}>{todayFormatted}</Text>
        </View>
      </View>

      {isDesktop ? (
        <View style={styles.desktopGrid}>
          <View style={styles.desktopMainCol}>
            {renderFocusHeroCard()}
            {renderDdayAndRecommendationWidget()}
            {renderDailyTasksCard()}
          </View>
          <View style={styles.desktopSideCol}>
            {renderRescheduleBanner()}
            {flags.weekly_streak_widget && renderWeeklySummaryWidget()}
            {flags.study_guide_card && renderStudyNoteWidget()}
          </View>
        </View>
      ) : (
        <View style={styles.mobileStack}>
          {renderFocusHeroCard()}
          {renderDdayAndRecommendationWidget()}
          {renderRescheduleBanner()}
          {renderDailyTasksCard()}
          {flags.weekly_streak_widget && renderWeeklySummaryWidget()}
        </View>
      )}

      <PomodoroTimerModal
        visible={isTimerModalOpen}
        onClose={() => setIsTimerModalOpen(false)}
        taskTitle={timerTargetTask.title}
        taskId={timerTargetTask.id}
        accessToken={accessToken}
        onSessionSaved={handleSessionSaved}
      />
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: THEME.bg },
  content: { paddingHorizontal: 20, paddingTop: 20, paddingBottom: 100 },
  contentDesktop: { paddingHorizontal: 32, paddingTop: 28, paddingBottom: 48 },
  headerSection: { marginBottom: 20, gap: 10 },
  headerSectionDesktop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    marginBottom: 24,
  },
  greetingTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: THEME.ink,
    letterSpacing: -0.5,
    marginBottom: 4,
  },
  greetingTitleDesktop: { fontSize: 25 },
  greetingSub: { fontSize: 13.5, color: THEME.inkSecondary },
  datePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    backgroundColor: THEME.surface,
    borderWidth: 1,
    borderColor: THEME.border,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 10,
  },
  datePillText: { fontSize: 12.5, fontWeight: '600', color: THEME.inkSecondary },
  desktopGrid: { flexDirection: 'row', alignItems: 'flex-start', gap: 24 },
  desktopMainCol: { flex: 1.45, gap: 24 },
  desktopSideCol: { flex: 1, gap: 18 },
  mobileStack: { gap: 18 },

  // Hero Card (Clean White Paper Card with Subtle Forest Accent)
  heroCard: {
    backgroundColor: THEME.surface,
    borderRadius: 16,
    padding: 22,
    borderWidth: 1,
    borderColor: THEME.border,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 16,
  },
  heroCardDesktop: { padding: 26 },
  heroLeft: { flex: 1 },
  focusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    backgroundColor: THEME.accentSoft,
    borderWidth: 1,
    borderColor: THEME.accentBorder,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    marginBottom: 14,
  },
  focusDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: THEME.accent },
  focusBadgeText: { fontSize: 11.5, fontWeight: '700', color: THEME.accentText },
  heroTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: THEME.ink,
    lineHeight: 28,
    letterSpacing: -0.4,
    marginBottom: 6,
  },
  heroTitleDesktop: { fontSize: 22, lineHeight: 31 },
  heroSubtext: { fontSize: 13, color: THEME.inkMuted, marginBottom: 18 },
  heroActionRow: { flexDirection: 'row', alignItems: 'center', gap: 10, flexWrap: 'wrap' },
  primaryActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: THEME.primary,
    paddingHorizontal: 15,
    paddingVertical: 10,
    borderRadius: 10,
  },
  primaryActionBtnText: { fontSize: 13, fontWeight: '600', color: '#FFFFFF' },
  secondaryActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: THEME.bg,
    borderWidth: 1,
    borderColor: THEME.border,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
  },
  secondaryActionBtnText: { fontSize: 13, fontWeight: '600', color: THEME.ink },
  progressSummaryBox: {
    width: 112,
    backgroundColor: THEME.bg,
    borderWidth: 1,
    borderColor: THEME.border,
    borderRadius: 14,
    paddingVertical: 16,
    paddingHorizontal: 12,
    alignItems: 'center',
  },
  progressNumber: { fontSize: 24, fontWeight: '800', color: THEME.accent, letterSpacing: -0.5 },
  progressLabel: { fontSize: 11, color: THEME.inkMuted, marginTop: 2, marginBottom: 10 },
  progressTrack: {
    width: '100%',
    height: 6,
    backgroundColor: THEME.border,
    borderRadius: 3,
    overflow: 'hidden',
  },
  progressFill: { height: '100%', backgroundColor: THEME.accent, borderRadius: 3 },

  // Reschedule Banner
  rescheduleBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: THEME.warnBg,
    borderWidth: 1,
    borderColor: THEME.warnBorder,
    borderRadius: 14,
    padding: 14,
    gap: 12,
  },
  warnIconBox: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#FFEDD5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  rescheduleContent: { flex: 1 },
  rescheduleTitle: { fontSize: 13.5, fontWeight: '700', color: THEME.warnText, marginBottom: 2 },
  rescheduleDesc: { fontSize: 12, color: THEME.warnAccent, lineHeight: 17 },
  rescheduleAction: {
    backgroundColor: THEME.surface,
    borderWidth: 1,
    borderColor: THEME.warnBorder,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
  },
  rescheduleActionText: { fontSize: 12, fontWeight: '700', color: THEME.warnText },

  // Daily Tasks Section
  sectionBlock: { gap: 12 },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  sectionTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  sectionTitle: { fontSize: 17, fontWeight: '700', color: THEME.ink, letterSpacing: -0.3 },
  countChip: {
    backgroundColor: THEME.surfaceMuted,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
  },
  countChipText: { fontSize: 12, fontWeight: '700', color: THEME.inkSecondary },
  linkBtn: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  linkBtnText: { fontSize: 12.5, fontWeight: '600', color: THEME.inkSecondary },
  cardSurface: {
    backgroundColor: THEME.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: THEME.border,
    paddingHorizontal: 18,
    paddingVertical: 6,
  },
  emptyState: { paddingVertical: 32, alignItems: 'center' },
  emptyTitle: { fontSize: 14.5, fontWeight: '700', color: THEME.ink, marginBottom: 6 },
  emptyDesc: {
    fontSize: 12.5,
    color: THEME.inkMuted,
    textAlign: 'center',
    lineHeight: 19,
    marginBottom: 16,
  },
  emptyActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: THEME.primary,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 10,
  },
  emptyActionBtnText: { fontSize: 13, fontWeight: '600', color: '#FFFFFF' },
  taskRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 14, gap: 12 },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: THEME.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxChecked: { backgroundColor: THEME.accent, borderColor: THEME.accent },
  taskInfo: { flex: 1 },
  taskTitle: { fontSize: 14.5, fontWeight: '600', color: THEME.ink, marginBottom: 4 },
  taskTitleDone: { textDecorationLine: 'line-through', color: THEME.inkSubtle },
  taskMeta: { flexDirection: 'row', alignItems: 'center' },
  goalDot: { width: 7, height: 7, borderRadius: 3.5, marginRight: 6 },
  goalText: { fontSize: 12, color: THEME.inkSecondary, fontWeight: '500' },
  metaSep: { fontSize: 12, color: THEME.inkSubtle, marginHorizontal: 6 },
  durationText: { fontSize: 12, color: THEME.inkMuted },
  memoBadgeText: { fontSize: 11, fontWeight: '700', color: THEME.accentText },
  detailChip: {
    width: 30,
    height: 30,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: THEME.bg,
    borderWidth: 1,
    borderColor: THEME.border,
  },
  detailChipActive: {
    backgroundColor: THEME.accentSoft,
    borderColor: THEME.accentBorder,
  },
  insightCard: {
    backgroundColor: THEME.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: THEME.border,
    padding: 18,
    gap: 14,
  },
  ddayHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
    flexWrap: 'wrap',
  },
  ddayLeft: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1, minWidth: 200 },
  ddayPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: THEME.primary,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 9,
  },
  ddayPillText: { fontSize: 12.5, fontWeight: '800', color: '#FFFFFF', letterSpacing: -0.2 },
  ddayGoalName: { fontSize: 14.5, fontWeight: '700', color: THEME.ink, marginBottom: 2 },
  ddayGoalMeta: { fontSize: 11.5, color: THEME.inkMuted },
  riskBadge: {
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  riskBadgeText: { fontSize: 11.5, fontWeight: '700' },
  recommendBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    backgroundColor: THEME.bg,
    borderWidth: 1,
    borderColor: THEME.border,
    borderRadius: 12,
    padding: 13,
  },
  recommendLeft: { flex: 1 },
  recommendTagRow: { flexDirection: 'row', alignItems: 'center', gap: 5, marginBottom: 4 },
  recommendTag: { fontSize: 11.5, fontWeight: '700', color: THEME.accentText },
  overdueTag: {
    fontSize: 10.5,
    fontWeight: '700',
    color: THEME.warnText,
    backgroundColor: THEME.warnBg,
    paddingHorizontal: 6,
    paddingVertical: 1,
    borderRadius: 6,
  },
  recommendTitle: { fontSize: 14, fontWeight: '700', color: THEME.ink, marginBottom: 2 },
  recommendMeta: { fontSize: 11.5, color: THEME.inkMuted },
  recommendStartBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: THEME.accent,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 9,
  },
  recommendStartBtnText: { fontSize: 12, fontWeight: '700', color: '#FFFFFF' },
  timerChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: THEME.accentSoft,
    borderWidth: 1,
    borderColor: THEME.accentBorder,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  timerChipText: { fontSize: 11.5, fontWeight: '700', color: THEME.accentText },
  divider: { height: 1, backgroundColor: THEME.border },

  // Side Widgets
  sideCard: {
    backgroundColor: THEME.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: THEME.border,
    padding: 20,
  },
  sideHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  sideTitle: { fontSize: 15, fontWeight: '700', color: THEME.ink },
  streakBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: THEME.warnBg,
    borderWidth: 1,
    borderColor: THEME.warnBorder,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
  },
  streakBadgeText: { fontSize: 11.5, fontWeight: '700', color: THEME.warnText },
  metricRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: THEME.bg,
    borderRadius: 12,
    paddingVertical: 14,
    marginBottom: 16,
  },
  metricBox: { flex: 1, alignItems: 'center' },
  metricValue: { fontSize: 16, fontWeight: '700', color: THEME.ink, marginBottom: 2 },
  metricLabel: { fontSize: 11.5, color: THEME.inkMuted },
  metricDivider: { width: 1, height: 26, backgroundColor: THEME.border },
  weekRow: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 4 },
  weekCol: { alignItems: 'center', gap: 6 },
  weekDot: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: THEME.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  weekDotDone: { backgroundColor: THEME.accent },
  weekDotToday: { borderWidth: 1.5, borderColor: THEME.ink, backgroundColor: THEME.surface },
  weekDay: { fontSize: 11.5, color: THEME.inkMuted, fontWeight: '600' },
  weekDayToday: { color: THEME.ink, fontWeight: '700' },

  noteCard: {
    backgroundColor: THEME.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: THEME.border,
    padding: 20,
  },
  noteHeader: { flexDirection: 'row', alignItems: 'center', gap: 7, marginBottom: 10 },
  noteTitle: { fontSize: 14.5, fontWeight: '700', color: THEME.ink },
  noteBody: { fontSize: 13, color: THEME.inkSecondary, lineHeight: 20, marginBottom: 14 },
  noteBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    backgroundColor: THEME.bg,
    borderWidth: 1,
    borderColor: THEME.border,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 9,
  },
  noteBtnText: { fontSize: 12, fontWeight: '600', color: THEME.ink },
});

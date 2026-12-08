import React, { useState, useMemo, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView } from 'react-native';
import {
  GoalItem,
  TaskItem,
  StudySessionItem,
  getTodayDateStr,
  addDaysToDateStr,
} from '../store/flowPlanStore';

interface DailyStatItem {
  day: string;
  date: string;
  minutes: number;
  isPeak: boolean;
}

interface StatsScreenProps {
  nickname?: string;
  goals: GoalItem[];
  tasks: TaskItem[];
  sessions: StudySessionItem[];
}

const DAY_NAMES = ['일', '월', '화', '수', '목', '금', '토'];

const formatHoursMins = (minutes: number): string => {
  const safe = Math.max(0, Math.floor(minutes));
  const h = Math.floor(safe / 60);
  const m = safe % 60;
  return `${h}시간 ${m}분`;
};

export const StatsScreen: React.FC<StatsScreenProps> = ({
  nickname,
  goals,
  tasks,
  sessions,
}) => {
  const [period, setPeriod] = useState<'WEEKLY' | 'MONTHLY'>('WEEKLY');
  const todayStr = getTodayDateStr();

  const stats = useMemo(() => {
    // 1. 기간별 차트 데이터 산출 (더미 0%, 실제 sessions 기록 기반)
    const rawChart: Array<{ day: string; date: string; minutes: number }> = [];

    if (period === 'WEEKLY') {
      for (let i = 6; i >= 0; i--) {
        const dStr = addDaysToDateStr(todayStr, -i);
        const [y, m, d] = dStr.split('-').map(Number);
        const dow = new Date(y, m - 1, d).getDay();
        const mins = sessions
          .filter(s => s.date === dStr)
          .reduce((acc, s) => acc + (s.focusedMinutes || 0), 0);
        rawChart.push({ day: DAY_NAMES[dow], date: dStr, minutes: mins });
      }
    } else {
      // 최근 4주 주차별 집계
      for (let w = 3; w >= 0; w--) {
        const startOffset = -(w * 7 + 6);
        const endOffset = -(w * 7);
        const startStr = addDaysToDateStr(todayStr, startOffset);
        const endStr = addDaysToDateStr(todayStr, endOffset);
        const mins = sessions
          .filter(s => s.date >= startStr && s.date <= endStr)
          .reduce((acc, s) => acc + (s.focusedMinutes || 0), 0);
        rawChart.push({
          day: `${4 - w}주`,
          date: `${startStr.slice(5)} ~ ${endStr.slice(5)}`,
          minutes: mins,
        });
      }
    }

    const maxVal = Math.max(...rawChart.map(c => c.minutes), 0);
    const maxChartMinutes = Math.max(maxVal, 60);
    const chartData: DailyStatItem[] = rawChart.map(item => ({
      ...item,
      isPeak: maxVal > 0 && item.minutes === maxVal,
    }));

    const totalFocusedMinutes = rawChart.reduce((acc, c) => acc + c.minutes, 0);
    const totalTasksCount = tasks.length;
    const completedTasksCount = tasks.filter(t => t.isDone).length;
    const achievementRate =
      totalTasksCount > 0 ? Math.round((completedTasksCount / totalTasksCount) * 100) : 0;

    // 2. 목표별 진행률 집계
    const goalStats = goals.map(g => {
      const gTasks = tasks.filter(t => t.goalId === g.id);
      const total = gTasks.length;
      const completed = gTasks.filter(t => t.isDone).length;
      return {
        id: g.id,
        name: g.name,
        color: g.color || '#4F46E5',
        totalTasks: total,
        completedTasks: completed,
        remainingTasks: Math.max(0, total - completed),
        progressPercent: total > 0 ? Math.round((completed / total) * 100) : 0,
      };
    });

    // 3. 실제 데이터 기반 AI 피드백
    let aiFeedback = {
      tag: 'AI STUDY INSIGHT • READY',
      title: '첫 학습 목표와 뽀모도로 세션을 시작해 보세요!',
      body: '아직 기록된 학습 데이터가 없습니다. 새 목표를 만들고 25분 뽀모도로 타이머를 기록하면 나의 학습 패턴이 차트로 쌓입니다.',
    };

    if (achievementRate >= 80 && totalTasksCount > 0) {
      aiFeedback = {
        tag: 'AI STUDY INSIGHT • EXCELLENT',
        title: '놀라운 집중력으로 목표를 달성하고 있어요!',
        body: `전체 달성률 ${achievementRate}%, ${period === 'WEEKLY' ? '이번 주' : '최근 4주'} 총 ${formatHoursMins(totalFocusedMinutes)} 동안 몰입했습니다. 현재의 리듬을 유지해 보세요.`,
      };
    } else if (achievementRate >= 50 && totalTasksCount > 0) {
      aiFeedback = {
        tag: 'AI STUDY INSIGHT • ON TRACK',
        title: '안정적인 페이스로 목표를 향해 나아가고 있어요.',
        body: `계획의 ${achievementRate}%를 완료했습니다. 남은 ${totalTasksCount - completedTasksCount}개 과제도 뽀모도로 타이머로 나누어 진행해 보세요.`,
      };
    } else if (totalFocusedMinutes > 0 || completedTasksCount > 0) {
      aiFeedback = {
        tag: 'AI STUDY INSIGHT • STARTING UP',
        title: '꾸준한 기록이 쌓이기 시작했어요!',
        body: `${formatHoursMins(totalFocusedMinutes)}의 순공시간과 ${completedTasksCount}개의 완료 과제가 기록되었습니다. 오늘 할 일부터 하나씩 채워보세요.`,
      };
    }

    return {
      totalFocusedMinutes,
      totalFocusedFormatted: formatHoursMins(totalFocusedMinutes),
      completedTasksCount,
      totalTasksCount,
      achievementRate,
      chartData,
      maxChartMinutes,
      goalStats,
      aiFeedback,
    };
  }, [period, goals, tasks, sessions, todayStr]);

  const [selectedBar, setSelectedBar] = useState<DailyStatItem | null>(null);

  useEffect(() => {
    const peak = stats.chartData.find(c => c.isPeak) || stats.chartData[stats.chartData.length - 1] || null;
    setSelectedBar(peak);
  }, [period, stats.chartData]);

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {/* 1. 상단 타이틀 및 주간/월간 토글 */}
      <View style={styles.headerRow}>
        <View style={styles.headerLeft}>
          <Text style={styles.subTag}>LEARNING INSIGHTS</Text>
          <Text style={styles.title}>나의 학습 통계</Text>
          <Text style={styles.desc}>
            {nickname ? `${nickname} 님의 ` : ''}실제 학습 기록으로 분석한 성장 지표예요.
          </Text>
        </View>
        <View style={styles.toggleContainer}>
          <TouchableOpacity
            style={[styles.toggleBtn, period === 'WEEKLY' && styles.toggleBtnActive]}
            onPress={() => setPeriod('WEEKLY')}
            activeOpacity={0.8}
          >
            <Text style={[styles.toggleText, period === 'WEEKLY' && styles.toggleTextActive]}>
              주간
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.toggleBtn, period === 'MONTHLY' && styles.toggleBtnActive]}
            onPress={() => setPeriod('MONTHLY')}
            activeOpacity={0.8}
          >
            <Text style={[styles.toggleText, period === 'MONTHLY' && styles.toggleTextActive]}>
              월간
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* 2. 핵심 요약 카드 2분할 */}
      <View style={styles.summaryGrid}>
        <View style={styles.summaryCard}>
          <View style={[styles.iconBadge, { backgroundColor: '#DCFCE7' }]}>
            <Text style={styles.iconText}>⏱</Text>
          </View>
          <Text style={styles.cardLabel}>누적 집중 시간</Text>
          <Text style={styles.cardValue}>{stats.totalFocusedFormatted}</Text>
          <Text style={styles.cardSub}>
            {period === 'WEEKLY' ? '최근 7일' : '최근 4주'} 총 {stats.totalFocusedMinutes}분 몰입
          </Text>
        </View>

        <View style={styles.summaryCard}>
          <View style={[styles.iconBadge, { backgroundColor: '#EDE9FE' }]}>
            <Text style={styles.iconText}>✓</Text>
          </View>
          <Text style={styles.cardLabel}>완료한 학습</Text>
          <Text style={styles.cardValue}>
            {stats.completedTasksCount}
            <Text style={styles.cardValueUnit}> / {stats.totalTasksCount}개</Text>
          </Text>
          <Text style={styles.cardSub}>등록된 전체 과제 기준</Text>
        </View>
      </View>

      {/* 3. 목표 달성률 카드 */}
      <View style={styles.achievementCard}>
        <View style={styles.achievementTop}>
          <View style={[styles.iconBadge, { backgroundColor: '#FFEDD5' }]}>
            <Text style={styles.iconText}>🎯</Text>
          </View>
          <View style={styles.achievementInfo}>
            <Text style={styles.cardLabel}>종합 목표 달성률</Text>
            <Text style={styles.cardValueLarge}>{stats.achievementRate}%</Text>
          </View>
        </View>
        <View style={styles.progressBarBg}>
          <View
            style={[
              styles.progressBarFill,
              { width: `${Math.min(100, Math.max(0, stats.achievementRate))}%` },
            ]}
          />
        </View>
        <Text style={styles.cardSubText}>
          총 {stats.totalTasksCount}개의 계획 과제 중 {stats.completedTasksCount}개 완료 달성
        </Text>
      </View>

      {/* 4. 기간별 집중 시간 바 차트 */}
      <View style={styles.chartCard}>
        <View style={styles.chartHeader}>
          <View>
            <Text style={styles.chartTag}>FOCUS TIME TREND</Text>
            <Text style={styles.chartTitle}>
              {period === 'WEEKLY' ? '최근 7일 일별 집중 시간' : '최근 4주 주차별 집중 시간'}
            </Text>
          </View>
          <Text style={styles.unitText}>단위: 분</Text>
        </View>

        {selectedBar && (
          <View style={styles.selectedBarTooltip}>
            <Text style={styles.tooltipDateText}>
              📅 {selectedBar.date} ({selectedBar.day})
            </Text>
            <Text style={styles.tooltipMinutesText}>
              집중 시간: <Text style={styles.tooltipHighlight}>{selectedBar.minutes}분</Text>
              {selectedBar.isPeak ? ' 🔥 (최고 집중일)' : ''}
            </Text>
          </View>
        )}

        <View style={styles.barChartWrapper}>
          {stats.chartData.map(item => {
            const barHeight =
              item.minutes > 0
                ? Math.max(10, Math.round((item.minutes / stats.maxChartMinutes) * 110))
                : 6;
            const isSelected = selectedBar?.date === item.date;

            return (
              <TouchableOpacity
                key={item.date}
                style={styles.barColumn}
                onPress={() => setSelectedBar(item)}
                activeOpacity={0.7}
              >
                <View style={styles.barTrack}>
                  <View
                    style={[
                      styles.barFill,
                      { height: barHeight },
                      item.minutes === 0
                        ? styles.barFillEmpty
                        : item.isPeak
                        ? styles.barFillPeak
                        : styles.barFillNormal,
                      isSelected && styles.barFillSelected,
                    ]}
                  />
                </View>
                <Text
                  style={[
                    styles.dayLabel,
                    item.isPeak && styles.dayLabelPeak,
                    isSelected && styles.dayLabelSelected,
                  ]}
                >
                  {item.day}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      {/* 5. 목표별 세부 달성 현황 카드 */}
      <View style={styles.goalBreakdownCard}>
        <View style={styles.chartHeader}>
          <View>
            <Text style={styles.chartTag}>GOAL PROGRESS</Text>
            <Text style={styles.chartTitle}>목표별 달성 현황</Text>
          </View>
          <Text style={styles.unitText}>{stats.goalStats.length}개 목표 진행 중</Text>
        </View>

        {stats.goalStats.length === 0 ? (
          <View style={{ paddingVertical: 18, alignItems: 'center' }}>
            <Text style={{ fontSize: 13, color: '#94A3B8' }}>
              아직 등록된 목표가 없습니다. 새 목표를 추가해 보세요.
            </Text>
          </View>
        ) : (
          stats.goalStats.map(goal => (
            <View key={goal.id} style={styles.goalItemCard}>
              <View style={styles.goalItemHeader}>
                <View style={styles.goalItemLeft}>
                  <View style={[styles.goalDot, { backgroundColor: goal.color }]} />
                  <Text style={styles.goalItemName} numberOfLines={1}>
                    {goal.name}
                  </Text>
                </View>
                <Text style={styles.goalItemPercent}>{goal.progressPercent}%</Text>
              </View>

              <View style={styles.goalProgressBarBg}>
                <View
                  style={[
                    styles.goalProgressBarFill,
                    {
                      width: `${goal.progressPercent}%`,
                      backgroundColor: goal.color || '#4F46E5',
                    },
                  ]}
                />
              </View>

              <View style={styles.goalItemFooter}>
                <Text style={styles.goalItemFooterText}>
                  완료 {goal.completedTasks}개 / 잔여 {goal.remainingTasks}개
                </Text>
                <Text style={styles.goalItemTotalText}>총 {goal.totalTasks}개 과제</Text>
              </View>
            </View>
          ))
        )}
      </View>

      {/* 6. AI 맞춤 학습 피드백 카드 */}
      <View style={styles.aiFeedbackCard}>
        <View style={styles.sparkleBadge}>
          <Text style={styles.sparkleIcon}>✨</Text>
        </View>
        <View style={styles.aiFeedbackContent}>
          <Text style={styles.aiFeedbackTag}>{stats.aiFeedback.tag}</Text>
          <Text style={styles.aiFeedbackTitle}>{stats.aiFeedback.title}</Text>
          <Text style={styles.aiFeedbackBody}>{stats.aiFeedback.body}</Text>
        </View>
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  content: { paddingHorizontal: 20, paddingTop: 16, paddingBottom: 110 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 16 },
  headerLeft: { flex: 1, paddingRight: 10 },
  subTag: { fontSize: 11, fontWeight: '800', color: '#4F46E5', letterSpacing: 1.2, marginBottom: 6 },
  title: { fontSize: 22, fontWeight: '800', color: '#0F172A', marginBottom: 4, letterSpacing: -0.4 },
  desc: { fontSize: 13, color: '#64748B', lineHeight: 18 },
  toggleContainer: { flexDirection: 'row', backgroundColor: '#EEF2FF', borderRadius: 12, padding: 3 },
  toggleBtn: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 9 },
  toggleBtnActive: {
    backgroundColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 2,
    elevation: 1,
  },
  toggleText: { fontSize: 12, fontWeight: '700', color: '#64748B' },
  toggleTextActive: { color: '#4F46E5' },
  summaryGrid: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 14, gap: 8 },
  summaryCard: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 18,
    borderWidth: 1,
    borderColor: '#F1F5F9',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.04,
    shadowRadius: 14,
    elevation: 2,
  },
  iconBadge: { width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center', marginBottom: 10 },
  iconText: { fontSize: 16, fontWeight: '900' },
  cardLabel: { fontSize: 12, color: '#64748B', marginBottom: 4, fontWeight: '600' },
  cardValue: { fontSize: 18, fontWeight: '800', color: '#0F172A', marginBottom: 4 },
  cardValueUnit: { fontSize: 13, fontWeight: '600', color: '#94A3B8' },
  cardValueLarge: { fontSize: 26, fontWeight: '900', color: '#0F172A' },
  cardSub: { fontSize: 11, color: '#94A3B8' },
  achievementCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 20,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#F1F5F9',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.04,
    shadowRadius: 14,
    elevation: 2,
  },
  achievementTop: { flexDirection: 'row', alignItems: 'center', marginBottom: 14 },
  achievementInfo: { marginLeft: 12 },
  progressBarBg: { height: 10, backgroundColor: '#F1F5F9', borderRadius: 5, overflow: 'hidden', marginBottom: 10 },
  progressBarFill: { height: '100%', backgroundColor: '#4F46E5', borderRadius: 5 },
  cardSubText: { fontSize: 11.5, color: '#64748B', fontWeight: '500' },
  chartCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 20,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#F1F5F9',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.04,
    shadowRadius: 14,
    elevation: 2,
  },
  chartHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 14 },
  chartTag: { fontSize: 10, fontWeight: '800', color: '#4F46E5', letterSpacing: 1.1, marginBottom: 4 },
  chartTitle: { fontSize: 16, fontWeight: '800', color: '#0F172A' },
  unitText: { fontSize: 11, color: '#94A3B8' },
  selectedBarTooltip: {
    backgroundColor: '#EEF2FF',
    borderRadius: 12,
    paddingVertical: 8,
    paddingHorizontal: 12,
    marginBottom: 14,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  tooltipDateText: { fontSize: 12, fontWeight: '700', color: '#4F46E5' },
  tooltipMinutesText: { fontSize: 12, color: '#334155', fontWeight: '600' },
  tooltipHighlight: { fontWeight: '800', color: '#4F46E5' },
  barChartWrapper: { flexDirection: 'row', justifyContent: 'space-around', alignItems: 'flex-end', height: 140, paddingTop: 10 },
  barColumn: { alignItems: 'center', flex: 1 },
  barTrack: { height: 110, width: 22, justifyContent: 'flex-end', alignItems: 'center' },
  barFill: { width: '100%', borderRadius: 6 },
  barFillEmpty: { backgroundColor: '#E2E8F0' },
  barFillNormal: { backgroundColor: '#C7D2FE' },
  barFillPeak: { backgroundColor: '#4F46E5' },
  barFillSelected: { borderWidth: 2, borderColor: '#312E81' },
  dayLabel: { fontSize: 12, fontWeight: '600', color: '#94A3B8', marginTop: 8 },
  dayLabelPeak: { color: '#4F46E5', fontWeight: '800' },
  dayLabelSelected: { color: '#312E81', fontWeight: '900' },
  goalBreakdownCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 20,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#F1F5F9',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.04,
    shadowRadius: 14,
    elevation: 2,
  },
  goalItemCard: { backgroundColor: '#F8FAFC', borderRadius: 16, padding: 14, marginBottom: 10, borderWidth: 1, borderColor: '#F1F5F9' },
  goalItemHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  goalItemLeft: { flexDirection: 'row', alignItems: 'center', flex: 1, marginRight: 8 },
  goalDot: { width: 8, height: 8, borderRadius: 4, marginRight: 8 },
  goalItemName: { fontSize: 13.5, fontWeight: '700', color: '#1E293B', flex: 1 },
  goalItemPercent: { fontSize: 13, fontWeight: '800', color: '#4F46E5' },
  goalProgressBarBg: { height: 6, backgroundColor: '#E2E8F0', borderRadius: 3, overflow: 'hidden', marginBottom: 8 },
  goalProgressBarFill: { height: '100%', borderRadius: 3 },
  goalItemFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  goalItemFooterText: { fontSize: 11, color: '#64748B', fontWeight: '500' },
  goalItemTotalText: { fontSize: 11, color: '#94A3B8' },
  aiFeedbackCard: {
    backgroundColor: '#F0FDF4',
    borderRadius: 24,
    padding: 18,
    borderWidth: 1,
    borderColor: '#DCFCE7',
    flexDirection: 'row',
    alignItems: 'flex-start',
    shadowColor: '#16A34A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 12,
    elevation: 2,
  },
  sparkleBadge: { width: 36, height: 36, borderRadius: 10, backgroundColor: '#BBF7D0', alignItems: 'center', justifyContent: 'center', marginRight: 12 },
  sparkleIcon: { fontSize: 18 },
  aiFeedbackContent: { flex: 1 },
  aiFeedbackTag: { fontSize: 10, fontWeight: '800', color: '#15803D', letterSpacing: 1.1, marginBottom: 4 },
  aiFeedbackTitle: { fontSize: 14, fontWeight: '800', color: '#166534', marginBottom: 4 },
  aiFeedbackBody: { fontSize: 12, color: '#14532D', lineHeight: 18 },
});

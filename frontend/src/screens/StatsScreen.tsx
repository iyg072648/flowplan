import React, { useState, useMemo, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView } from 'react-native';
import {
  Clock,
  CheckCircle2,
  Target,
  TrendingUp,
  AlertTriangle,
  PieChart,
  Grid,
  Download,
} from 'lucide-react';
import {
  GoalItem,
  TaskItem,
  StudySessionItem,
  getTodayDateStr,
  addDaysToDateStr,
} from '../store/flowPlanStore';
import { THEME } from '../theme/tokens';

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

const HEATMAP_LEVEL_COLORS = ['#E7E5E4', '#DCFCE7', '#86EFAC', '#22C55E', '#14532D'];

const getHeatmapLevel = (minutes: number): number => {
  if (minutes <= 0) return 0;
  if (minutes < 25) return 1;
  if (minutes < 60) return 2;
  if (minutes < 120) return 3;
  return 4;
};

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

    const goalStats = goals.map(g => {
      const gTasks = tasks.filter(t => t.goalId === g.id);
      const total = gTasks.length;
      const completed = gTasks.filter(t => t.isDone).length;
      return {
        id: g.id,
        name: g.name,
        color: g.color || THEME.accent,
        totalTasks: total,
        completedTasks: completed,
        remainingTasks: Math.max(0, total - completed),
        progressPercent: total > 0 ? Math.round((completed / total) * 100) : 0,
      };
    });

    let summaryNote =
      '아직 기록된 학습 데이터가 없습니다. 새 목표를 만들고 뽀모도로 타이머로 집중 시간을 기록해 보세요.';
    if (achievementRate >= 80 && totalTasksCount > 0) {
      summaryNote = `전체 달성률 ${achievementRate}%, ${
        period === 'WEEKLY' ? '최근 7일' : '최근 4주'
      } 총 ${formatHoursMins(totalFocusedMinutes)} 집중을 기록했습니다. 꾸준한 흐름이 잘 유지되고 있습니다.`;
    } else if (achievementRate >= 50 && totalTasksCount > 0) {
      summaryNote = `계획의 ${achievementRate}%를 완료했습니다. 남은 ${
        totalTasksCount - completedTasksCount
      }개의 과제를 차분히 이어가 보세요.`;
    } else if (totalFocusedMinutes > 0 || completedTasksCount > 0) {
      summaryNote = `${formatHoursMins(
        totalFocusedMinutes
      )}의 순공시간과 ${completedTasksCount}개의 완료 과제가 기록되었습니다.`;
    }

    // 과목(목표)별 순공 시간 비중 및 편식 공부 탐지
    const taskGoalMap = new Map<string, string>();
    tasks.forEach(t => taskGoalMap.set(t.id, t.goalId));

    const goalMinutesMap = new Map<string, number>();
    goals.forEach(g => goalMinutesMap.set(g.id, 0));
    let freeMinutes = 0;

    sessions.forEach(s => {
      const mins = s.focusedMinutes || 0;
      if (mins <= 0) return;
      const gid = s.taskId ? taskGoalMap.get(s.taskId) : undefined;
      if (gid && goalMinutesMap.has(gid)) {
        goalMinutesMap.set(gid, (goalMinutesMap.get(gid) || 0) + mins);
      } else {
        freeMinutes += mins;
      }
    });

    const totalAllTimeFocus =
      Array.from(goalMinutesMap.values()).reduce((a, b) => a + b, 0) + freeMinutes;

    const subjectFocusShares = [
      ...goals.map(g => {
        const mins = goalMinutesMap.get(g.id) || 0;
        const sharePercent =
          totalAllTimeFocus > 0 ? Math.round((mins / totalAllTimeFocus) * 100) : 0;
        return {
          id: g.id,
          name: g.name,
          color: g.color || THEME.accent,
          minutes: mins,
          sharePercent,
        };
      }),
      ...(freeMinutes > 0
        ? [
            {
              id: 'free-focus',
              name: '자유 집중',
              color: '#71717A',
              minutes: freeMinutes,
              sharePercent:
                totalAllTimeFocus > 0 ? Math.round((freeMinutes / totalAllTimeFocus) * 100) : 0,
            },
          ]
        : []),
    ].sort((a, b) => b.minutes - a.minutes);

    let imbalanceWarning: string | null = null;
    if (goals.length >= 2 && totalAllTimeFocus > 0) {
      const goalOnlyShares = subjectFocusShares.filter(s => s.id !== 'free-focus');
      const top = goalOnlyShares[0];
      const neglected = goalOnlyShares.filter(s => s.minutes === 0);
      if (top && top.sharePercent >= 70) {
        imbalanceWarning = `'${top.name}'에 전체 집중 시간의 ${top.sharePercent}%가 쏠려 있습니다. 다른 목표 과목도 균형 있게 배분해 보세요.`;
      } else if (neglected.length > 0) {
        imbalanceWarning = `'${neglected[0].name}' 목표의 집중 기록이 아직 0분입니다. 짧은 15분 세션으로 균형을 맞춰 보세요.`;
      }
    }

    // 12주(84일) 학습 잔디 히트맵 데이터 생성 (12열 x 7행, 일~토)
    const dailyMinutesMap = new Map<string, number>();
    sessions.forEach(s => {
      const m = s.focusedMinutes || 0;
      if (m > 0) dailyMinutesMap.set(s.date, (dailyMinutesMap.get(s.date) || 0) + m);
    });
    // 완료된 과제도 최소 15분 활동으로 잔디에 반영 (세션 기록이 없는 날짜)
    tasks.forEach(t => {
      if (t.isDone && !dailyMinutesMap.has(t.scheduledDate)) {
        dailyMinutesMap.set(t.scheduledDate, Math.max(15, t.durationMinutes || 15));
      }
    });

    const [ty, tm, td] = todayStr.split('-').map(Number);
    const todayDow = new Date(ty, tm - 1, td).getDay();
    const endOfWeekStr = addDaysToDateStr(todayStr, 6 - todayDow);
    const heatmapWeeks: Array<Array<{ date: string; minutes: number; level: number; isFuture: boolean }>> = [];
    let activeStudyDays84 = 0;

    for (let w = 11; w >= 0; w--) {
      const weekCols: Array<{ date: string; minutes: number; level: number; isFuture: boolean }> = [];
      for (let d = 0; d < 7; d++) {
        const offset = -(w * 7 + (6 - d));
        const dStr = addDaysToDateStr(endOfWeekStr, offset);
        const isFuture = dStr > todayStr;
        const mins = isFuture ? 0 : dailyMinutesMap.get(dStr) || 0;
        if (!isFuture && mins > 0) activeStudyDays84 += 1;
        weekCols.push({
          date: dStr,
          minutes: mins,
          level: isFuture ? 0 : getHeatmapLevel(mins),
          isFuture,
        });
      }
      heatmapWeeks.push(weekCols);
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
      subjectFocusShares,
      totalAllTimeFocus,
      imbalanceWarning,
      heatmapWeeks,
      activeStudyDays84,
      summaryNote,
    };
  }, [period, goals, tasks, sessions, todayStr]);

  const [selectedBar, setSelectedBar] = useState<DailyStatItem | null>(null);
  const [selectedHeatCell, setSelectedHeatCell] = useState<{ date: string; minutes: number } | null>(
    null
  );

  const handleDownloadStudyCard = () => {
    if (typeof document === 'undefined') return;
    const canvas = document.createElement('canvas');
    const scale = 2;
    const width = 800;
    const height = 440;
    canvas.width = width * scale;
    canvas.height = height * scale;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.scale(scale, scale);

    // Warm Paper 배경
    ctx.fillStyle = '#F7F6F3';
    ctx.fillRect(0, 0, width, height);

    // 외곽 카드 프레임
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = '#E7E5E4';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(24, 24, width - 48, height - 48, 20);
    ctx.fill();
    ctx.stroke();

    // 상단 Forest Green 포인트 바
    ctx.fillStyle = '#14532D';
    ctx.beginPath();
    ctx.roundRect(24, 24, width - 48, 10, [20, 20, 0, 0]);
    ctx.fill();

    // 헤더 텍스트
    ctx.fillStyle = '#14532D';
    ctx.font = '700 13px sans-serif';
    ctx.fillText('FLOWPLAN · STUDY CERTIFICATE', 56, 72);

    ctx.fillStyle = '#18181B';
    ctx.font = '800 28px sans-serif';
    ctx.fillText(`${nickname || 'FlowPlan 학습자'}님의 학습 인증 카드`, 56, 112);

    ctx.fillStyle = '#71717A';
    ctx.font = '500 14px sans-serif';
    ctx.fillText(`발급일 ${todayStr} · 최근 12주 활동일 ${stats.activeStudyDays84}일`, 56, 138);

    // 3개 핵심 지표 박스
    const boxes = [
      { label: '총 누적 순공 시간', value: formatHoursMins(stats.totalAllTimeFocus) },
      { label: '완료한 학습 과제', value: `${stats.completedTasksCount} / ${stats.totalTasksCount}개` },
      { label: '전체 목표 달성률', value: `${stats.achievementRate}%` },
    ];
    boxes.forEach((b, i) => {
      const bx = 56 + i * 234;
      const by = 166;
      ctx.fillStyle = '#F7F6F3';
      ctx.strokeStyle = '#E7E5E4';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(bx, by, 218, 86, 12);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#71717A';
      ctx.font = '600 12px sans-serif';
      ctx.fillText(b.label, bx + 16, by + 30);

      ctx.fillStyle = i === 2 ? '#14532D' : '#18181B';
      ctx.font = '800 22px sans-serif';
      ctx.fillText(b.value, bx + 16, by + 64);
    });

    // 12주 학습 잔디 미니맵 렌더링
    ctx.fillStyle = '#52525B';
    ctx.font = '700 12px sans-serif';
    ctx.fillText('최근 12주 학습 잔디 (Study Contribution)', 56, 286);

    const cellSize = 14;
    const cellGap = 5;
    stats.heatmapWeeks.forEach((week, wIdx) => {
      week.forEach((day, dIdx) => {
        const cx = 56 + wIdx * (cellSize + cellGap);
        const cy = 298 + dIdx * (cellSize + cellGap);
        ctx.fillStyle = day.isFuture ? '#F4F4F5' : HEATMAP_LEVEL_COLORS[day.level];
        ctx.beginPath();
        ctx.roundRect(cx, cy, cellSize, cellSize, 3);
        ctx.fill();
      });
    });

    // 우측 하단 워터마크
    ctx.fillStyle = '#14532D';
    ctx.font = '700 14px sans-serif';
    ctx.fillText('FlowPlan', 666, 366);
    ctx.fillStyle = '#71717A';
    ctx.font = '500 12px sans-serif';
    ctx.fillText('Steady Daily Study', 626, 386);

    const link = document.createElement('a');
    link.download = `flowplan-study-card-${todayStr}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  };

  useEffect(() => {
    const peak =
      stats.chartData.find(c => c.isPeak) ||
      stats.chartData[stats.chartData.length - 1] ||
      null;
    setSelectedBar(peak);
  }, [period, stats.chartData]);

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.headerRow}>
        <View style={styles.headerLeft}>
          <Text style={styles.title}>학습 통계</Text>
          <Text style={styles.desc}>
            {nickname ? `${nickname}님의 ` : ''}실제 학습 기록으로 집계한 리포트입니다.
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

      <View style={styles.summaryGrid}>
        <View style={styles.summaryCard}>
          <View style={styles.iconBox}>
            <Clock size={17} color={THEME.accent} strokeWidth={2} />
          </View>
          <Text style={styles.cardLabel}>누적 집중 시간</Text>
          <Text style={styles.cardValue}>{stats.totalFocusedFormatted}</Text>
          <Text style={styles.cardSub}>
            {period === 'WEEKLY' ? '최근 7일' : '최근 4주'} · {stats.totalFocusedMinutes}분
          </Text>
        </View>

        <View style={styles.summaryCard}>
          <View style={styles.iconBox}>
            <CheckCircle2 size={17} color={THEME.ink} strokeWidth={2} />
          </View>
          <Text style={styles.cardLabel}>완료한 과제</Text>
          <Text style={styles.cardValue}>
            {stats.completedTasksCount}
            <Text style={styles.cardValueUnit}> / {stats.totalTasksCount}개</Text>
          </Text>
          <Text style={styles.cardSub}>등록된 전체 과제 기준</Text>
        </View>
      </View>

      <View style={styles.card}>
        <View style={styles.achievementHeader}>
          <View style={styles.iconBox}>
            <Target size={17} color={THEME.accent} strokeWidth={2} />
          </View>
          <View>
            <Text style={styles.cardLabel}>종합 달성률</Text>
            <Text style={styles.cardValueLarge}>{stats.achievementRate}%</Text>
          </View>
        </View>
        <View style={styles.progressBarBg}>
          <View style={[styles.progressBarFill, { width: `${stats.achievementRate}%` }]} />
        </View>
        <Text style={styles.cardSub}>
          전체 {stats.totalTasksCount}개 중 {stats.completedTasksCount}개 완료
        </Text>
      </View>

      <View style={styles.card}>
        <View style={styles.chartHeader}>
          <Text style={styles.chartTitle}>
            {period === 'WEEKLY' ? '최근 7일 집중 시간' : '최근 4주 집중 시간'}
          </Text>
          <Text style={styles.unitText}>단위: 분</Text>
        </View>

        {selectedBar && (
          <View style={styles.tooltipRow}>
            <Text style={styles.tooltipDate}>
              {selectedBar.date} ({selectedBar.day})
            </Text>
            <Text style={styles.tooltipVal}>
              {selectedBar.minutes}분{selectedBar.isPeak ? ' · 최고 기록' : ''}
            </Text>
          </View>
        )}

        <View style={styles.barChartWrapper}>
          {stats.chartData.map(item => {
            const barHeight =
              item.minutes > 0
                ? Math.max(10, Math.round((item.minutes / stats.maxChartMinutes) * 110))
                : 4;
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
                <Text style={[styles.dayLabel, isSelected && styles.dayLabelSelected]}>
                  {item.day}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      <View style={styles.card}>
        <View style={styles.chartHeader}>
          <Text style={styles.chartTitle}>목표별 진행 현황</Text>
          <Text style={styles.unitText}>{stats.goalStats.length}개 목표</Text>
        </View>

        {stats.goalStats.length === 0 ? (
          <Text style={styles.emptyText}>아직 등록된 목표가 없습니다.</Text>
        ) : (
          stats.goalStats.map(goal => (
            <View key={goal.id} style={styles.goalItem}>
              <View style={styles.goalItemTop}>
                <View style={styles.goalNameRow}>
                  <View style={[styles.goalDot, { backgroundColor: goal.color }]} />
                  <Text style={styles.goalName} numberOfLines={1}>
                    {goal.name}
                  </Text>
                </View>
                <Text style={styles.goalPercent}>{goal.progressPercent}%</Text>
              </View>
              <View style={styles.goalTrack}>
                <View
                  style={[
                    styles.goalFill,
                    { width: `${goal.progressPercent}%`, backgroundColor: goal.color },
                  ]}
                />
              </View>
              <Text style={styles.goalMeta}>
                완료 {goal.completedTasks}개 · 잔여 {goal.remainingTasks}개 (총 {goal.totalTasks}개)
              </Text>
            </View>
          ))
        )}
      </View>

      {/* 과목(목표)별 순공 시간 비중 & 편식 공부 경고 */}
      <View style={styles.card}>
        <View style={styles.chartHeader}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
            <PieChart size={16} color={THEME.accent} strokeWidth={2} />
            <Text style={styles.chartTitle}>과목별 순공 시간 비중</Text>
          </View>
          <Text style={styles.unitText}>총 {formatHoursMins(stats.totalAllTimeFocus)}</Text>
        </View>

        {stats.imbalanceWarning && (
          <View style={styles.imbalanceBanner}>
            <AlertTriangle size={15} color={THEME.warnAccent} strokeWidth={2} />
            <Text style={styles.imbalanceText}>{stats.imbalanceWarning}</Text>
          </View>
        )}

        {stats.totalAllTimeFocus === 0 ? (
          <Text style={styles.emptyText}>
            뽀모도로 타이머로 과목별 집중 기록을 남기면 투입 시간 비중이 표시됩니다.
          </Text>
        ) : (
          <View style={{ gap: 12 }}>
            <View style={styles.stackedBar}>
              {stats.subjectFocusShares
                .filter(s => s.minutes > 0)
                .map(s => (
                  <View
                    key={s.id}
                    style={{
                      flex: s.minutes,
                      height: '100%',
                      backgroundColor: s.color,
                    }}
                  />
                ))}
            </View>

            <View style={{ gap: 8 }}>
              {stats.subjectFocusShares.map(s => (
                <View key={s.id} style={styles.shareRow}>
                  <View style={styles.goalNameRow}>
                    <View style={[styles.goalDot, { backgroundColor: s.color }]} />
                    <Text style={styles.shareName} numberOfLines={1}>
                      {s.name}
                    </Text>
                  </View>
                  <Text style={styles.shareValue}>
                    {s.minutes}분 ({s.sharePercent}%)
                  </Text>
                </View>
              ))}
            </View>
          </View>
        )}
      </View>

      {/* 12주 학습 잔디 히트맵 & 공부 인증 카드 PNG 다운로드 */}
      <View style={styles.card}>
        <View style={styles.chartHeader}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
            <Grid size={16} color={THEME.accent} strokeWidth={2} />
            <Text style={styles.chartTitle}>12주 학습 잔디</Text>
          </View>
          <TouchableOpacity
            style={styles.downloadCardBtn}
            onPress={handleDownloadStudyCard}
            activeOpacity={0.8}
          >
            <Download size={13} color={THEME.accentText} strokeWidth={2.2} />
            <Text style={styles.downloadCardBtnText}>공부 인증 카드 (PNG)</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.heatmapScrollWrap}>
          <View style={styles.heatmapDayLabels}>
            {DAY_NAMES.map((d, idx) => (
              <Text key={d} style={styles.heatmapDayLabel}>
                {idx % 2 === 1 ? d : ''}
              </Text>
            ))}
          </View>
          <View style={styles.heatmapGrid}>
            {stats.heatmapWeeks.map((week, wIdx) => (
              <View key={`wk-${wIdx}`} style={styles.heatmapCol}>
                {week.map(cell => (
                  <TouchableOpacity
                    key={cell.date}
                    disabled={cell.isFuture}
                    onPress={() => setSelectedHeatCell({ date: cell.date, minutes: cell.minutes })}
                    activeOpacity={0.75}
                    style={[
                      styles.heatmapCell,
                      {
                        backgroundColor: cell.isFuture
                          ? '#F4F4F5'
                          : HEATMAP_LEVEL_COLORS[cell.level],
                      },
                      selectedHeatCell?.date === cell.date && styles.heatmapCellSelected,
                    ]}
                  />
                ))}
              </View>
            ))}
          </View>
        </View>

        <View style={styles.heatmapFooter}>
          <Text style={styles.heatmapCaption}>
            {selectedHeatCell
              ? `${selectedHeatCell.date} · ${selectedHeatCell.minutes}분 학습`
              : `최근 12주 동안 ${stats.activeStudyDays84}일 학습 기록`}
          </Text>
          <View style={styles.heatmapLegend}>
            <Text style={styles.heatmapLegendText}>적음</Text>
            {HEATMAP_LEVEL_COLORS.map((color, idx) => (
              <View key={idx} style={[styles.heatmapLegendDot, { backgroundColor: color }]} />
            ))}
            <Text style={styles.heatmapLegendText}>많음</Text>
          </View>
        </View>
      </View>

      <View style={styles.summaryNoteCard}>
        <View style={styles.noteHeader}>
          <TrendingUp size={16} color={THEME.accent} strokeWidth={2} />
          <Text style={styles.noteTitle}>요약 리포트</Text>
        </View>
        <Text style={styles.noteBody}>{stats.summaryNote}</Text>
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: THEME.bg },
  content: { paddingHorizontal: 20, paddingTop: 20, paddingBottom: 110 },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 20,
  },
  headerLeft: { flex: 1, paddingRight: 10 },
  title: { fontSize: 22, fontWeight: '700', color: THEME.ink, letterSpacing: -0.4, marginBottom: 4 },
  desc: { fontSize: 13.5, color: THEME.inkSecondary },
  toggleContainer: {
    flexDirection: 'row',
    backgroundColor: THEME.surfaceMuted,
    borderWidth: 1,
    borderColor: THEME.border,
    borderRadius: 10,
    padding: 3,
  },
  toggleBtn: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 7 },
  toggleBtnActive: { backgroundColor: THEME.surface },
  toggleText: { fontSize: 12, fontWeight: '600', color: THEME.inkMuted },
  toggleTextActive: { color: THEME.ink, fontWeight: '700' },
  summaryGrid: { flexDirection: 'row', gap: 12, marginBottom: 14 },
  summaryCard: {
    flex: 1,
    backgroundColor: THEME.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: THEME.border,
    padding: 18,
  },
  iconBox: {
    width: 34,
    height: 34,
    borderRadius: 9,
    backgroundColor: THEME.bg,
    borderWidth: 1,
    borderColor: THEME.border,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  cardLabel: { fontSize: 12, color: THEME.inkMuted, fontWeight: '600', marginBottom: 4 },
  cardValue: { fontSize: 19, fontWeight: '700', color: THEME.ink, marginBottom: 4 },
  cardValueUnit: { fontSize: 13, fontWeight: '500', color: THEME.inkMuted },
  cardValueLarge: { fontSize: 24, fontWeight: '800', color: THEME.ink },
  cardSub: { fontSize: 11.5, color: THEME.inkMuted },
  card: {
    backgroundColor: THEME.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: THEME.border,
    padding: 20,
    marginBottom: 14,
  },
  achievementHeader: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 14 },
  progressBarBg: {
    height: 8,
    backgroundColor: THEME.surfaceMuted,
    borderRadius: 4,
    overflow: 'hidden',
    marginBottom: 10,
  },
  progressBarFill: { height: '100%', backgroundColor: THEME.accent, borderRadius: 4 },
  chartHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  chartTitle: { fontSize: 15.5, fontWeight: '700', color: THEME.ink },
  unitText: { fontSize: 11.5, color: THEME.inkMuted },
  tooltipRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: THEME.bg,
    borderWidth: 1,
    borderColor: THEME.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    marginBottom: 14,
  },
  tooltipDate: { fontSize: 12, fontWeight: '600', color: THEME.inkSecondary },
  tooltipVal: { fontSize: 12.5, fontWeight: '700', color: THEME.accentText },
  barChartWrapper: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'flex-end',
    height: 140,
    paddingTop: 10,
  },
  barColumn: { alignItems: 'center', flex: 1 },
  barTrack: { height: 110, width: 22, justifyContent: 'flex-end', alignItems: 'center' },
  barFill: { width: '100%', borderRadius: 5 },
  barFillEmpty: { backgroundColor: THEME.border },
  barFillNormal: { backgroundColor: '#A7F3D0' },
  barFillPeak: { backgroundColor: THEME.accent },
  barFillSelected: { borderWidth: 1.5, borderColor: THEME.ink },
  dayLabel: { fontSize: 12, fontWeight: '500', color: THEME.inkMuted, marginTop: 8 },
  dayLabelSelected: { color: THEME.ink, fontWeight: '700' },
  emptyText: { fontSize: 13, color: THEME.inkMuted, textAlign: 'center', paddingVertical: 14 },
  goalItem: {
    backgroundColor: THEME.bg,
    borderWidth: 1,
    borderColor: THEME.border,
    borderRadius: 12,
    padding: 14,
    marginBottom: 10,
  },
  goalItemTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  goalNameRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1, marginRight: 8 },
  goalDot: { width: 8, height: 8, borderRadius: 4 },
  goalName: { fontSize: 13.5, fontWeight: '700', color: THEME.ink, flex: 1 },
  goalPercent: { fontSize: 13, fontWeight: '700', color: THEME.accentText },
  goalTrack: {
    height: 6,
    backgroundColor: THEME.border,
    borderRadius: 3,
    overflow: 'hidden',
    marginBottom: 8,
  },
  goalFill: { height: '100%', borderRadius: 3 },
  goalMeta: { fontSize: 11.5, color: THEME.inkMuted },
  imbalanceBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: THEME.warnBg,
    borderWidth: 1,
    borderColor: THEME.warnBorder,
    borderRadius: 10,
    padding: 12,
    marginBottom: 14,
  },
  imbalanceText: { flex: 1, fontSize: 12.5, color: THEME.warnText, lineHeight: 18 },
  stackedBar: {
    flexDirection: 'row',
    height: 12,
    borderRadius: 6,
    overflow: 'hidden',
    backgroundColor: THEME.surfaceMuted,
  },
  shareRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  shareName: { fontSize: 13, fontWeight: '600', color: THEME.ink, flex: 1 },
  shareValue: { fontSize: 12.5, fontWeight: '700', color: THEME.inkSecondary },
  downloadCardBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: THEME.accentSoft,
    borderWidth: 1,
    borderColor: THEME.accentBorder,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  downloadCardBtnText: { fontSize: 11.5, fontWeight: '700', color: THEME.accentText },
  heatmapScrollWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  heatmapDayLabels: { justifyContent: 'space-between', height: 112, paddingVertical: 2 },
  heatmapDayLabel: { fontSize: 10, color: THEME.inkMuted, height: 14, lineHeight: 14 },
  heatmapGrid: { flex: 1, flexDirection: 'row', justifyContent: 'space-between', gap: 4 },
  heatmapCol: { flex: 1, gap: 4 },
  heatmapCell: {
    width: '100%',
    aspectRatio: 1,
    maxWidth: 16,
    maxHeight: 16,
    borderRadius: 3,
  },
  heatmapCellSelected: { borderWidth: 1.5, borderColor: THEME.ink },
  heatmapFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  heatmapCaption: { fontSize: 11.5, color: THEME.inkSecondary, fontWeight: '600' },
  heatmapLegend: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  heatmapLegendText: { fontSize: 10.5, color: THEME.inkMuted },
  heatmapLegendDot: { width: 10, height: 10, borderRadius: 2.5 },
  summaryNoteCard: {
    backgroundColor: THEME.accentSoft,
    borderWidth: 1,
    borderColor: THEME.accentBorder,
    borderRadius: 16,
    padding: 18,
  },
  noteHeader: { flexDirection: 'row', alignItems: 'center', gap: 7, marginBottom: 6 },
  noteTitle: { fontSize: 14, fontWeight: '700', color: THEME.accentText },
  noteBody: { fontSize: 13, color: THEME.accent, lineHeight: 20 },
});

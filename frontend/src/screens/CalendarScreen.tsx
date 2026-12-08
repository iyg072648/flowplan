import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
} from 'react-native';
import {
  ChevronLeft,
  ChevronRight,
  Plus,
  Check,
  Clock,
  Trash2,
  FileText,
} from 'lucide-react';
import { TaskItem, getTodayDateStr } from '../store/flowPlanStore';
import { THEME } from '../theme/tokens';

interface CalendarScreenProps {
  accessToken: string;
  nickname: string;
  targetExam: string;
  tasks: TaskItem[];
  onToggleTask: (taskId: string) => void;
  onOpenTaskDetail?: (task: TaskItem) => void;
  onAddQuickTask: (title: string, scheduledDate: string, durationMinutes: number) => void;
  onDeleteTask: (taskId: string) => void;
  onRescheduleDelayed: () => number;
  onNavigateToGoalCreate?: () => void;
}

export const CalendarScreen: React.FC<CalendarScreenProps> = ({
  tasks,
  onToggleTask,
  onOpenTaskDetail,
  onAddQuickTask,
  onDeleteTask,
  onRescheduleDelayed,
  onNavigateToGoalCreate,
}) => {
  const todayStr = getTodayDateStr();
  const [currentDate, setCurrentDate] = useState(() => new Date());
  const [selectedDateStr, setSelectedDateStr] = useState(todayStr);
  const [isRescheduling, setIsRescheduling] = useState(false);

  const [quickTitle, setQuickTitle] = useState('');
  const [quickMinutes, setQuickMinutes] = useState('30');

  const delayedCount = useMemo(
    () => tasks.filter(t => !t.isDone && t.scheduledDate < todayStr).length,
    [tasks, todayStr]
  );

  const handleReschedule = () => {
    if (isRescheduling) return;
    setIsRescheduling(true);
    try {
      const moved = onRescheduleDelayed();
      if (moved > 0) {
        alert(`완료하지 못한 학습 ${moved}개를 오늘부터 남은 일정으로 재조정했습니다.`);
      }
    } finally {
      setIsRescheduling(false);
    }
  };

  const handleQuickAdd = () => {
    if (!quickTitle.trim()) return;
    onAddQuickTask(quickTitle.trim(), selectedDateStr, Number(quickMinutes) || 30);
    setQuickTitle('');
  };

  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();
  const firstDayIndex = new Date(year, month, 1).getDay();
  const lastDate = new Date(year, month + 1, 0).getDate();

  const prevMonth = () => setCurrentDate(new Date(year, month - 1, 1));
  const nextMonth = () => setCurrentDate(new Date(year, month + 1, 1));
  const goToday = () => {
    setCurrentDate(new Date());
    setSelectedDateStr(getTodayDateStr());
  };

  const daysArray: Array<number | null> = [];
  for (let i = 0; i < firstDayIndex; i++) daysArray.push(null);
  for (let d = 1; d <= lastDate; d++) daysArray.push(d);

  const selectedDateTasks = tasks.filter(t => t.scheduledDate === selectedDateStr);

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.headerRow}>
        <View style={styles.headerLeft}>
          <Text style={styles.title}>학습 캘린더</Text>
          <Text style={styles.desc}>날짜별 학습 일정을 확인하고 직접 추가할 수 있습니다.</Text>
        </View>
        {onNavigateToGoalCreate && (
          <TouchableOpacity
            style={styles.newGoalBtn}
            onPress={onNavigateToGoalCreate}
            activeOpacity={0.85}
          >
            <Plus size={14} color="#FFFFFF" strokeWidth={2.25} />
            <Text style={styles.newGoalBtnText}>새 목표</Text>
          </TouchableOpacity>
        )}
      </View>

      {delayedCount > 0 && (
        <View style={styles.rescheduleBanner}>
          <View style={styles.clockBadge}>
            <Clock size={17} color={THEME.warnAccent} strokeWidth={2} />
          </View>
          <View style={styles.rescheduleContent}>
            <Text style={styles.rescheduleTitle}>완료하지 못한 학습이 {delayedCount}개 있습니다</Text>
            <Text style={styles.rescheduleDesc}>남은 기간에 맞게 일정을 다시 배치해 보세요.</Text>
          </View>
          <TouchableOpacity
            style={styles.rescheduleAction}
            onPress={handleReschedule}
            activeOpacity={0.8}
            disabled={isRescheduling}
          >
            <Text style={styles.rescheduleActionText}>
              {isRescheduling ? '재조정 중...' : '재조정'}
            </Text>
          </TouchableOpacity>
        </View>
      )}

      <View style={styles.calendarCard}>
        <View style={styles.monthControlRow}>
          <Text style={styles.monthTitle}>
            {year}년 {month + 1}월
          </Text>
          <View style={styles.monthActions}>
            <TouchableOpacity style={styles.todayBtn} onPress={goToday} activeOpacity={0.75}>
              <Text style={styles.todayBtnText}>오늘</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.navBtn} onPress={prevMonth} activeOpacity={0.75}>
              <ChevronLeft size={16} color={THEME.ink} strokeWidth={2} />
            </TouchableOpacity>
            <TouchableOpacity style={styles.navBtn} onPress={nextMonth} activeOpacity={0.75}>
              <ChevronRight size={16} color={THEME.ink} strokeWidth={2} />
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.weekHeader}>
          {['일', '월', '화', '수', '목', '금', '토'].map((w, idx) => (
            <Text key={w} style={[styles.weekDayText, idx === 0 && styles.sundayText]}>
              {w}
            </Text>
          ))}
        </View>

        <View style={styles.datesGrid}>
          {daysArray.map((d, index) => {
            if (d === null) {
              return <View key={`empty-${index}`} style={styles.dateCell} />;
            }

            const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(
              2,
              '0'
            )}`;
            const isSelected = dateStr === selectedDateStr;
            const isToday = dateStr === todayStr;
            const dateTasks = tasks.filter(t => t.scheduledDate === dateStr);

            return (
              <TouchableOpacity
                key={`day-${d}`}
                style={[styles.dateCell, isSelected && styles.dateCellSelected]}
                onPress={() => setSelectedDateStr(dateStr)}
                activeOpacity={0.7}
              >
                <View
                  style={[
                    styles.dateNumberWrapper,
                    isToday && !isSelected && styles.dateNumberToday,
                    isSelected && styles.dateNumberSelected,
                  ]}
                >
                  <Text
                    style={[
                      styles.dateText,
                      isToday && !isSelected && styles.dateTextToday,
                      isSelected && styles.dateTextSelected,
                    ]}
                  >
                    {d}
                  </Text>
                </View>

                <View style={styles.dotsRow}>
                  {dateTasks.slice(0, 3).map(t => (
                    <View
                      key={t.id}
                      style={[styles.taskDot, { backgroundColor: t.goalColor || THEME.accent }]}
                    />
                  ))}
                </View>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      <View style={styles.dayTasksSection}>
        <Text style={styles.dayTasksTitle}>
          {selectedDateStr} 일정 ({selectedDateTasks.length})
        </Text>

        <View style={styles.quickAddRow}>
          <TextInput
            style={styles.quickTitleInput}
            value={quickTitle}
            onChangeText={setQuickTitle}
            placeholder={`${selectedDateStr} 할 일 빠르게 추가`}
            placeholderTextColor={THEME.inkSubtle}
          />
          <TextInput
            style={styles.quickMinInput}
            value={quickMinutes}
            onChangeText={setQuickMinutes}
            keyboardType="number-pad"
            placeholder="분"
          />
          <TouchableOpacity style={styles.quickAddBtn} onPress={handleQuickAdd} activeOpacity={0.85}>
            <Text style={styles.quickAddBtnText}>추가</Text>
          </TouchableOpacity>
        </View>

        {selectedDateTasks.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyText}>이 날짜에 배정된 학습 일정이 없습니다.</Text>
          </View>
        ) : (
          <View style={styles.taskCardList}>
            {selectedDateTasks.map((task, idx) => (
              <View key={task.id}>
                <TouchableOpacity
                  style={styles.taskItem}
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
                    <View style={styles.taskMetaRow}>
                      <View
                        style={[styles.goalColorDot, { backgroundColor: task.goalColor || THEME.accent }]}
                      />
                      <Text style={styles.goalNameText}>{task.goalName}</Text>
                      <Text style={styles.metaSeparator}>·</Text>
                      <Text style={styles.durationText}>{task.durationMinutes}분</Text>
                      {(task.memo || task.referenceUrl) && (
                        <>
                          <Text style={styles.metaSeparator}>·</Text>
                          <Text style={styles.memoBadgeText}>메모</Text>
                        </>
                      )}
                    </View>
                  </View>

                  {onOpenTaskDetail && (
                    <TouchableOpacity
                      onPress={() => onOpenTaskDetail(task)}
                      style={[
                        styles.detailBtn,
                        (task.memo || task.referenceUrl) && styles.detailBtnActive,
                      ]}
                      activeOpacity={0.7}
                    >
                      <FileText
                        size={14}
                        color={task.memo || task.referenceUrl ? THEME.accent : THEME.inkSubtle}
                        strokeWidth={2}
                      />
                    </TouchableOpacity>
                  )}

                  <TouchableOpacity
                    onPress={() => onDeleteTask(task.id)}
                    style={styles.deleteBtn}
                    activeOpacity={0.7}
                  >
                    <Trash2 size={15} color={THEME.inkSubtle} strokeWidth={1.75} />
                  </TouchableOpacity>
                </TouchableOpacity>
                {idx < selectedDateTasks.length - 1 && <View style={styles.taskDivider} />}
              </View>
            ))}
          </View>
        )}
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
    marginBottom: 18,
  },
  headerLeft: { flex: 1, paddingRight: 10 },
  title: { fontSize: 22, fontWeight: '700', color: THEME.ink, letterSpacing: -0.4, marginBottom: 4 },
  desc: { fontSize: 13.5, color: THEME.inkSecondary },
  newGoalBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: THEME.primary,
    paddingHorizontal: 13,
    paddingVertical: 9,
    borderRadius: 10,
  },
  newGoalBtnText: { fontSize: 12.5, fontWeight: '600', color: '#FFFFFF' },
  rescheduleBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: THEME.warnBg,
    borderWidth: 1,
    borderColor: THEME.warnBorder,
    borderRadius: 14,
    padding: 14,
    marginBottom: 16,
    gap: 12,
  },
  clockBadge: {
    width: 34,
    height: 34,
    borderRadius: 9,
    backgroundColor: '#FFEDD5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  rescheduleContent: { flex: 1 },
  rescheduleTitle: { fontSize: 13.5, fontWeight: '700', color: THEME.warnText, marginBottom: 2 },
  rescheduleDesc: { fontSize: 12, color: THEME.warnAccent },
  rescheduleAction: {
    backgroundColor: THEME.surface,
    borderWidth: 1,
    borderColor: THEME.warnBorder,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
  },
  rescheduleActionText: { fontSize: 12, fontWeight: '700', color: THEME.warnText },
  calendarCard: {
    backgroundColor: THEME.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: THEME.border,
    padding: 18,
    marginBottom: 20,
  },
  monthControlRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  monthTitle: { fontSize: 17, fontWeight: '700', color: THEME.ink },
  monthActions: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  todayBtn: {
    backgroundColor: THEME.bg,
    borderWidth: 1,
    borderColor: THEME.border,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  todayBtnText: { fontSize: 12, fontWeight: '600', color: THEME.ink },
  navBtn: {
    width: 30,
    height: 30,
    borderRadius: 8,
    backgroundColor: THEME.bg,
    borderWidth: 1,
    borderColor: THEME.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  weekHeader: { flexDirection: 'row', marginBottom: 10 },
  weekDayText: {
    width: '14.28%',
    textAlign: 'center',
    fontSize: 12,
    fontWeight: '600',
    color: THEME.inkMuted,
  },
  sundayText: { color: THEME.dangerText },
  datesGrid: { flexDirection: 'row', flexWrap: 'wrap' },
  dateCell: {
    width: '14.28%',
    alignItems: 'center',
    paddingVertical: 6,
    borderRadius: 10,
  },
  dateCellSelected: { backgroundColor: THEME.bg },
  dateNumberWrapper: {
    width: 30,
    height: 30,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dateNumberToday: {
    borderWidth: 1.5,
    borderColor: THEME.accent,
  },
  dateNumberSelected: { backgroundColor: THEME.primary },
  dateText: { fontSize: 13, fontWeight: '500', color: THEME.ink },
  dateTextToday: { color: THEME.accentText, fontWeight: '700' },
  dateTextSelected: { color: '#FFFFFF', fontWeight: '700' },
  dotsRow: { flexDirection: 'row', gap: 3, marginTop: 4, height: 6 },
  taskDot: { width: 5, height: 5, borderRadius: 2.5 },
  dayTasksSection: { gap: 12 },
  dayTasksTitle: { fontSize: 16, fontWeight: '700', color: THEME.ink },
  quickAddRow: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  quickTitleInput: {
    flex: 1,
    height: 42,
    backgroundColor: THEME.surface,
    borderWidth: 1,
    borderColor: THEME.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    fontSize: 13.5,
    color: THEME.ink,
  },
  quickMinInput: {
    width: 56,
    height: 42,
    backgroundColor: THEME.surface,
    borderWidth: 1,
    borderColor: THEME.border,
    borderRadius: 10,
    paddingHorizontal: 8,
    fontSize: 13,
    color: THEME.ink,
    textAlign: 'center',
  },
  quickAddBtn: {
    height: 42,
    backgroundColor: THEME.primary,
    paddingHorizontal: 16,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  quickAddBtnText: { fontSize: 13, fontWeight: '600', color: '#FFFFFF' },
  emptyCard: {
    backgroundColor: THEME.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: THEME.border,
    paddingVertical: 28,
    alignItems: 'center',
  },
  emptyText: { fontSize: 13, color: THEME.inkMuted },
  taskCardList: {
    backgroundColor: THEME.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: THEME.border,
    paddingHorizontal: 16,
    paddingVertical: 4,
  },
  taskItem: { flexDirection: 'row', alignItems: 'center', paddingVertical: 14, gap: 12 },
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
  taskTitle: { fontSize: 14, fontWeight: '600', color: THEME.ink, marginBottom: 4 },
  taskTitleDone: { textDecorationLine: 'line-through', color: THEME.inkSubtle },
  taskMetaRow: { flexDirection: 'row', alignItems: 'center' },
  goalColorDot: { width: 7, height: 7, borderRadius: 3.5, marginRight: 6 },
  goalNameText: { fontSize: 12, color: THEME.inkSecondary },
  metaSeparator: { fontSize: 12, color: THEME.inkSubtle, marginHorizontal: 6 },
  durationText: { fontSize: 12, color: THEME.inkMuted },
  memoBadgeText: { fontSize: 11, fontWeight: '700', color: THEME.accentText },
  detailBtn: {
    width: 30,
    height: 30,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: THEME.bg,
    borderWidth: 1,
    borderColor: THEME.border,
  },
  detailBtnActive: {
    backgroundColor: THEME.accentSoft,
    borderColor: THEME.accentBorder,
  },
  deleteBtn: { padding: 6 },
  taskDivider: { height: 1, backgroundColor: THEME.border },
});

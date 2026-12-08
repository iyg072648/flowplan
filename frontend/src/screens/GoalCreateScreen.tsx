import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
} from 'react-native';
import { ChevronLeft, ArrowRight, Check } from 'lucide-react';
import {
  getTodayDateStr,
  addDaysToDateStr,
  generateScheduleDates,
  getApiBaseUrl,
} from '../store/flowPlanStore';
import { THEME } from '../theme/tokens';

interface GoalCreateScreenProps {
  accessToken: string;
  onGoalCreated: (payload: {
    name: string;
    endDate: string;
    dailyMinutes: number;
    studyDays: number[];
    weekendDoubleWeight: boolean;
    tasks: Array<{
      title: string;
      scheduledDate: string;
      durationMinutes: number;
      description?: string;
    }>;
  }) => void;
  onCancel: () => void;
}

const WEEK_DAYS = [
  { dow: 1, label: '월' },
  { dow: 2, label: '화' },
  { dow: 3, label: '수' },
  { dow: 4, label: '목' },
  { dow: 5, label: '금' },
  { dow: 6, label: '토' },
  { dow: 0, label: '일' },
];

export const GoalCreateScreen: React.FC<GoalCreateScreenProps> = ({
  accessToken,
  onGoalCreated,
  onCancel,
}) => {
  const todayStr = getTodayDateStr();
  const [step, setStep] = useState<1 | 2 | 3>(1);

  const [goalName, setGoalName] = useState('');
  const [endDate, setEndDate] = useState(() => addDaysToDateStr(todayStr, 14));
  const [dailyMinutes, setDailyMinutes] = useState('60');
  const [studyDays, setStudyDays] = useState<number[]>([0, 1, 2, 3, 4, 5, 6]);
  const [weekendDoubleWeight, setWeekendDoubleWeight] = useState<boolean>(false);
  const [formError, setFormError] = useState('');

  const [materialsText, setMaterialsText] = useState('');
  const [isAiLoading, setIsAiLoading] = useState(false);
  const [generatedTasks, setGeneratedTasks] = useState<
    Array<{
      title: string;
      scheduled_date: string;
      duration_minutes: number;
      description: string;
    }>
  >([]);

  const toggleStudyDay = (dow: number) => {
    setStudyDays(prev => {
      if (prev.includes(dow)) {
        if (prev.length <= 1) return prev; // 최소 1개 요일은 유지
        return prev.filter(d => d !== dow);
      }
      return [...prev, dow].sort();
    });
  };

  const handleGoStep2 = () => {
    if (!goalName.trim()) {
      setFormError('목표 이름을 입력해 주세요.');
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(endDate.trim())) {
      setFormError('목표 완료일은 YYYY-MM-DD 형식으로 입력해 주세요.');
      return;
    }
    setFormError('');
    setStep(2);
  };

  const handleGenerateSchedule = async () => {
    const materials = materialsText
      .split('\n')
      .map(s => s.trim())
      .filter(Boolean);

    if (materials.length === 0) {
      setFormError('학습할 단원이나 할 일을 한 줄 이상 입력해 주세요.');
      return;
    }

    setFormError('');
    setIsAiLoading(true);
    setStep(3);

    const mins = Math.max(10, Number(dailyMinutes) || 60);
    const apiBase = getApiBaseUrl();

    try {
      if (apiBase && !weekendDoubleWeight) {
        const response = await fetch(`${apiBase}/api/ai/split-tasks`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${accessToken}`,
          },
          body: JSON.stringify({
            goal_name: goalName.trim(),
            start_date: todayStr,
            end_date: endDate.trim(),
            study_days: studyDays,
            daily_minutes: mins,
            materials,
          }),
        });

        if (response.ok) {
          const data = await response.json();
          if (Array.isArray(data.data?.tasks) && data.data.tasks.length > 0) {
            setGeneratedTasks(data.data.tasks);
            return;
          }
        }
      }

      const dates = generateScheduleDates(todayStr, endDate.trim(), materials.length, {
        studyDays,
        weekendDoubleWeight,
      });
      setGeneratedTasks(
        materials.map((m, i) => ({
          title: m,
          scheduled_date: dates[i],
          duration_minutes: mins,
          description: `${goalName.trim()} · 핵심 학습`,
        }))
      );
    } catch {
      const dates = generateScheduleDates(todayStr, endDate.trim(), materials.length, {
        studyDays,
        weekendDoubleWeight,
      });
      setGeneratedTasks(
        materials.map((m, i) => ({
          title: m,
          scheduled_date: dates[i],
          duration_minutes: mins,
          description: `${goalName.trim()} · 핵심 학습`,
        }))
      );
    } finally {
      setIsAiLoading(false);
    }
  };

  const handleFinalSubmit = async () => {
    const mins = Math.max(10, Number(dailyMinutes) || 60);
    const apiBase = getApiBaseUrl();

    if (apiBase) {
      try {
        await fetch(`${apiBase}/api/goals`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${accessToken}`,
          },
          body: JSON.stringify({
            name: goalName.trim(),
            end_date: endDate.trim(),
            tasks: generatedTasks,
          }),
        });
      } catch {
        // 로컬 저장 유지
      }
    }

    onGoalCreated({
      name: goalName.trim(),
      endDate: endDate.trim(),
      dailyMinutes: mins,
      studyDays,
      weekendDoubleWeight,
      tasks: generatedTasks.map(t => ({
        title: t.title,
        scheduledDate: t.scheduled_date,
        durationMinutes: t.duration_minutes,
        description: t.description,
      })),
    });
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <TouchableOpacity style={styles.backLink} onPress={onCancel} activeOpacity={0.7}>
        <ChevronLeft size={16} color={THEME.inkSecondary} strokeWidth={2} />
        <Text style={styles.backLinkText}>돌아가기</Text>
      </TouchableOpacity>

      <View style={styles.headerBlock}>
        <Text style={styles.title}>새 목표 만들기</Text>
        <Text style={styles.desc}>
          공부할 요일과 주말 비중까지 내 생활 패턴에 맞게 설정해 보세요.
        </Text>
      </View>

      <View style={styles.stepper}>
        {[
          { num: 1, label: '목표 설정' },
          { num: 2, label: '분량 입력' },
          { num: 3, label: '일정 확인' },
        ].map((item, idx) => (
          <React.Fragment key={item.num}>
            <View style={styles.stepItem}>
              <View style={[styles.stepDot, step >= item.num && styles.stepDotActive]}>
                <Text style={[styles.stepDotText, step >= item.num && styles.stepDotTextActive]}>
                  {item.num}
                </Text>
              </View>
              <Text style={[styles.stepLabel, step === item.num && styles.stepLabelActive]}>
                {item.label}
              </Text>
            </View>
            {idx < 2 && <View style={styles.stepLine} />}
          </React.Fragment>
        ))}
      </View>

      {step === 1 && (
        <View style={styles.card}>
          <View style={styles.fieldGroup}>
            <Text style={styles.label}>목표 이름 *</Text>
            <TextInput
              style={styles.input}
              value={goalName}
              onChangeText={setGoalName}
              placeholder="예: 정보처리기사 실기 완독"
              placeholderTextColor={THEME.inkSubtle}
            />
          </View>

          <View style={styles.fieldGroup}>
            <View style={styles.labelRow}>
              <Text style={styles.label}>목표 완료일 (YYYY-MM-DD) *</Text>
              <View style={styles.quickDateRow}>
                {[7, 14, 30].map(d => (
                  <TouchableOpacity
                    key={d}
                    style={styles.quickDateChip}
                    onPress={() => setEndDate(addDaysToDateStr(todayStr, d))}
                    activeOpacity={0.75}
                  >
                    <Text style={styles.quickDateChipText}>+{d}일</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
            <TextInput
              style={styles.input}
              value={endDate}
              onChangeText={setEndDate}
              placeholder="YYYY-MM-DD"
              placeholderTextColor={THEME.inkSubtle}
            />
          </View>

          {/* 공부할 요일 선택 (휴무일 제외 기능) */}
          <View style={styles.fieldGroup}>
            <View style={styles.labelRow}>
              <Text style={styles.label}>공부할 요일 (클릭하여 휴무일 제외)</Text>
              <TouchableOpacity
                onPress={() => setStudyDays([1, 2, 3, 4, 5, 6])}
                activeOpacity={0.7}
              >
                <Text style={styles.presetLink}>일요일 휴무</Text>
              </TouchableOpacity>
            </View>
            <View style={styles.dayChipRow}>
              {WEEK_DAYS.map(d => {
                const active = studyDays.includes(d.dow);
                return (
                  <TouchableOpacity
                    key={d.dow}
                    style={[styles.dayChip, active && styles.dayChipActive]}
                    onPress={() => toggleStudyDay(d.dow)}
                    activeOpacity={0.8}
                  >
                    <Text style={[styles.dayChipText, active && styles.dayChipTextActive]}>
                      {d.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          {/* 주말 2배 가중치 토글 (직장인/학생 맞춤형) */}
          <TouchableOpacity
            style={[
              styles.weightOptionRow,
              weekendDoubleWeight && styles.weightOptionRowActive,
            ]}
            onPress={() => setWeekendDoubleWeight(!weekendDoubleWeight)}
            activeOpacity={0.8}
          >
            <View style={{ flex: 1, paddingRight: 10 }}>
              <Text style={styles.weightTitle}>주말 집중 배정 (토·일 2배 분배)</Text>
              <Text style={styles.weightDesc}>
                평일 부담을 줄이고 주말에 학습 분량을 2배로 배정합니다.
              </Text>
            </View>
            <View style={[styles.switchPill, weekendDoubleWeight && styles.switchPillActive]}>
              <Text style={[styles.switchText, weekendDoubleWeight && styles.switchTextActive]}>
                {weekendDoubleWeight ? 'ON' : 'OFF'}
              </Text>
            </View>
          </TouchableOpacity>

          <View style={styles.fieldGroup}>
            <Text style={styles.label}>과제당 권장 집중 시간 (분)</Text>
            <TextInput
              style={styles.input}
              value={dailyMinutes}
              onChangeText={setDailyMinutes}
              keyboardType="number-pad"
              placeholder="60"
            />
          </View>

          {formError ? <Text style={styles.errorText}>{formError}</Text> : null}

          <View style={styles.footerRow}>
            <View />
            <TouchableOpacity style={styles.primaryBtn} onPress={handleGoStep2} activeOpacity={0.85}>
              <Text style={styles.primaryBtnText}>다음 단계</Text>
              <ArrowRight size={15} color="#FFFFFF" strokeWidth={2} />
            </TouchableOpacity>
          </View>
        </View>
      )}

      {step === 2 && (
        <View style={styles.card}>
          <View style={styles.fieldGroup}>
            <Text style={styles.label}>학습 단원 / 목차 (줄바꿈으로 구분)</Text>
            <TextInput
              style={styles.textArea}
              value={materialsText}
              onChangeText={setMaterialsText}
              multiline
              numberOfLines={7}
              placeholder={'1장 요구사항 확인\n2장 데이터 입출력 구현\n3장 통합 구현'}
              placeholderTextColor={THEME.inkSubtle}
            />
          </View>

          {formError ? <Text style={styles.errorText}>{formError}</Text> : null}

          <View style={styles.footerRow}>
            <TouchableOpacity
              style={styles.secondaryBtn}
              onPress={() => {
                setFormError('');
                setStep(1);
              }}
              activeOpacity={0.8}
            >
              <Text style={styles.secondaryBtnText}>이전</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.primaryBtn}
              onPress={handleGenerateSchedule}
              activeOpacity={0.85}
            >
              <Text style={styles.primaryBtnText}>일정 자동 분배</Text>
              <ArrowRight size={15} color="#FFFFFF" strokeWidth={2} />
            </TouchableOpacity>
          </View>
        </View>
      )}

      {step === 3 && (
        <View style={styles.card}>
          {isAiLoading ? (
            <View style={styles.loadingBox}>
              <ActivityIndicator size="large" color={THEME.accent} />
              <Text style={styles.loadingText}>일정을 분배하고 있습니다...</Text>
            </View>
          ) : (
            <View style={{ gap: 10 }}>
              <Text style={styles.previewTitle}>
                생성된 학습 일정 ({generatedTasks.length}개)
              </Text>
              <Text style={styles.previewSummary}>
                선택 요일 {studyDays.length}일 기준
                {weekendDoubleWeight ? ' · 주말 2배 집중 배정 적용됨' : ''}
              </Text>
              {generatedTasks.map((t, idx) => (
                <View key={idx} style={styles.previewRow}>
                  <View style={styles.dateTag}>
                    <Text style={styles.dateTagText}>{t.scheduled_date}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.previewTaskTitle}>{t.title}</Text>
                    <Text style={styles.previewTaskMeta}>{t.duration_minutes}분</Text>
                  </View>
                </View>
              ))}

              <View style={[styles.footerRow, { marginTop: 14 }]}>
                <TouchableOpacity
                  style={styles.secondaryBtn}
                  onPress={() => setStep(2)}
                  activeOpacity={0.8}
                >
                  <Text style={styles.secondaryBtnText}>수정하기</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.primaryBtn}
                  onPress={handleFinalSubmit}
                  activeOpacity={0.85}
                >
                  <Check size={15} color="#FFFFFF" strokeWidth={2.25} />
                  <Text style={styles.primaryBtnText}>캘린더에 등록</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}
        </View>
      )}
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: THEME.bg },
  content: { paddingHorizontal: 20, paddingTop: 20, paddingBottom: 60 },
  backLink: { flexDirection: 'row', alignItems: 'center', gap: 4, marginBottom: 14 },
  backLinkText: { fontSize: 13, fontWeight: '600', color: THEME.inkSecondary },
  headerBlock: { marginBottom: 20 },
  title: { fontSize: 22, fontWeight: '700', color: THEME.ink, letterSpacing: -0.4, marginBottom: 4 },
  desc: { fontSize: 13.5, color: THEME.inkSecondary },
  stepper: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 20,
    backgroundColor: THEME.surface,
    borderWidth: 1,
    borderColor: THEME.border,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  stepItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  stepDot: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: THEME.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepDotActive: { backgroundColor: THEME.primary },
  stepDotText: { fontSize: 11.5, fontWeight: '700', color: THEME.inkMuted },
  stepDotTextActive: { color: '#FFFFFF' },
  stepLabel: { fontSize: 12.5, fontWeight: '500', color: THEME.inkMuted },
  stepLabelActive: { color: THEME.ink, fontWeight: '700' },
  stepLine: { flex: 1, height: 1, backgroundColor: THEME.border, marginHorizontal: 10 },
  card: {
    backgroundColor: THEME.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: THEME.border,
    padding: 22,
    gap: 16,
  },
  fieldGroup: { gap: 8 },
  labelRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  label: { fontSize: 13, fontWeight: '600', color: THEME.ink },
  presetLink: { fontSize: 12, fontWeight: '700', color: THEME.accentText },
  quickDateRow: { flexDirection: 'row', gap: 6 },
  quickDateChip: {
    backgroundColor: THEME.bg,
    borderWidth: 1,
    borderColor: THEME.border,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  quickDateChipText: { fontSize: 11.5, fontWeight: '600', color: THEME.inkSecondary },
  dayChipRow: { flexDirection: 'row', gap: 6 },
  dayChip: {
    flex: 1,
    height: 38,
    borderRadius: 9,
    backgroundColor: THEME.bg,
    borderWidth: 1,
    borderColor: THEME.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayChipActive: {
    backgroundColor: THEME.primary,
    borderColor: THEME.primary,
  },
  dayChipText: { fontSize: 13, fontWeight: '600', color: THEME.inkMuted },
  dayChipTextActive: { color: '#FFFFFF', fontWeight: '700' },
  weightOptionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: THEME.bg,
    borderWidth: 1,
    borderColor: THEME.border,
    borderRadius: 12,
    padding: 14,
  },
  weightOptionRowActive: {
    backgroundColor: THEME.accentSoft,
    borderColor: THEME.accentBorder,
  },
  weightTitle: { fontSize: 13.5, fontWeight: '700', color: THEME.ink, marginBottom: 2 },
  weightDesc: { fontSize: 12, color: THEME.inkSecondary },
  switchPill: {
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: THEME.surfaceMuted,
    borderWidth: 1,
    borderColor: THEME.border,
  },
  switchPillActive: {
    backgroundColor: THEME.accent,
    borderColor: THEME.accent,
  },
  switchText: { fontSize: 11.5, fontWeight: '700', color: THEME.inkMuted },
  switchTextActive: { color: '#FFFFFF' },
  input: {
    height: 46,
    backgroundColor: THEME.bg,
    borderWidth: 1,
    borderColor: THEME.border,
    borderRadius: 10,
    paddingHorizontal: 14,
    fontSize: 14,
    color: THEME.ink,
  },
  textArea: {
    minHeight: 150,
    backgroundColor: THEME.bg,
    borderWidth: 1,
    borderColor: THEME.border,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 14,
    color: THEME.ink,
    textAlignVertical: 'top',
  },
  errorText: { fontSize: 12.5, fontWeight: '600', color: THEME.dangerText },
  footerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: THEME.primary,
    paddingHorizontal: 18,
    paddingVertical: 11,
    borderRadius: 10,
  },
  primaryBtnText: { fontSize: 13.5, fontWeight: '600', color: '#FFFFFF' },
  secondaryBtn: {
    backgroundColor: THEME.bg,
    borderWidth: 1,
    borderColor: THEME.border,
    paddingHorizontal: 16,
    paddingVertical: 11,
    borderRadius: 10,
  },
  secondaryBtnText: { fontSize: 13.5, fontWeight: '600', color: THEME.ink },
  loadingBox: { paddingVertical: 40, alignItems: 'center', gap: 12 },
  loadingText: { fontSize: 13.5, color: THEME.inkSecondary },
  previewTitle: { fontSize: 15, fontWeight: '700', color: THEME.ink },
  previewSummary: { fontSize: 12, color: THEME.accentText, fontWeight: '600', marginBottom: 4 },
  previewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: THEME.bg,
    borderWidth: 1,
    borderColor: THEME.border,
    borderRadius: 10,
    padding: 12,
  },
  dateTag: {
    backgroundColor: THEME.surface,
    borderWidth: 1,
    borderColor: THEME.border,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 6,
  },
  dateTagText: { fontSize: 11.5, fontWeight: '700', color: THEME.accentText },
  previewTaskTitle: { fontSize: 13.5, fontWeight: '600', color: THEME.ink },
  previewTaskMeta: { fontSize: 11.5, color: THEME.inkMuted, marginTop: 2 },
});

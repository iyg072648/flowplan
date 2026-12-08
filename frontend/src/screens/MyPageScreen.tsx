import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
} from 'react-native';
import { Pencil, Plus, Trash2, LogOut, RotateCcw, SlidersHorizontal, FlaskConical } from 'lucide-react';
import { GoalItem, TaskItem } from '../store/flowPlanStore';
import {
  CLIENT_FEATURE_FLAGS,
  FeatureFlagKey,
  evaluateClientFlags,
  saveFlagOverride,
  assignClientABVariant,
  loadExperimentEvents,
  HERO_CTA_EXPERIMENT_ID,
} from '../utils/featureFlags';
import { THEME } from '../theme/tokens';

interface MyPageScreenProps {
  nickname: string;
  targetExam: string;
  goals: GoalItem[];
  tasks: TaskItem[];
  onUpdateProfile: (newNickname: string, newTargetExam: string) => void;
  onDeleteGoal: (goalId: string) => void;
  onResetAllData: () => void;
  onLogout: () => void;
  onNavigateToGoalCreate: () => void;
}

export const MyPageScreen: React.FC<MyPageScreenProps> = ({
  nickname,
  targetExam,
  goals,
  tasks,
  onUpdateProfile,
  onDeleteGoal,
  onResetAllData,
  onLogout,
  onNavigateToGoalCreate,
}) => {
  const [isEditing, setIsEditing] = useState(false);
  const [editNickname, setEditNickname] = useState(nickname);
  const [editTargetExam, setEditTargetExam] = useState(targetExam);
  const [flags, setFlags] = useState(() => evaluateClientFlags(nickname || 'anonymous'));
  const abAssignment = assignClientABVariant(HERO_CTA_EXPERIMENT_ID, nickname || 'anonymous');
  const experimentEvents = loadExperimentEvents().filter(
    e => e.experimentId === HERO_CTA_EXPERIMENT_ID
  );
  const exposures = experimentEvents.filter(e => e.eventType === 'exposure').length;
  const conversions = experimentEvents.filter(e => e.eventType === 'conversion').length;

  const handleToggleFlag = (key: FeatureFlagKey) => {
    const nextVal = !flags[key];
    saveFlagOverride(key, nextVal);
    setFlags(prev => ({ ...prev, [key]: nextVal }));
  };

  const handleSaveProfile = () => {
    if (!editNickname.trim()) return;
    onUpdateProfile(editNickname.trim(), editTargetExam.trim() || '나의 학습 목표');
    setIsEditing(false);
  };

  const handleResetConfirm = () => {
    if (
      typeof window !== 'undefined' &&
      window.confirm('등록된 모든 목표, 일정, 학습 기록을 초기화할까요?')
    ) {
      onResetAllData();
    }
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <View style={styles.titleSection}>
        <Text style={styles.title}>마이페이지</Text>
        <Text style={styles.desc}>프로필과 등록된 학습 목표를 관리합니다.</Text>
      </View>

      <View style={styles.profileCard}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{nickname.charAt(0) || '나'}</Text>
        </View>
        <View style={styles.profileInfo}>
          <Text style={styles.nickname}>{nickname} 님</Text>
          <Text style={styles.motto}>핵심 목표 · {targetExam}</Text>
        </View>
        <TouchableOpacity
          style={styles.editBtn}
          onPress={() => {
            setEditNickname(nickname);
            setEditTargetExam(targetExam);
            setIsEditing(!isEditing);
          }}
          activeOpacity={0.8}
        >
          <Pencil size={13} color={THEME.ink} strokeWidth={2} />
          <Text style={styles.editBtnText}>{isEditing ? '취소' : '수정'}</Text>
        </TouchableOpacity>
      </View>

      {isEditing && (
        <View style={styles.editFormCard}>
          <Text style={styles.editFormLabel}>닉네임</Text>
          <TextInput
            style={styles.editInput}
            value={editNickname}
            onChangeText={setEditNickname}
            placeholder="닉네임 입력"
          />
          <Text style={styles.editFormLabel}>핵심 학습 목표</Text>
          <TextInput
            style={styles.editInput}
            value={editTargetExam}
            onChangeText={setEditTargetExam}
            placeholder="예: 정보처리기사 합격"
          />
          <TouchableOpacity
            style={styles.saveProfileBtn}
            onPress={handleSaveProfile}
            activeOpacity={0.85}
          >
            <Text style={styles.saveProfileBtnText}>변경사항 저장</Text>
          </TouchableOpacity>
        </View>
      )}

      <View style={styles.card}>
        <View style={styles.goalsHeader}>
          <Text style={styles.sectionTitle}>등록된 목표 ({goals.length})</Text>
        </View>

        {goals.length === 0 ? (
          <View style={styles.emptyBox}>
            <Text style={styles.emptyText}>아직 등록된 목표가 없습니다.</Text>
          </View>
        ) : (
          goals.map((goal, idx) => {
            const goalTasks = tasks.filter(t => t.goalId === goal.id);
            const doneCount = goalTasks.filter(t => t.isDone).length;
            return (
              <View key={goal.id}>
                <View style={styles.goalItem}>
                  <View style={[styles.colorDot, { backgroundColor: goal.color }]} />
                  <View style={styles.goalInfo}>
                    <Text style={styles.goalTitleText}>{goal.name}</Text>
                    <Text style={styles.goalDescText}>
                      완료 {doneCount}/{goalTasks.length}개 · 마감 {goal.endDate}
                    </Text>
                  </View>
                  <TouchableOpacity
                    onPress={() => onDeleteGoal(goal.id)}
                    style={styles.deleteBtn}
                    activeOpacity={0.7}
                  >
                    <Trash2 size={15} color={THEME.inkMuted} strokeWidth={1.75} />
                  </TouchableOpacity>
                </View>
                {idx < goals.length - 1 && <View style={styles.divider} />}
              </View>
            );
          })
        )}

        <TouchableOpacity
          style={styles.addGoalBtn}
          onPress={onNavigateToGoalCreate}
          activeOpacity={0.8}
        >
          <Plus size={15} color={THEME.ink} strokeWidth={2} />
          <Text style={styles.addGoalBtnText}>새 목표 추가하기</Text>
        </TouchableOpacity>
      </View>

      {/* Feature Flag & A/B 테스트 실험실 */}
      <View style={styles.card}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7, marginBottom: 10 }}>
          <SlidersHorizontal size={15} color={THEME.accent} strokeWidth={2} />
          <Text style={[styles.sectionTitle, { marginBottom: 0 }]}>Feature Flag 제어</Text>
        </View>

        {CLIENT_FEATURE_FLAGS.map((flagDef, idx) => {
          const isOn = flags[flagDef.key];
          return (
            <View key={flagDef.key}>
              <View style={styles.goalItem}>
                <View style={styles.goalInfo}>
                  <Text style={styles.goalTitleText}>{flagDef.label}</Text>
                  <Text style={styles.goalDescText}>{flagDef.description}</Text>
                </View>
                <TouchableOpacity
                  onPress={() => handleToggleFlag(flagDef.key)}
                  activeOpacity={0.8}
                  style={{
                    paddingHorizontal: 12,
                    paddingVertical: 6,
                    borderRadius: 999,
                    backgroundColor: isOn ? THEME.accent : THEME.surfaceMuted,
                    borderWidth: 1,
                    borderColor: isOn ? THEME.accent : THEME.border,
                  }}
                >
                  <Text
                    style={{
                      fontSize: 11.5,
                      fontWeight: '700',
                      color: isOn ? '#FFFFFF' : THEME.inkMuted,
                    }}
                  >
                    {isOn ? 'ON' : 'OFF'}
                  </Text>
                </TouchableOpacity>
              </View>
              {idx < CLIENT_FEATURE_FLAGS.length - 1 && <View style={styles.divider} />}
            </View>
          );
        })}

        <View style={[styles.divider, { marginVertical: 12 }]} />

        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7, marginBottom: 6 }}>
          <FlaskConical size={15} color={THEME.ink} strokeWidth={2} />
          <Text style={{ fontSize: 13.5, fontWeight: '700', color: THEME.ink }}>
            A/B 테스트 할당 현황 ({HERO_CTA_EXPERIMENT_ID})
          </Text>
        </View>
        <Text style={styles.goalDescText}>
          할당 그룹: Variant {abAssignment.variant} ({abAssignment.label}) · 버킷 #{abAssignment.bucket}
        </Text>
        <Text style={[styles.goalDescText, { marginTop: 4 }]}>
          추적 이벤트: 노출 {exposures}회 · CTA 클릭 전환 {conversions}회
        </Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>데이터 및 계정</Text>

        <TouchableOpacity style={styles.settingRow} onPress={handleResetConfirm} activeOpacity={0.7}>
          <View style={styles.settingLeft}>
            <RotateCcw size={16} color={THEME.inkSecondary} strokeWidth={1.85} />
            <Text style={styles.settingText}>전체 학습 데이터 초기화</Text>
          </View>
        </TouchableOpacity>

        <View style={styles.divider} />

        <TouchableOpacity style={styles.settingRow} onPress={onLogout} activeOpacity={0.7}>
          <View style={styles.settingLeft}>
            <LogOut size={16} color={THEME.dangerText} strokeWidth={1.85} />
            <Text style={[styles.settingText, { color: THEME.dangerText }]}>로그아웃</Text>
          </View>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: THEME.bg },
  content: { paddingHorizontal: 20, paddingTop: 20, paddingBottom: 110 },
  titleSection: { marginBottom: 20 },
  title: { fontSize: 22, fontWeight: '700', color: THEME.ink, letterSpacing: -0.4, marginBottom: 4 },
  desc: { fontSize: 13.5, color: THEME.inkSecondary },
  profileCard: {
    backgroundColor: THEME.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: THEME.border,
    padding: 18,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 14,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: THEME.accentSoft,
    borderWidth: 1,
    borderColor: THEME.accentBorder,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  avatarText: { color: THEME.accentText, fontSize: 18, fontWeight: '700' },
  profileInfo: { flex: 1 },
  nickname: { fontSize: 16.5, fontWeight: '700', color: THEME.ink, marginBottom: 2 },
  motto: { fontSize: 12.5, color: THEME.inkSecondary },
  editBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: THEME.bg,
    borderWidth: 1,
    borderColor: THEME.border,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 9,
  },
  editBtnText: { fontSize: 12, fontWeight: '600', color: THEME.ink },
  editFormCard: {
    backgroundColor: THEME.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: THEME.border,
    padding: 18,
    marginBottom: 14,
    gap: 10,
  },
  editFormLabel: { fontSize: 12.5, fontWeight: '600', color: THEME.ink },
  editInput: {
    backgroundColor: THEME.bg,
    borderWidth: 1,
    borderColor: THEME.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13.5,
    color: THEME.ink,
  },
  saveProfileBtn: {
    backgroundColor: THEME.primary,
    borderRadius: 10,
    paddingVertical: 11,
    alignItems: 'center',
    marginTop: 4,
  },
  saveProfileBtnText: { color: '#FFFFFF', fontSize: 13.5, fontWeight: '600' },
  card: {
    backgroundColor: THEME.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: THEME.border,
    padding: 20,
    marginBottom: 14,
  },
  goalsHeader: { marginBottom: 10 },
  sectionTitle: { fontSize: 15.5, fontWeight: '700', color: THEME.ink, marginBottom: 8 },
  emptyBox: { paddingVertical: 16, alignItems: 'center' },
  emptyText: { fontSize: 13, color: THEME.inkMuted },
  goalItem: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, gap: 12 },
  colorDot: { width: 10, height: 10, borderRadius: 5 },
  goalInfo: { flex: 1 },
  goalTitleText: { fontSize: 14, fontWeight: '600', color: THEME.ink, marginBottom: 2 },
  goalDescText: { fontSize: 12, color: THEME.inkMuted },
  deleteBtn: { padding: 6 },
  divider: { height: 1, backgroundColor: THEME.border },
  addGoalBtn: {
    marginTop: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: THEME.bg,
    borderWidth: 1,
    borderColor: THEME.border,
    borderRadius: 10,
    paddingVertical: 11,
  },
  addGoalBtnText: { fontSize: 13, fontWeight: '600', color: THEME.ink },
  settingRow: { paddingVertical: 13 },
  settingLeft: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  settingText: { fontSize: 14, fontWeight: '500', color: THEME.ink },
});

import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
} from 'react-native';
import { GoalItem, TaskItem } from '../store/flowPlanStore';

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

  const handleSaveProfile = () => {
    if (!editNickname.trim()) return;
    onUpdateProfile(editNickname.trim(), editTargetExam.trim() || '나의 학습 목표');
    setIsEditing(false);
  };

  const handleResetConfirm = () => {
    if (typeof window !== 'undefined' && window.confirm('등록된 모든 목표, 일정, 학습 기록을 초기화할까요?')) {
      onResetAllData();
    }
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {/* 1. 상단 타이틀 */}
      <View style={styles.titleSection}>
        <Text style={styles.subTag}>MY SPACE</Text>
        <Text style={styles.title}>마이페이지</Text>
        <Text style={styles.desc}>나의 프로필과 등록된 학습 목표를 관리해요.</Text>
      </View>

      {/* 2. 프로필 카드 */}
      <View style={styles.profileCard}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{nickname.charAt(0) || '나'}</Text>
        </View>
        <View style={styles.profileInfo}>
          <Text style={styles.learnerTag}>FLOWPLAN LEARNER</Text>
          <Text style={styles.nickname}>{nickname} 님</Text>
          <Text style={styles.motto}>핵심 목표: {targetExam}</Text>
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
          <Text style={styles.editBtnText}>{isEditing ? '취소' : '✏️ 프로필 수정'}</Text>
        </TouchableOpacity>
      </View>

      {/* 프로필 인라인 수정 폼 */}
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
            <Text style={styles.saveProfileBtnText}>프로필 저장하기</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* 3. 내 목표 목록 (실제 등록된 목표) */}
      <View style={styles.goalsCard}>
        <View style={styles.goalsHeader}>
          <Text style={styles.goalsTitle}>
            내 목표 <Text style={styles.goalsCount}>{goals.length}</Text>
          </Text>
        </View>

        {goals.length === 0 ? (
          <View style={styles.emptyGoalsBox}>
            <Text style={styles.emptyGoalsText}>
              아직 등록된 목표가 없습니다. 아래 버튼으로 첫 목표를 만들어 보세요!
            </Text>
          </View>
        ) : (
          goals.map((goal, idx) => {
            const goalTasks = tasks.filter(t => t.goalId === goal.id);
            const doneCount = goalTasks.filter(t => t.isDone).length;
            return (
              <View key={goal.id}>
                <View style={styles.goalItem}>
                  <View style={[styles.bookBadge, { backgroundColor: '#EEF2FF' }]}>
                    <View style={[styles.colorCircle, { backgroundColor: goal.color }]} />
                  </View>
                  <View style={styles.goalInfo}>
                    <Text style={styles.goalTitleText}>{goal.name}</Text>
                    <Text style={styles.goalDescText}>
                      완료 {doneCount}/{goalTasks.length}개 • 마감일 {goal.endDate}
                    </Text>
                  </View>
                  <TouchableOpacity
                    onPress={() => onDeleteGoal(goal.id)}
                    style={styles.deleteGoalBtn}
                    activeOpacity={0.7}
                  >
                    <Text style={styles.deleteGoalBtnText}>삭제</Text>
                  </TouchableOpacity>
                </View>
                {idx < goals.length - 1 && <View style={styles.goalDivider} />}
              </View>
            );
          })
        )}

        <TouchableOpacity
          style={styles.addGoalBtn}
          onPress={onNavigateToGoalCreate}
          activeOpacity={0.8}
        >
          <Text style={styles.addGoalBtnText}>+ 새 목표 추가하기</Text>
        </TouchableOpacity>
      </View>

      {/* 4. 계정 설정 카드 */}
      <View style={styles.settingsCard}>
        <Text style={styles.settingsTitle}>계정 및 데이터 관리</Text>

        <TouchableOpacity style={styles.settingRow} onPress={handleResetConfirm} activeOpacity={0.7}>
          <View style={styles.settingRowLeft}>
            <Text style={styles.settingIcon}>🗑️</Text>
            <Text style={styles.settingText}>전체 학습 데이터 초기화</Text>
          </View>
          <Text style={styles.chevron}>›</Text>
        </TouchableOpacity>

        <View style={styles.settingDivider} />

        <TouchableOpacity style={styles.settingRow} onPress={onLogout} activeOpacity={0.7}>
          <View style={styles.settingRowLeft}>
            <Text style={styles.settingIcon}>🚪</Text>
            <Text style={[styles.settingText, { color: '#EF4444' }]}>로그아웃</Text>
          </View>
          <Text style={styles.chevron}>›</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  content: { paddingHorizontal: 20, paddingTop: 16, paddingBottom: 110 },
  titleSection: { marginBottom: 20 },
  subTag: { fontSize: 11, fontWeight: '800', color: '#4F46E5', letterSpacing: 1.2, marginBottom: 6 },
  title: { fontSize: 22, fontWeight: '800', color: '#0F172A', marginBottom: 4 },
  desc: { fontSize: 13, color: '#64748B' },
  profileCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 20,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#F1F5F9',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.04,
    shadowRadius: 14,
    elevation: 2,
  },
  avatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: '#4F46E5',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  avatarText: { color: '#FFFFFF', fontSize: 20, fontWeight: '800' },
  profileInfo: { flex: 1 },
  learnerTag: { fontSize: 10, fontWeight: '800', color: '#4F46E5', letterSpacing: 1.0, marginBottom: 2 },
  nickname: { fontSize: 17, fontWeight: '800', color: '#0F172A', marginBottom: 2 },
  motto: { fontSize: 12, color: '#64748B' },
  editBtn: {
    backgroundColor: '#EEF2FF',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
  },
  editBtnText: { fontSize: 11.5, fontWeight: '700', color: '#4F46E5' },
  editFormCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 18,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 10,
  },
  editFormLabel: { fontSize: 12, fontWeight: '700', color: '#334155' },
  editInput: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13.5,
    color: '#0F172A',
  },
  saveProfileBtn: {
    backgroundColor: '#4F46E5',
    borderRadius: 12,
    paddingVertical: 11,
    alignItems: 'center',
    marginTop: 4,
  },
  saveProfileBtnText: { color: '#FFFFFF', fontSize: 13, fontWeight: '800' },
  goalsCard: {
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
  goalsHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 },
  goalsTitle: { fontSize: 16, fontWeight: '800', color: '#0F172A' },
  goalsCount: { color: '#4F46E5' },
  emptyGoalsBox: { paddingVertical: 16, alignItems: 'center' },
  emptyGoalsText: { fontSize: 12.5, color: '#94A3B8', textAlign: 'center' },
  goalItem: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12 },
  bookBadge: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginRight: 12 },
  colorCircle: { width: 14, height: 14, borderRadius: 7 },
  goalInfo: { flex: 1 },
  goalTitleText: { fontSize: 14, fontWeight: '700', color: '#1E293B', marginBottom: 2 },
  goalDescText: { fontSize: 11.5, color: '#64748B' },
  deleteGoalBtn: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8, backgroundColor: '#FEF2F2' },
  deleteGoalBtnText: { fontSize: 11.5, fontWeight: '700', color: '#EF4444' },
  goalDivider: { height: 1, backgroundColor: '#F1F5F9' },
  addGoalBtn: {
    marginTop: 14,
    backgroundColor: '#EEF2FF',
    borderRadius: 14,
    paddingVertical: 12,
    alignItems: 'center',
  },
  addGoalBtnText: { fontSize: 13, fontWeight: '800', color: '#4F46E5' },
  settingsCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    padding: 20,
    borderWidth: 1,
    borderColor: '#F1F5F9',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.04,
    shadowRadius: 14,
    elevation: 2,
  },
  settingsTitle: { fontSize: 15, fontWeight: '800', color: '#0F172A', marginBottom: 12 },
  settingRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 12 },
  settingRowLeft: { flexDirection: 'row', alignItems: 'center' },
  settingIcon: { fontSize: 16, marginRight: 10 },
  settingText: { fontSize: 14, fontWeight: '600', color: '#334155' },
  chevron: { fontSize: 18, color: '#CBD5E1' },
  settingDivider: { height: 1, backgroundColor: '#F1F5F9' },
});

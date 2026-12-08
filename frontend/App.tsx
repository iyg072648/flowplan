import React, { useState, useEffect } from 'react';
import {
  SafeAreaView,
  StatusBar,
  StyleSheet,
  View,
  Text,
  TouchableOpacity,
  Platform,
  useWindowDimensions,
  ScrollView,
} from 'react-native';
import {
  BookOpen,
  LayoutGrid,
  Calendar as CalendarIcon,
  BarChart3,
  User as UserIcon,
  Plus,
  LogOut,
  Search,
} from 'lucide-react';
import { THEME } from './src/theme/tokens';
import { LoginScreen } from './src/screens/LoginScreen';
import { HomeScreen } from './src/screens/HomeScreen';
import { CalendarScreen } from './src/screens/CalendarScreen';
import { GoalCreateScreen } from './src/screens/GoalCreateScreen';
import { StatsScreen } from './src/screens/StatsScreen';
import { MyPageScreen } from './src/screens/MyPageScreen';
import { OverloadResolutionModal } from './src/components/OverloadResolutionModal';
import { CommandPaletteModal, CommandAction } from './src/components/CommandPaletteModal';
import { PomodoroTimerModal } from './src/components/PomodoroTimerModal';
import { TaskDetailModal } from './src/components/TaskDetailModal';
import {
  FlowPlanState,
  GoalItem,
  TaskItem,
  StudySessionItem,
  OverloadPreview,
  RescheduleMode,
  GOAL_COLORS,
  getTodayDateStr,
  addDaysToDateStr,
  loadFlowPlanState,
  saveFlowPlanState,
  analyzeRescheduleOverload,
  rescheduleDelayedTasksWithMode,
} from './src/store/flowPlanStore';

type TabType = 'HOME' | 'CALENDAR' | 'STATS' | 'MY';

export default function App() {
  const { width } = useWindowDimensions();
  const isDesktop = width >= 860; // 860px 이상이면 데스크톱 PC 레이아웃으로 전환

  const [state, setState] = useState<FlowPlanState>(() => loadFlowPlanState());
  const [activeTab, setActiveTab] = useState<TabType>('HOME');
  const [isGoalCreateModal, setIsGoalCreateModal] = useState(false);
  const [overloadPreview, setOverloadPreview] = useState<OverloadPreview | null>(null);
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false);
  const [isQuickTimerOpen, setIsQuickTimerOpen] = useState(false);
  const [detailTask, setDetailTask] = useState<TaskItem | null>(null);

  // 상태 변경 시 브라우저 localStorage에 자동 영속 저장
  useEffect(() => {
    saveFlowPlanState(state);
  }, [state]);

  // 글로벌 Ctrl+K / Cmd+K 커맨드 팔레트 단축키 리스너
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsCommandPaletteOpen(prev => !prev);
      }
    };
    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown);
  }, []);

  const token = state.user?.token || null;
  const nickname = state.user?.nickname || '';
  const targetExam = state.user?.targetExam || '';

  const handleLoginSuccess = (payload: {
    token: string;
    nickname: string;
    targetExam: string;
  }) => {
    setState(prev => ({
      ...prev,
      user: {
        token: payload.token,
        nickname: payload.nickname,
        targetExam: payload.targetExam,
      },
    }));
    setActiveTab('HOME');
  };

  const handleLogout = () => {
    setState(prev => ({
      ...prev,
      user: null,
    }));
    setIsGoalCreateModal(false);
    setActiveTab('HOME');
  };

  const handleUpdateProfile = (newNickname: string, newTargetExam: string) => {
    setState(prev => {
      if (!prev.user) return prev;
      return {
        ...prev,
        user: {
          ...prev.user,
          nickname: newNickname.trim() || prev.user.nickname,
          targetExam: newTargetExam.trim() || prev.user.targetExam,
        },
      };
    });
  };

  const handleAddGoalWithTasks = (payload: {
    name: string;
    endDate: string;
    dailyMinutes: number;
    studyDays?: number[];
    weekendDoubleWeight?: boolean;
    tasks: Array<{
      title: string;
      scheduledDate: string;
      durationMinutes: number;
      description?: string;
    }>;
  }) => {
    const goalId = `goal_${Date.now()}`;
    const color = GOAL_COLORS[state.goals.length % GOAL_COLORS.length];

    const newGoal: GoalItem = {
      id: goalId,
      name: payload.name,
      endDate: payload.endDate,
      color,
      dailyMinutes: payload.dailyMinutes,
      studyDays: payload.studyDays,
      weekendDoubleWeight: payload.weekendDoubleWeight,
      createdAt: new Date().toISOString(),
    };

    const newTasks: TaskItem[] = payload.tasks.map((t, idx) => ({
      id: `task_${Date.now()}_${idx}`,
      goalId,
      goalName: payload.name,
      goalColor: color,
      title: t.title,
      description: t.description || '',
      durationMinutes: t.durationMinutes,
      scheduledDate: t.scheduledDate,
      isDone: false,
    }));

    setState(prev => ({
      ...prev,
      goals: [newGoal, ...prev.goals],
      tasks: [...prev.tasks, ...newTasks],
    }));

    setIsGoalCreateModal(false);
    setActiveTab('CALENDAR');
  };

  const handleDeleteGoal = (goalId: string) => {
    setState(prev => ({
      ...prev,
      goals: prev.goals.filter(g => g.id !== goalId),
      tasks: prev.tasks.filter(t => t.goalId !== goalId),
    }));
  };

  const handleToggleTask = (taskId: string) => {
    setState(prev => ({
      ...prev,
      tasks: prev.tasks.map(t => (t.id === taskId ? { ...t, isDone: !t.isDone } : t)),
    }));
  };

  const handleAddQuickTask = (title: string, scheduledDate: string, durationMinutes: number) => {
    const defaultGoal = state.goals[0];
    const newTask: TaskItem = {
      id: `task_${Date.now()}`,
      goalId: defaultGoal?.id || 'general',
      goalName: defaultGoal?.name || targetExam || '일반 학습',
      goalColor: defaultGoal?.color || '#4F46E5',
      title: title.trim(),
      durationMinutes: Math.max(5, durationMinutes || 30),
      scheduledDate,
      isDone: false,
    };

    setState(prev => ({
      ...prev,
      tasks: [...prev.tasks, newTask],
    }));
  };

  const handleDeleteTask = (taskId: string) => {
    setState(prev => ({
      ...prev,
      tasks: prev.tasks.filter(t => t.id !== taskId),
    }));
  };

  const handleUpdateTaskMeta = (taskId: string, memo: string, referenceUrl: string) => {
    const cleanMemo = memo.trim();
    const cleanUrl = referenceUrl.trim();
    setState(prev => ({
      ...prev,
      tasks: prev.tasks.map(t =>
        t.id === taskId ? { ...t, memo: cleanMemo, referenceUrl: cleanUrl } : t
      ),
    }));
    setDetailTask(prev =>
      prev && prev.id === taskId ? { ...prev, memo: cleanMemo, referenceUrl: cleanUrl } : prev
    );
  };

  const handleCreateEbbinghausReviews = (task: TaskItem) => {
    const today = getTodayDateStr();
    const baseDate = task.scheduledDate >= today ? task.scheduledDate : today;
    const reviewMinutes = Math.max(15, Math.round(task.durationMinutes * 0.5));
    const intervals = [1, 3, 7];
    const nowTs = Date.now();

    const reviewTasks: TaskItem[] = intervals.map((days, idx) => ({
      id: `task_rev_${nowTs}_${idx}`,
      goalId: task.goalId,
      goalName: task.goalName,
      goalColor: task.goalColor,
      title: `[복습 ${days}일차] ${task.title}`,
      description: `에빙하우스 망각곡선 기반 자동 생성 복습 (${task.scheduledDate} 원학습)`,
      durationMinutes: reviewMinutes,
      scheduledDate: addDaysToDateStr(baseDate, days),
      isDone: false,
      memo: task.memo,
      referenceUrl: task.referenceUrl,
    }));

    setState(prev => ({
      ...prev,
      tasks: [
        ...prev.tasks.map(t => (t.id === task.id ? { ...t, reviewCreated: true } : t)),
        ...reviewTasks,
      ],
    }));
    setDetailTask(prev => (prev && prev.id === task.id ? { ...prev, reviewCreated: true } : prev));
    alert(
      `에빙하우스 복습 일정 3개가 캘린더에 등록되었습니다.\n(${intervals
        .map(d => `${d}일차: ${addDaysToDateStr(baseDate, d)}`)
        .join(', ')})`
    );
  };

  const applyRescheduleMode = (mode: RescheduleMode) => {
    setState(prev => {
      const res = rescheduleDelayedTasksWithMode(prev.tasks, prev.goals, mode);
      if (mode === 'EXTEND_DEADLINE') {
        alert(`마감일을 여유 있게 연장하고 밀린 학습 ${res.movedCount}개를 재배치했습니다.`);
      } else if (mode === 'DEFER_EXCESS') {
        alert(
          `핵심 ${res.movedCount}개는 남은 기간에 배치하고, 초과된 ${res.deferredCount}개는 마감 이후로 보류했습니다.`
        );
      } else if (res.movedCount > 0) {
        alert(`밀린 학습 ${res.movedCount}개를 남은 기간에 재배치했습니다.`);
      }
      return {
        ...prev,
        goals: res.updatedGoals,
        tasks: res.updatedTasks,
      };
    });
    setOverloadPreview(null);
  };

  const handleRescheduleDelayed = (): number => {
    const preview = analyzeRescheduleOverload(state.tasks, state.goals);
    if (preview.delayedCount === 0) return 0;

    if (preview.isOverloaded) {
      setOverloadPreview(preview);
      return 0; // 모달에서 사용자 선택 후 처리
    }

    let moved = 0;
    setState(prev => {
      const res = rescheduleDelayedTasksWithMode(prev.tasks, prev.goals, 'FORCE_FIT');
      moved = res.movedCount;
      return {
        ...prev,
        goals: res.updatedGoals,
        tasks: res.updatedTasks,
      };
    });
    return moved;
  };

  const handleRecordSession = (payload: {
    focusedMinutes: number;
    taskId?: string;
    startTime: string;
    endTime: string;
    completeTask?: boolean;
  }) => {
    const newSession: StudySessionItem = {
      id: `sess_${Date.now()}`,
      taskId: payload.taskId,
      focusedMinutes: payload.focusedMinutes,
      date: getTodayDateStr(),
      startTime: payload.startTime,
      endTime: payload.endTime,
    };

    setState(prev => ({
      ...prev,
      sessions: [...prev.sessions, newSession],
      tasks:
        payload.completeTask && payload.taskId
          ? prev.tasks.map(t => (t.id === payload.taskId ? { ...t, isDone: true } : t))
          : prev.tasks,
    }));
  };

  const handleResetAllData = () => {
    setState(prev => ({
      ...prev,
      goals: [],
      tasks: [],
      sessions: [],
    }));
  };

  const commandActions: CommandAction[] = [
    {
      id: 'new-goal',
      label: '새 목표 만들기',
      description: '목표 기간·휴무 요일·주말 2배 배정 설정으로 일정 생성',
      shortcut: 'New',
      keywords: 'goal create 목표 생성 추가',
      icon: 'plus',
      onExecute: () => setIsGoalCreateModal(true),
    },
    {
      id: 'quick-timer',
      label: '집중 타이머 바로 시작 (15/25/50분)',
      description: '백색소음 믹서와 함께 뽀모도로 타이머 열기',
      shortcut: 'Timer',
      keywords: 'pomodoro timer focus 집중 타이머 뽀모도로 백색소음',
      icon: 'timer',
      onExecute: () => setIsQuickTimerOpen(true),
    },
    {
      id: 'reschedule',
      label: '밀린 일정 재조정',
      description: '과거 미완료 과제를 남은 기간으로 균등 재배치',
      keywords: 'reschedule delay 밀린 재조정 일정',
      icon: 'reschedule',
      onExecute: () => {
        const moved = handleRescheduleDelayed();
        if (moved > 0) alert(`밀린 학습 ${moved}개를 재배치했습니다.`);
      },
    },
    {
      id: 'go-home',
      label: '홈 대시보드로 이동',
      description: '오늘의 할 일과 집중 현황 확인',
      keywords: 'home dashboard 홈 대시보드',
      icon: 'home',
      onExecute: () => {
        setIsGoalCreateModal(false);
        setActiveTab('HOME');
      },
    },
    {
      id: 'go-calendar',
      label: '학습 캘린더로 이동',
      description: '월간 일정 확인 및 날짜별 빠른 추가',
      keywords: 'calendar schedule 캘린더 달력 일정',
      icon: 'calendar',
      onExecute: () => {
        setIsGoalCreateModal(false);
        setActiveTab('CALENDAR');
      },
    },
    {
      id: 'go-stats',
      label: '학습 통계로 이동',
      description: '주간/월간 집중 시간 및 과목별 순공 비중 확인',
      keywords: 'stats chart analytics 통계 차트 분석 순공',
      icon: 'stats',
      onExecute: () => {
        setIsGoalCreateModal(false);
        setActiveTab('STATS');
      },
    },
    {
      id: 'go-my',
      label: '마이페이지로 이동',
      description: '프로필 수정 및 Feature Flag 실험실 제어',
      keywords: 'my profile flag 마이페이지 프로필 설정',
      icon: 'my',
      onExecute: () => {
        setIsGoalCreateModal(false);
        setActiveTab('MY');
      },
    },
  ];

  if (!token) {
    return (
      <View style={styles.loginPageWrapper}>
        <View style={isDesktop ? styles.desktopLoginFrame : styles.phoneFrame}>
          <LoginScreen onLoginSuccess={handleLoginSuccess} />
        </View>
      </View>
    );
  }

  // 메인 스크린 렌더링 헬퍼
  const renderCurrentScreen = () => {
    if (isGoalCreateModal) {
      return (
        <GoalCreateScreen
          accessToken={token}
          onGoalCreated={handleAddGoalWithTasks}
          onCancel={() => setIsGoalCreateModal(false)}
        />
      );
    }

    switch (activeTab) {
      case 'HOME':
        return (
          <HomeScreen
            nickname={nickname}
            targetExam={targetExam}
            accessToken={token}
            goals={state.goals}
            tasks={state.tasks}
            sessions={state.sessions}
            onToggleTask={handleToggleTask}
            onOpenTaskDetail={setDetailTask}
            onRescheduleDelayed={handleRescheduleDelayed}
            onRecordSession={handleRecordSession}
            onNavigateToCalendar={() => setActiveTab('CALENDAR')}
            onNavigateToGoalCreate={() => setIsGoalCreateModal(true)}
          />
        );
      case 'CALENDAR':
        return (
          <CalendarScreen
            accessToken={token}
            nickname={nickname}
            targetExam={targetExam}
            tasks={state.tasks}
            onToggleTask={handleToggleTask}
            onOpenTaskDetail={setDetailTask}
            onAddQuickTask={handleAddQuickTask}
            onDeleteTask={handleDeleteTask}
            onRescheduleDelayed={handleRescheduleDelayed}
            onNavigateToGoalCreate={() => setIsGoalCreateModal(true)}
          />
        );
      case 'STATS':
        return (
          <StatsScreen
            nickname={nickname}
            goals={state.goals}
            tasks={state.tasks}
            sessions={state.sessions}
          />
        );
      case 'MY':
        return (
          <MyPageScreen
            nickname={nickname}
            targetExam={targetExam}
            goals={state.goals}
            tasks={state.tasks}
            onUpdateProfile={handleUpdateProfile}
            onDeleteGoal={handleDeleteGoal}
            onResetAllData={handleResetAllData}
            onLogout={handleLogout}
            onNavigateToGoalCreate={() => setIsGoalCreateModal(true)}
          />
        );
      default:
        return null;
    }
  };

  // 1. 데스크톱 레이아웃 (좌측 사이드바 + 메인 워크스페이스 그리드)
  if (isDesktop) {
    return (
      <View style={styles.desktopRoot}>
        <StatusBar barStyle="dark-content" />

        {/* 좌측 사이드바 네비게이션 */}
        <View style={styles.desktopSidebar}>
          {/* 상단 로고 */}
          <View style={styles.desktopBrandArea}>
            <View style={styles.brandLogoCircle}>
              <BookOpen size={16} color="#FFFFFF" strokeWidth={2} />
            </View>
            <View>
              <Text style={styles.brandLogoText}>FlowPlan</Text>
              <Text style={styles.desktopSubBrand}>학습 플래너</Text>
            </View>
          </View>

          {/* 새 목표 추가 액션 버튼 */}
          <TouchableOpacity
            style={styles.desktopAddGoalBtn}
            onPress={() => setIsGoalCreateModal(true)}
            activeOpacity={0.85}
          >
            <Plus size={16} color="#FFFFFF" strokeWidth={2.25} />
            <Text style={styles.desktopAddGoalText}>새 목표 만들기</Text>
          </TouchableOpacity>

          {/* 사이드바 메뉴 네비게이션 */}
          <View style={styles.desktopNavList}>
            <TouchableOpacity
              style={[
                styles.desktopNavItem,
                activeTab === 'HOME' && !isGoalCreateModal && styles.desktopNavItemActive,
              ]}
              onPress={() => {
                setIsGoalCreateModal(false);
                setActiveTab('HOME');
              }}
              activeOpacity={0.7}
            >
              <LayoutGrid
                size={18}
                color={activeTab === 'HOME' && !isGoalCreateModal ? THEME.ink : THEME.inkMuted}
                strokeWidth={activeTab === 'HOME' && !isGoalCreateModal ? 2.1 : 1.75}
              />
              <Text
                style={[
                  styles.desktopNavText,
                  activeTab === 'HOME' && !isGoalCreateModal && styles.desktopNavTextActive,
                ]}
              >
                홈
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.desktopNavItem,
                activeTab === 'CALENDAR' && !isGoalCreateModal && styles.desktopNavItemActive,
              ]}
              onPress={() => {
                setIsGoalCreateModal(false);
                setActiveTab('CALENDAR');
              }}
              activeOpacity={0.7}
            >
              <CalendarIcon
                size={18}
                color={activeTab === 'CALENDAR' && !isGoalCreateModal ? THEME.ink : THEME.inkMuted}
                strokeWidth={activeTab === 'CALENDAR' && !isGoalCreateModal ? 2.1 : 1.75}
              />
              <Text
                style={[
                  styles.desktopNavText,
                  activeTab === 'CALENDAR' && !isGoalCreateModal && styles.desktopNavTextActive,
                ]}
              >
                캘린더
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.desktopNavItem,
                activeTab === 'STATS' && !isGoalCreateModal && styles.desktopNavItemActive,
              ]}
              onPress={() => {
                setIsGoalCreateModal(false);
                setActiveTab('STATS');
              }}
              activeOpacity={0.7}
            >
              <BarChart3
                size={18}
                color={activeTab === 'STATS' && !isGoalCreateModal ? THEME.ink : THEME.inkMuted}
                strokeWidth={activeTab === 'STATS' && !isGoalCreateModal ? 2.1 : 1.75}
              />
              <Text
                style={[
                  styles.desktopNavText,
                  activeTab === 'STATS' && !isGoalCreateModal && styles.desktopNavTextActive,
                ]}
              >
                학습 통계
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.desktopNavItem,
                activeTab === 'MY' && !isGoalCreateModal && styles.desktopNavItemActive,
              ]}
              onPress={() => {
                setIsGoalCreateModal(false);
                setActiveTab('MY');
              }}
              activeOpacity={0.7}
            >
              <UserIcon
                size={18}
                color={activeTab === 'MY' && !isGoalCreateModal ? THEME.ink : THEME.inkMuted}
                strokeWidth={activeTab === 'MY' && !isGoalCreateModal ? 2.1 : 1.75}
              />
              <Text
                style={[
                  styles.desktopNavText,
                  activeTab === 'MY' && !isGoalCreateModal && styles.desktopNavTextActive,
                ]}
              >
                마이페이지
              </Text>
            </TouchableOpacity>
          </View>

          {/* 사이드바 하단 유저 프로필 카드 */}
          <View style={styles.desktopUserCard}>
            <View style={styles.profileBadge}>
              <Text style={styles.profileText}>{nickname.charAt(0) || '나'}</Text>
            </View>
            <View style={styles.desktopUserInfo}>
              <Text style={styles.desktopUserName}>{nickname} 님</Text>
              <Text style={styles.desktopUserRole} numberOfLines={1}>
                {targetExam}
              </Text>
            </View>
            <TouchableOpacity onPress={handleLogout} activeOpacity={0.7} style={styles.desktopLogoutBtn}>
              <LogOut size={15} color={THEME.inkMuted} strokeWidth={1.75} />
            </TouchableOpacity>
          </View>
        </View>

        {/* 우측 메인 콘텐츠 영역 */}
        <View style={styles.desktopMainArea}>
          {/* 데스크톱 상단 글로벌 헤더 */}
          <View style={styles.desktopHeader}>
            <View style={styles.desktopHeaderLeft}>
              <Text style={styles.desktopBreadcrumb}>
                FlowPlan /{' '}
                <Text style={styles.desktopBreadcrumbActive}>
                  {isGoalCreateModal
                    ? '새 목표 만들기'
                    : activeTab === 'HOME'
                      ? '홈'
                      : activeTab === 'CALENDAR'
                        ? '캘린더'
                        : activeTab === 'STATS'
                          ? '학습 통계'
                          : '마이페이지'}
                </Text>
              </Text>
            </View>
            <View style={styles.headerRight}>
              <TouchableOpacity
                style={styles.cmdTriggerBtn}
                onPress={() => setIsCommandPaletteOpen(true)}
                activeOpacity={0.8}
              >
                <Search size={14} color={THEME.inkMuted} strokeWidth={2} />
                <Text style={styles.cmdTriggerText}>빠른 명령</Text>
                <View style={styles.cmdKbdBadge}>
                  <Text style={styles.cmdKbdText}>Ctrl K</Text>
                </View>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.profileBadge}
                onPress={() => {
                  setIsGoalCreateModal(false);
                  setActiveTab('MY');
                }}
                activeOpacity={0.8}
              >
                <Text style={styles.profileText}>{nickname.charAt(0) || '나'}</Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* 대시보드 메인 뷰포트 */}
          <View style={styles.desktopContentContainer}>
            {renderCurrentScreen()}
          </View>
        </View>
        <OverloadResolutionModal
          visible={Boolean(overloadPreview)}
          preview={overloadPreview}
          onSelectMode={applyRescheduleMode}
          onClose={() => setOverloadPreview(null)}
        />
        <CommandPaletteModal
          visible={isCommandPaletteOpen}
          actions={commandActions}
          onClose={() => setIsCommandPaletteOpen(false)}
        />
        <PomodoroTimerModal
          visible={isQuickTimerOpen}
          onClose={() => setIsQuickTimerOpen(false)}
          taskTitle="빠른 집중 세션"
          accessToken={token}
          onSessionSaved={(mins, _tid, startIso, endIso) =>
            handleRecordSession({
              focusedMinutes: mins,
              startTime: startIso || new Date(Date.now() - mins * 60 * 1000).toISOString(),
              endTime: endIso || new Date().toISOString(),
            })
          }
        />
        <TaskDetailModal
          visible={Boolean(detailTask)}
          task={detailTask}
          onClose={() => setDetailTask(null)}
          onSaveMeta={handleUpdateTaskMeta}
          onCreateReviews={handleCreateEbbinghausReviews}
        />
      </View>
    );
  }

  // 2. 모바일 레이아웃
  return (
    <View style={styles.webWrapper}>
      <View style={styles.phoneFrame}>
        <SafeAreaView style={styles.container}>
          <StatusBar barStyle="dark-content" />

          {/* 상단 모바일 헤더 */}
          <View style={styles.topHeader}>
            <View style={styles.headerLeft}>
              <View style={styles.brandRow}>
                <View style={styles.brandLogoCircle}>
                  <BookOpen size={14} color="#FFFFFF" strokeWidth={2} />
                </View>
                <Text style={styles.brandLogoText}>FlowPlan</Text>
              </View>
            </View>

            <View style={styles.headerRight}>
              <TouchableOpacity
                style={styles.cmdTriggerBtn}
                onPress={() => setIsCommandPaletteOpen(true)}
                activeOpacity={0.8}
              >
                <Search size={14} color={THEME.inkMuted} strokeWidth={2} />
                <Text style={styles.cmdTriggerText}>빠른 명령</Text>
                <View style={styles.cmdKbdBadge}>
                  <Text style={styles.cmdKbdText}>Ctrl K</Text>
                </View>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.profileBadge}
                onPress={() => {
                  setIsGoalCreateModal(false);
                  setActiveTab('MY');
                }}
                activeOpacity={0.8}
              >
                <Text style={styles.profileText}>{nickname.charAt(0) || '나'}</Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* 메인 컨텐츠 영역 */}
          <View style={styles.body}>
            {renderCurrentScreen()}
          </View>

          {/* 하단 5버튼 내비게이션 바 */}
          <View style={styles.bottomNav}>
            <TouchableOpacity
              style={styles.navTab}
              onPress={() => {
                setIsGoalCreateModal(false);
                setActiveTab('HOME');
              }}
              activeOpacity={0.7}
            >
              <LayoutGrid
                size={20}
                color={activeTab === 'HOME' && !isGoalCreateModal ? THEME.ink : THEME.inkSubtle}
                strokeWidth={activeTab === 'HOME' && !isGoalCreateModal ? 2.1 : 1.75}
              />
              <Text
                style={[
                  styles.navLabel,
                  activeTab === 'HOME' && !isGoalCreateModal && styles.navLabelActive,
                ]}
              >
                홈
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.navTab}
              onPress={() => {
                setIsGoalCreateModal(false);
                setActiveTab('CALENDAR');
              }}
              activeOpacity={0.7}
            >
              <CalendarIcon
                size={20}
                color={activeTab === 'CALENDAR' && !isGoalCreateModal ? THEME.ink : THEME.inkSubtle}
                strokeWidth={activeTab === 'CALENDAR' && !isGoalCreateModal ? 2.1 : 1.75}
              />
              <Text
                style={[
                  styles.navLabel,
                  activeTab === 'CALENDAR' && !isGoalCreateModal && styles.navLabelActive,
                ]}
              >
                캘린더
              </Text>
            </TouchableOpacity>

            <View style={styles.centerFabWrapper}>
              <TouchableOpacity
                style={styles.centerFab}
                onPress={() => setIsGoalCreateModal(true)}
                activeOpacity={0.85}
              >
                <Plus size={22} color="#FFFFFF" strokeWidth={2.25} />
              </TouchableOpacity>
            </View>

            <TouchableOpacity
              style={styles.navTab}
              onPress={() => {
                setIsGoalCreateModal(false);
                setActiveTab('STATS');
              }}
              activeOpacity={0.7}
            >
              <BarChart3
                size={20}
                color={activeTab === 'STATS' && !isGoalCreateModal ? THEME.ink : THEME.inkSubtle}
                strokeWidth={activeTab === 'STATS' && !isGoalCreateModal ? 2.1 : 1.75}
              />
              <Text
                style={[
                  styles.navLabel,
                  activeTab === 'STATS' && !isGoalCreateModal && styles.navLabelActive,
                ]}
              >
                통계
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.navTab}
              onPress={() => {
                setIsGoalCreateModal(false);
                setActiveTab('MY');
              }}
              activeOpacity={0.7}
            >
              <UserIcon
                size={20}
                color={activeTab === 'MY' && !isGoalCreateModal ? THEME.ink : THEME.inkSubtle}
                strokeWidth={activeTab === 'MY' && !isGoalCreateModal ? 2.1 : 1.75}
              />
              <Text
                style={[
                  styles.navLabel,
                  activeTab === 'MY' && !isGoalCreateModal && styles.navLabelActive,
                ]}
              >
                마이
              </Text>
            </TouchableOpacity>
          </View>
        </SafeAreaView>
      </View>
      <OverloadResolutionModal
        visible={Boolean(overloadPreview)}
        preview={overloadPreview}
        onSelectMode={applyRescheduleMode}
        onClose={() => setOverloadPreview(null)}
      />
      <CommandPaletteModal
        visible={isCommandPaletteOpen}
        actions={commandActions}
        onClose={() => setIsCommandPaletteOpen(false)}
      />
      <PomodoroTimerModal
        visible={isQuickTimerOpen}
        onClose={() => setIsQuickTimerOpen(false)}
        taskTitle="빠른 집중 세션"
        accessToken={token}
        onSessionSaved={(mins, _tid, startIso, endIso) =>
          handleRecordSession({
            focusedMinutes: mins,
            startTime: startIso || new Date(Date.now() - mins * 60 * 1000).toISOString(),
            endTime: endIso || new Date().toISOString(),
          })
        }
      />
      <TaskDetailModal
        visible={Boolean(detailTask)}
        task={detailTask}
        onClose={() => setDetailTask(null)}
        onSaveMeta={handleUpdateTaskMeta}
        onCreateReviews={handleCreateEbbinghausReviews}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  loginPageWrapper: {
    flex: 1,
    width: '100%',
    height: '100%',
    backgroundColor: THEME.bg,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  desktopRoot: {
    flex: 1,
    flexDirection: 'row',
    width: '100%',
    height: '100%',
    backgroundColor: THEME.bg,
  },
  desktopSidebar: {
    width: 244,
    backgroundColor: THEME.surface,
    borderRightWidth: 1,
    borderColor: THEME.border,
    paddingHorizontal: 18,
    paddingTop: 22,
    paddingBottom: 18,
    justifyContent: 'space-between',
  },
  desktopBrandArea: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 22,
    paddingHorizontal: 4,
  },
  desktopSubBrand: {
    fontSize: 11,
    color: THEME.inkMuted,
    fontWeight: '500',
    marginTop: 1,
  },
  desktopAddGoalBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    backgroundColor: THEME.primary,
    paddingVertical: 11,
    paddingHorizontal: 14,
    borderRadius: 10,
    marginBottom: 20,
  },
  desktopAddGoalText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontWeight: '600',
    letterSpacing: -0.2,
  },
  desktopNavList: {
    flex: 1,
    gap: 4,
  },
  desktopNavItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 10,
  },
  desktopNavItemActive: {
    backgroundColor: THEME.surfaceMuted,
  },
  desktopNavText: {
    fontSize: 14,
    fontWeight: '500',
    color: THEME.inkSecondary,
  },
  desktopNavTextActive: {
    color: THEME.ink,
    fontWeight: '700',
  },
  desktopUserCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: THEME.bg,
    padding: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: THEME.border,
  },
  desktopUserInfo: {
    flex: 1,
    marginLeft: 10,
  },
  desktopUserName: {
    fontSize: 13,
    fontWeight: '700',
    color: THEME.ink,
  },
  desktopUserRole: {
    fontSize: 11,
    color: THEME.inkMuted,
  },
  desktopLogoutBtn: {
    padding: 6,
  },
  desktopMainArea: {
    flex: 1,
    flexDirection: 'column',
    backgroundColor: THEME.bg,
    overflow: 'hidden',
  },
  desktopHeader: {
    height: 60,
    backgroundColor: THEME.surface,
    borderBottomWidth: 1,
    borderColor: THEME.border,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 28,
  },
  desktopHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  desktopBreadcrumb: {
    fontSize: 13,
    color: THEME.inkMuted,
    fontWeight: '500',
  },
  desktopBreadcrumbActive: {
    color: THEME.ink,
    fontWeight: '700',
  },
  desktopContentContainer: {
    flex: 1,
    width: '100%',
    maxWidth: 1140,
    alignSelf: 'center',
    backgroundColor: THEME.bg,
  },
  desktopLoginFrame: {
    width: 420,
    backgroundColor: THEME.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: THEME.border,
    overflow: 'hidden',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.05,
    shadowRadius: 24,
    elevation: 4,
  },
  webWrapper: {
    flex: 1,
    width: '100%',
    height: '100%',
    backgroundColor: THEME.bg,
    alignItems: 'center',
    justifyContent: 'flex-start',
    padding: 0,
  },
  phoneFrame: {
    width: '100%',
    maxWidth: 480,
    height: '100%',
    maxHeight: '100%',
    backgroundColor: THEME.bg,
    overflow: 'hidden',
    borderWidth: 0,
    borderRadius: 0,
  },
  container: {
    flex: 1,
    backgroundColor: THEME.bg,
    borderRadius: 0,
    overflow: 'hidden',
  },
  topHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 12,
    backgroundColor: THEME.bg,
    borderBottomWidth: 1,
    borderColor: THEME.border,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  brandLogoCircle: {
    width: 30,
    height: 30,
    borderRadius: 9,
    backgroundColor: THEME.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandLogoText: {
    fontSize: 17,
    fontWeight: '700',
    color: THEME.ink,
    letterSpacing: -0.4,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  cmdTriggerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: THEME.bg,
    borderWidth: 1,
    borderColor: THEME.border,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 9,
  },
  cmdTriggerText: { fontSize: 12.5, color: THEME.inkSecondary, fontWeight: '500' },
  cmdKbdBadge: {
    backgroundColor: THEME.surface,
    borderWidth: 1,
    borderColor: THEME.border,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 5,
  },
  cmdKbdText: { fontSize: 10.5, fontWeight: '700', color: THEME.inkMuted },
  profileBadge: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: THEME.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: THEME.accentBorder,
  },
  profileText: {
    fontSize: 13,
    fontWeight: '700',
    color: THEME.accentText,
  },
  body: {
    flex: 1,
    backgroundColor: THEME.bg,
  },
  bottomNav: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    width: '100%',
    height: 66,
    backgroundColor: THEME.surface,
    borderTopWidth: 1,
    borderColor: THEME.border,
    marginHorizontal: 0,
    marginBottom: 0,
    paddingHorizontal: 8,
    paddingBottom: 4,
  },
  navTab: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 6,
  },
  navLabel: {
    fontSize: 10.5,
    fontWeight: '600',
    color: THEME.inkSubtle,
    letterSpacing: -0.2,
  },
  navLabelActive: {
    color: THEME.ink,
    fontWeight: '700',
  },
  centerFabWrapper: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: -22,
  },
  centerFab: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: THEME.primary,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3.5,
    borderColor: THEME.surface,
  },
});

import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Modal,
  ActivityIndicator,
} from 'react-native';
import { X, Play, Pause, RotateCcw, Check } from 'lucide-react';
import { getApiBaseUrl } from '../store/flowPlanStore';
import { THEME } from '../theme/tokens';

interface PomodoroTimerModalProps {
  visible: boolean;
  onClose: () => void;
  taskTitle?: string;
  taskId?: string;
  accessToken?: string;
  onSessionSaved?: (
    focusedMinutes: number,
    taskId?: string,
    startTime?: string,
    endTime?: string
  ) => void;
}

type TimerMode = 'FOCUS_25' | 'BREAK_5' | 'STOPWATCH';

export const PomodoroTimerModal: React.FC<PomodoroTimerModalProps> = ({
  visible,
  onClose,
  taskTitle = '집중 학습',
  taskId,
  accessToken,
  onSessionSaved,
}) => {
  const [mode, setMode] = useState<TimerMode>('FOCUS_25');
  const [secondsLeft, setSecondsLeft] = useState(25 * 60);
  const [stopwatchSeconds, setStopwatchSeconds] = useState(0);
  const [isRunning, setIsRunning] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [completeTaskOnFinish, setCompleteTaskOnFinish] = useState(true);

  const startTimeRef = useRef<Date | null>(null);

  useEffect(() => {
    setIsRunning(false);
    startTimeRef.current = null;
    if (mode === 'FOCUS_25') setSecondsLeft(25 * 60);
    else if (mode === 'BREAK_5') setSecondsLeft(5 * 60);
    else setStopwatchSeconds(0);
  }, [mode]);

  useEffect(() => {
    let interval: any = null;
    if (isRunning) {
      if (!startTimeRef.current) startTimeRef.current = new Date();
      interval = setInterval(() => {
        if (mode === 'STOPWATCH') {
          setStopwatchSeconds(prev => prev + 1);
        } else {
          setSecondsLeft(prev => {
            if (prev <= 1) {
              clearInterval(interval);
              setIsRunning(false);
              alert(
                mode === 'FOCUS_25'
                  ? '25분 집중 세션이 완료되었습니다.'
                  : '5분 휴식이 끝났습니다.'
              );
              return 0;
            }
            return prev - 1;
          });
        }
      }, 1000);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [isRunning, mode]);

  const handleReset = () => {
    setIsRunning(false);
    startTimeRef.current = null;
    if (mode === 'FOCUS_25') setSecondsLeft(25 * 60);
    else if (mode === 'BREAK_5') setSecondsLeft(5 * 60);
    else setStopwatchSeconds(0);
  };

  const handleSaveSession = async () => {
    if (isSaving) return;

    const focusedSeconds =
      mode === 'STOPWATCH'
        ? stopwatchSeconds
        : mode === 'FOCUS_25'
        ? 25 * 60 - secondsLeft
        : 5 * 60 - secondsLeft;

    const focusedMinutes = Math.max(1, Math.round(focusedSeconds / 60));
    const now = new Date();
    const start = startTimeRef.current || new Date(now.getTime() - focusedSeconds * 1000);

    setIsSaving(true);
    const apiBase = getApiBaseUrl();
    try {
      if (apiBase && accessToken) {
        await fetch(`${apiBase}/api/timer/session`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${accessToken}`,
          },
          body: JSON.stringify({
            task_id: taskId || null,
            focused_minutes: focusedMinutes,
            start_time: start.toISOString(),
            end_time: now.toISOString(),
            complete_task: completeTaskOnFinish,
          }),
        });
      }

      if (onSessionSaved) {
        onSessionSaved(
          focusedMinutes,
          completeTaskOnFinish ? taskId : undefined,
          start.toISOString(),
          now.toISOString()
        );
      }
      onClose();
    } catch {
      if (onSessionSaved) {
        onSessionSaved(
          focusedMinutes,
          completeTaskOnFinish ? taskId : undefined,
          start.toISOString(),
          now.toISOString()
        );
      }
      onClose();
    } finally {
      setIsSaving(false);
      handleReset();
    }
  };

  const displaySeconds = mode === 'STOPWATCH' ? stopwatchSeconds : secondsLeft;
  const mins = String(Math.floor(displaySeconds / 60)).padStart(2, '0');
  const secs = String(displaySeconds % 60).padStart(2, '0');

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.modalCard}>
          <View style={styles.modalHeader}>
            <View style={{ flex: 1 }}>
              <Text style={styles.modalTitle}>집중 타이머</Text>
              <Text style={styles.modalSubtitle} numberOfLines={1}>
                {taskTitle}
              </Text>
            </View>
            <TouchableOpacity style={styles.closeBtn} onPress={onClose} activeOpacity={0.7}>
              <X size={18} color={THEME.inkSecondary} strokeWidth={2} />
            </TouchableOpacity>
          </View>

          <View style={styles.modeRow}>
            {(
              [
                { key: 'FOCUS_25', label: '25분 집중' },
                { key: 'BREAK_5', label: '5분 휴식' },
                { key: 'STOPWATCH', label: '스톱워치' },
              ] as const
            ).map(item => (
              <TouchableOpacity
                key={item.key}
                style={[styles.modeBtn, mode === item.key && styles.modeBtnActive]}
                onPress={() => setMode(item.key)}
                activeOpacity={0.8}
              >
                <Text style={[styles.modeText, mode === item.key && styles.modeTextActive]}>
                  {item.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <View style={styles.clockFace}>
            <Text style={styles.clockDigits}>
              {mins}:{secs}
            </Text>
            <Text style={styles.clockStatus}>{isRunning ? '집중 진행 중' : '대기 중'}</Text>
          </View>

          <View style={styles.controlRow}>
            <TouchableOpacity style={styles.resetBtn} onPress={handleReset} activeOpacity={0.8}>
              <RotateCcw size={16} color={THEME.ink} strokeWidth={2} />
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.playBtn}
              onPress={() => setIsRunning(!isRunning)}
              activeOpacity={0.85}
            >
              {isRunning ? (
                <Pause size={18} color="#FFFFFF" strokeWidth={2} />
              ) : (
                <Play size={18} color="#FFFFFF" strokeWidth={2} />
              )}
              <Text style={styles.playBtnText}>{isRunning ? '일시정지' : '시작하기'}</Text>
            </TouchableOpacity>
          </View>

          {taskId && (
            <TouchableOpacity
              style={styles.checkRow}
              onPress={() => setCompleteTaskOnFinish(!completeTaskOnFinish)}
              activeOpacity={0.7}
            >
              <View style={[styles.checkbox, completeTaskOnFinish && styles.checkboxChecked]}>
                {completeTaskOnFinish && <Check size={12} color="#FFFFFF" strokeWidth={2.75} />}
              </View>
              <Text style={styles.checkLabel}>기록 저장 시 이 과제를 완료로 표시</Text>
            </TouchableOpacity>
          )}

          <TouchableOpacity
            style={styles.saveBtn}
            onPress={handleSaveSession}
            disabled={isSaving}
            activeOpacity={0.85}
          >
            {isSaving ? (
              <ActivityIndicator color={THEME.accentText} />
            ) : (
              <Text style={styles.saveBtnText}>집중 기록 저장하고 종료</Text>
            )}
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(24, 24, 27, 0.45)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalCard: {
    width: '100%',
    maxWidth: 400,
    backgroundColor: THEME.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: THEME.border,
    padding: 24,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 18,
  },
  modalTitle: { fontSize: 17, fontWeight: '700', color: THEME.ink },
  modalSubtitle: { fontSize: 13, color: THEME.inkSecondary, marginTop: 2 },
  closeBtn: { padding: 4 },
  modeRow: {
    flexDirection: 'row',
    backgroundColor: THEME.bg,
    borderWidth: 1,
    borderColor: THEME.border,
    borderRadius: 10,
    padding: 3,
    marginBottom: 22,
  },
  modeBtn: { flex: 1, paddingVertical: 8, borderRadius: 7, alignItems: 'center' },
  modeBtnActive: { backgroundColor: THEME.surface },
  modeText: { fontSize: 12.5, fontWeight: '600', color: THEME.inkMuted },
  modeTextActive: { color: THEME.ink, fontWeight: '700' },
  clockFace: {
    backgroundColor: THEME.bg,
    borderWidth: 1,
    borderColor: THEME.border,
    borderRadius: 16,
    paddingVertical: 32,
    alignItems: 'center',
    marginBottom: 20,
  },
  clockDigits: {
    fontSize: 48,
    fontWeight: '700',
    color: THEME.ink,
    letterSpacing: -1,
  },
  clockStatus: { fontSize: 12.5, color: THEME.inkMuted, marginTop: 6 },
  controlRow: { flexDirection: 'row', gap: 10, marginBottom: 16 },
  resetBtn: {
    width: 46,
    height: 46,
    borderRadius: 12,
    backgroundColor: THEME.bg,
    borderWidth: 1,
    borderColor: THEME.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  playBtn: {
    flex: 1,
    height: 46,
    borderRadius: 12,
    backgroundColor: THEME.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  playBtnText: { fontSize: 14, fontWeight: '600', color: '#FFFFFF' },
  checkRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 14 },
  checkbox: {
    width: 18,
    height: 18,
    borderRadius: 5,
    borderWidth: 1.5,
    borderColor: THEME.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxChecked: { backgroundColor: THEME.accent, borderColor: THEME.accent },
  checkLabel: { fontSize: 12.5, color: THEME.inkSecondary },
  saveBtn: {
    height: 44,
    borderRadius: 10,
    backgroundColor: THEME.accentSoft,
    borderWidth: 1,
    borderColor: THEME.accentBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveBtnText: { fontSize: 13.5, fontWeight: '700', color: THEME.accentText },
});

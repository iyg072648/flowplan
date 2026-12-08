import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Modal,
  ActivityIndicator,
} from 'react-native';
import { X, Play, Pause, RotateCcw, Check, Volume2, VolumeX, Headphones } from 'lucide-react';
import { getApiBaseUrl } from '../store/flowPlanStore';
import { ambientSoundEngine, AmbientSoundType } from '../utils/ambientSound';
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

type TimerMode = 'FOCUS_15' | 'FOCUS_25' | 'FOCUS_50' | 'BREAK_5' | 'STOPWATCH';

const MODE_SECONDS: Record<Exclude<TimerMode, 'STOPWATCH'>, number> = {
  FOCUS_15: 15 * 60,
  FOCUS_25: 25 * 60,
  FOCUS_50: 50 * 60,
  BREAK_5: 5 * 60,
};

const DEFAULT_DOC_TITLE = 'FlowPlan — 학습 플래너';

/**
 * 외부 음원 파일 없이 Web Audio API로 맑은 2음 종료 차임벨(C5 -> G5) 재생
 */
function playCompletionChime(): void {
  try {
    if (typeof window === 'undefined') return;
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    const notes = [523.25, 783.99]; // C5, G5
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const startAt = ctx.currentTime + idx * 0.22;
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, startAt);

      gain.gain.setValueAtTime(0.001, startAt);
      gain.gain.exponentialRampToValueAtTime(0.22, startAt + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, startAt + 0.65);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(startAt);
      osc.stop(startAt + 0.7);
    });
  } catch {
    // 브라우저 오디오 정책 차단 시 조용히 무시
  }
}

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
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [ambientType, setAmbientType] = useState<AmbientSoundType>('off');
  const [ambientVolume, setAmbientVolume] = useState<number>(0.25);
  const [isSaving, setIsSaving] = useState(false);
  const [completeTaskOnFinish, setCompleteTaskOnFinish] = useState(true);

  const handleSelectAmbient = (next: AmbientSoundType) => {
    setAmbientType(next);
    if (next === 'off') {
      ambientSoundEngine.stop();
    } else {
      ambientSoundEngine.play(next, ambientVolume);
    }
  };

  const handleAmbientVolume = (vol: number) => {
    setAmbientVolume(vol);
    ambientSoundEngine.setVolume(vol);
  };

  // 모달이 닫히거나 언마운트될 때 백색소음 자동 정지
  useEffect(() => {
    if (!visible) {
      ambientSoundEngine.stop();
      setAmbientType('off');
    }
    return () => {
      ambientSoundEngine.stop();
    };
  }, [visible]);

  const startTimeRef = useRef<Date | null>(null);
  const soundEnabledRef = useRef(soundEnabled);
  soundEnabledRef.current = soundEnabled;

  useEffect(() => {
    setIsRunning(false);
    startTimeRef.current = null;
    if (mode === 'STOPWATCH') {
      setStopwatchSeconds(0);
    } else {
      setSecondsLeft(MODE_SECONDS[mode]);
    }
  }, [mode]);

  // 타이머 틱 인터벌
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
              if (soundEnabledRef.current) {
                playCompletionChime();
              }
              const msg =
                mode === 'BREAK_5'
                  ? '5분 휴식이 끝났습니다. 다시 집중해 볼까요?'
                  : `${MODE_SECONDS[mode] / 60}분 집중 세션이 완료되었습니다!`;
              setTimeout(() => alert(msg), 120);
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

  // 브라우저 탭 제목 실시간 동기화 (백그라운드 탭에서도 남은 시간 확인 가능)
  const displaySeconds = mode === 'STOPWATCH' ? stopwatchSeconds : secondsLeft;
  const mins = String(Math.floor(displaySeconds / 60)).padStart(2, '0');
  const secs = String(displaySeconds % 60).padStart(2, '0');

  useEffect(() => {
    if (typeof document === 'undefined') return;
    if (visible && isRunning) {
      const statusLabel = mode === 'BREAK_5' ? '휴식 중' : '집중 중';
      document.title = `${mins}:${secs} · ${statusLabel} — FlowPlan`;
    } else {
      document.title = DEFAULT_DOC_TITLE;
    }
    return () => {
      document.title = DEFAULT_DOC_TITLE;
    };
  }, [visible, isRunning, mins, secs, mode]);

  const handleReset = () => {
    setIsRunning(false);
    startTimeRef.current = null;
    if (mode === 'STOPWATCH') setStopwatchSeconds(0);
    else setSecondsLeft(MODE_SECONDS[mode]);
  };

  const handleSaveSession = async () => {
    if (isSaving) return;

    const focusedSeconds =
      mode === 'STOPWATCH' ? stopwatchSeconds : MODE_SECONDS[mode] - secondsLeft;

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
            <View style={styles.headerActions}>
              <TouchableOpacity
                style={styles.iconBtn}
                onPress={() => {
                  const next = !soundEnabled;
                  setSoundEnabled(next);
                  if (next) playCompletionChime();
                }}
                activeOpacity={0.7}
              >
                {soundEnabled ? (
                  <Volume2 size={17} color={THEME.accent} strokeWidth={2} />
                ) : (
                  <VolumeX size={17} color={THEME.inkSubtle} strokeWidth={2} />
                )}
              </TouchableOpacity>
              <TouchableOpacity style={styles.iconBtn} onPress={onClose} activeOpacity={0.7}>
                <X size={18} color={THEME.inkSecondary} strokeWidth={2} />
              </TouchableOpacity>
            </View>
          </View>

          {/* 5가지 커스텀 프리셋 (15분 출퇴근 / 25분 기본 / 50분 실전 / 5분 휴식 / 스톱워치) */}
          <View style={styles.modeRow}>
            {(
              [
                { key: 'FOCUS_15', label: '15분' },
                { key: 'FOCUS_25', label: '25분' },
                { key: 'FOCUS_50', label: '50분' },
                { key: 'BREAK_5', label: '휴식' },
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
            <Text style={styles.clockStatus}>
              {isRunning
                ? '집중 진행 중 · 브라우저 탭에 실시간 표시됨'
                : soundEnabled
                ? '완료 시 차임벨 알림 켜짐'
                : '무음 모드'}
            </Text>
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

          {/* 백색소음(Ambient Sound) 믹서 */}
          <View style={styles.ambientBox}>
            <View style={styles.ambientHeader}>
              <View style={styles.ambientTitleRow}>
                <Headphones size={14} color={THEME.inkSecondary} strokeWidth={2} />
                <Text style={styles.ambientTitle}>집중 배경음 (Ambient)</Text>
              </View>
              {ambientType !== 'off' && (
                <View style={styles.volumeRow}>
                  {(
                    [
                      { v: 0.12, label: '약' },
                      { v: 0.25, label: '중' },
                      { v: 0.45, label: '강' },
                    ] as const
                  ).map(lv => (
                    <TouchableOpacity
                      key={lv.label}
                      style={[
                        styles.volChip,
                        ambientVolume === lv.v && styles.volChipActive,
                      ]}
                      onPress={() => handleAmbientVolume(lv.v)}
                      activeOpacity={0.75}
                    >
                      <Text
                        style={[
                          styles.volChipText,
                          ambientVolume === lv.v && styles.volChipTextActive,
                        ]}
                      >
                        {lv.label}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              )}
            </View>
            <View style={styles.ambientChipRow}>
              {(
                [
                  { key: 'off', label: '끄기' },
                  { key: 'rain', label: '빗소리' },
                  { key: 'library', label: '도서관' },
                  { key: 'cafe', label: '카페' },
                ] as const
              ).map(item => (
                <TouchableOpacity
                  key={item.key}
                  style={[
                    styles.ambientChip,
                    ambientType === item.key && styles.ambientChipActive,
                  ]}
                  onPress={() => handleSelectAmbient(item.key)}
                  activeOpacity={0.8}
                >
                  <Text
                    style={[
                      styles.ambientChipText,
                      ambientType === item.key && styles.ambientChipTextActive,
                    ]}
                  >
                    {item.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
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
    maxWidth: 410,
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
    marginBottom: 16,
  },
  modalTitle: { fontSize: 17, fontWeight: '700', color: THEME.ink },
  modalSubtitle: { fontSize: 13, color: THEME.inkSecondary, marginTop: 2 },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  iconBtn: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: THEME.bg,
    borderWidth: 1,
    borderColor: THEME.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modeRow: {
    flexDirection: 'row',
    backgroundColor: THEME.bg,
    borderWidth: 1,
    borderColor: THEME.border,
    borderRadius: 10,
    padding: 3,
    marginBottom: 20,
    gap: 2,
  },
  modeBtn: { flex: 1, paddingVertical: 8, borderRadius: 7, alignItems: 'center' },
  modeBtnActive: { backgroundColor: THEME.surface },
  modeText: { fontSize: 11.5, fontWeight: '600', color: THEME.inkMuted },
  modeTextActive: { color: THEME.ink, fontWeight: '700' },
  clockFace: {
    backgroundColor: THEME.bg,
    borderWidth: 1,
    borderColor: THEME.border,
    borderRadius: 16,
    paddingVertical: 30,
    alignItems: 'center',
    marginBottom: 20,
  },
  clockDigits: {
    fontSize: 48,
    fontWeight: '700',
    color: THEME.ink,
    letterSpacing: -1,
  },
  clockStatus: { fontSize: 12, color: THEME.inkMuted, marginTop: 6 },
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
  ambientBox: {
    backgroundColor: THEME.bg,
    borderWidth: 1,
    borderColor: THEME.border,
    borderRadius: 12,
    padding: 12,
    marginBottom: 14,
    gap: 10,
  },
  ambientHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  ambientTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  ambientTitle: { fontSize: 12, fontWeight: '700', color: THEME.inkSecondary },
  volumeRow: { flexDirection: 'row', gap: 4 },
  volChip: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
    backgroundColor: THEME.surface,
    borderWidth: 1,
    borderColor: THEME.border,
  },
  volChipActive: { backgroundColor: THEME.accent, borderColor: THEME.accent },
  volChipText: { fontSize: 10.5, fontWeight: '600', color: THEME.inkMuted },
  volChipTextActive: { color: '#FFFFFF' },
  ambientChipRow: { flexDirection: 'row', gap: 6 },
  ambientChip: {
    flex: 1,
    paddingVertical: 7,
    borderRadius: 8,
    backgroundColor: THEME.surface,
    borderWidth: 1,
    borderColor: THEME.border,
    alignItems: 'center',
  },
  ambientChipActive: {
    backgroundColor: THEME.accentSoft,
    borderColor: THEME.accentBorder,
  },
  ambientChipText: { fontSize: 12, fontWeight: '600', color: THEME.inkMuted },
  ambientChipTextActive: { color: THEME.accentText, fontWeight: '700' },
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

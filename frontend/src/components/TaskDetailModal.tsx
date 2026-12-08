import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  TouchableOpacity,
  Modal,
} from 'react-native';
import { X, Link as LinkIcon, ExternalLink, Repeat, FileText, Check } from 'lucide-react';
import { TaskItem, addDaysToDateStr, getTodayDateStr } from '../store/flowPlanStore';
import { THEME } from '../theme/tokens';

interface TaskDetailModalProps {
  visible: boolean;
  task: TaskItem | null;
  onClose: () => void;
  onSaveMeta: (taskId: string, memo: string, referenceUrl: string) => void;
  onCreateReviews: (task: TaskItem) => void;
}

export const TaskDetailModal: React.FC<TaskDetailModalProps> = ({
  visible,
  task,
  onClose,
  onSaveMeta,
  onCreateReviews,
}) => {
  const [memo, setMemo] = useState('');
  const [referenceUrl, setReferenceUrl] = useState('');

  useEffect(() => {
    if (task) {
      setMemo(task.memo || '');
      setReferenceUrl(task.referenceUrl || '');
    }
  }, [task]);

  if (!task) return null;

  const baseDate = task.scheduledDate >= getTodayDateStr() ? task.scheduledDate : getTodayDateStr();
  const r1 = addDaysToDateStr(baseDate, 1);
  const r3 = addDaysToDateStr(baseDate, 3);
  const r7 = addDaysToDateStr(baseDate, 7);

  const handleOpenLink = () => {
    const url = referenceUrl.trim();
    if (!url || typeof window === 'undefined') return;
    const target = /^https?:\/\//i.test(url) ? url : `https://${url}`;
    window.open(target, '_blank', 'noopener,noreferrer');
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <View style={styles.header}>
            <View style={{ flex: 1 }}>
              <View style={styles.goalRow}>
                <View style={[styles.dot, { backgroundColor: task.goalColor }]} />
                <Text style={styles.goalName}>{task.goalName}</Text>
                <Text style={styles.dateText}>· {task.scheduledDate}</Text>
              </View>
              <Text style={styles.title}>{task.title}</Text>
            </View>
            <TouchableOpacity style={styles.closeBtn} onPress={onClose} activeOpacity={0.7}>
              <X size={18} color={THEME.inkSecondary} strokeWidth={2} />
            </TouchableOpacity>
          </View>

          <View style={styles.fieldGroup}>
            <View style={styles.labelRow}>
              <FileText size={14} color={THEME.inkSecondary} strokeWidth={2} />
              <Text style={styles.label}>학습 메모 / 요약 노트</Text>
            </View>
            <TextInput
              style={styles.textArea}
              value={memo}
              onChangeText={setMemo}
              multiline
              numberOfLines={4}
              placeholder="핵심 개념, 오답 포인트, PDF 페이지 등을 적어두세요..."
              placeholderTextColor={THEME.inkSubtle}
            />
          </View>

          <View style={styles.fieldGroup}>
            <View style={styles.labelRow}>
              <LinkIcon size={14} color={THEME.inkSecondary} strokeWidth={2} />
              <Text style={styles.label}>참고 링크 (인강 · 논문 · 문서 URL)</Text>
            </View>
            <View style={styles.linkInputRow}>
              <TextInput
                style={styles.linkInput}
                value={referenceUrl}
                onChangeText={setReferenceUrl}
                placeholder="https://..."
                placeholderTextColor={THEME.inkSubtle}
              />
              {referenceUrl.trim().length > 0 && (
                <TouchableOpacity
                  style={styles.openLinkBtn}
                  onPress={handleOpenLink}
                  activeOpacity={0.8}
                >
                  <ExternalLink size={15} color={THEME.ink} strokeWidth={2} />
                </TouchableOpacity>
              )}
            </View>
          </View>

          {/* 에빙하우스 망각곡선 복습 주기 자동 생성 */}
          <View style={styles.reviewBox}>
            <View style={styles.reviewHeader}>
              <Repeat size={15} color={THEME.accent} strokeWidth={2} />
              <Text style={styles.reviewTitle}>에빙하우스 복습 주기 자동 생성</Text>
            </View>
            <Text style={styles.reviewDesc}>
              망각곡선에 따라 1일({r1.slice(5)}), 3일({r3.slice(5)}), 7일({r7.slice(5)}) 뒤 복습
              일정 3건을 캘린더에 자동 추가합니다.
            </Text>
            <TouchableOpacity
              style={[styles.reviewBtn, task.reviewCreated && styles.reviewBtnDone]}
              onPress={() => {
                onCreateReviews(task);
                alert(`1일(${r1}), 3일(${r3}), 7일(${r7}) 뒤 복습 일정 3개가 캘린더에 추가되었습니다.`);
              }}
              disabled={Boolean(task.reviewCreated)}
              activeOpacity={0.8}
            >
              <Check size={14} color={task.reviewCreated ? THEME.inkMuted : THEME.accentText} strokeWidth={2.2} />
              <Text
                style={[styles.reviewBtnText, task.reviewCreated && styles.reviewBtnTextDone]}
              >
                {task.reviewCreated ? '복습 일정 생성 완료됨' : '1·3·7일 뒤 복습 일정 추가'}
              </Text>
            </TouchableOpacity>
          </View>

          <View style={styles.footerRow}>
            <TouchableOpacity style={styles.cancelBtn} onPress={onClose} activeOpacity={0.8}>
              <Text style={styles.cancelBtnText}>닫기</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.saveBtn}
              onPress={() => {
                onSaveMeta(task.id, memo.trim(), referenceUrl.trim());
                onClose();
              }}
              activeOpacity={0.85}
            >
              <Text style={styles.saveBtnText}>메모 · 링크 저장</Text>
            </TouchableOpacity>
          </View>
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
  card: {
    width: '100%',
    maxWidth: 440,
    backgroundColor: THEME.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: THEME.border,
    padding: 22,
    gap: 16,
  },
  header: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  goalRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  goalName: { fontSize: 12, fontWeight: '600', color: THEME.inkSecondary },
  dateText: { fontSize: 12, color: THEME.inkMuted },
  title: { fontSize: 16.5, fontWeight: '700', color: THEME.ink },
  closeBtn: { padding: 4 },
  fieldGroup: { gap: 7 },
  labelRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  label: { fontSize: 12.5, fontWeight: '600', color: THEME.ink },
  textArea: {
    minHeight: 88,
    backgroundColor: THEME.bg,
    borderWidth: 1,
    borderColor: THEME.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13.5,
    color: THEME.ink,
    textAlignVertical: 'top',
  },
  linkInputRow: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  linkInput: {
    flex: 1,
    height: 42,
    backgroundColor: THEME.bg,
    borderWidth: 1,
    borderColor: THEME.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    fontSize: 13,
    color: THEME.ink,
  },
  openLinkBtn: {
    width: 42,
    height: 42,
    borderRadius: 10,
    backgroundColor: THEME.bg,
    borderWidth: 1,
    borderColor: THEME.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  reviewBox: {
    backgroundColor: THEME.accentSoft,
    borderWidth: 1,
    borderColor: THEME.accentBorder,
    borderRadius: 12,
    padding: 14,
    gap: 8,
  },
  reviewHeader: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  reviewTitle: { fontSize: 13, fontWeight: '700', color: THEME.accentText },
  reviewDesc: { fontSize: 12, color: THEME.accent, lineHeight: 17 },
  reviewBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: THEME.surface,
    borderWidth: 1,
    borderColor: THEME.accentBorder,
    borderRadius: 9,
    paddingVertical: 9,
  },
  reviewBtnDone: { backgroundColor: THEME.surfaceMuted, borderColor: THEME.border },
  reviewBtnText: { fontSize: 12.5, fontWeight: '700', color: THEME.accentText },
  reviewBtnTextDone: { color: THEME.inkMuted },
  footerRow: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8, marginTop: 2 },
  cancelBtn: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: THEME.bg,
    borderWidth: 1,
    borderColor: THEME.border,
  },
  cancelBtnText: { fontSize: 13, fontWeight: '600', color: THEME.inkSecondary },
  saveBtn: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 10,
    backgroundColor: THEME.primary,
  },
  saveBtnText: { fontSize: 13, fontWeight: '600', color: '#FFFFFF' },
});

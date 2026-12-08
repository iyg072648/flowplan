import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Modal } from 'react-native';
import { AlertTriangle, CalendarPlus, Archive, Zap, X } from 'lucide-react';
import { OverloadPreview, RescheduleMode } from '../store/flowPlanStore';
import { THEME } from '../theme/tokens';

interface OverloadResolutionModalProps {
  visible: boolean;
  preview: OverloadPreview | null;
  onSelectMode: (mode: RescheduleMode) => void;
  onClose: () => void;
}

export const OverloadResolutionModal: React.FC<OverloadResolutionModalProps> = ({
  visible,
  preview,
  onSelectMode,
  onClose,
}) => {
  if (!preview) return null;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <View style={styles.headerRow}>
            <View style={styles.warnBadge}>
              <AlertTriangle size={16} color={THEME.warnAccent} strokeWidth={2} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.title}>하루 학습량 과부하가 감지되었습니다</Text>
              <Text style={styles.subtitle}>
                그대로 재조정하면 하루 최대 {preview.peakDailyTasks}개 ({preview.peakDailyMinutes}
                분)가 몰립니다. 어떻게 조정할까요?
              </Text>
            </View>
            <TouchableOpacity style={styles.closeBtn} onPress={onClose} activeOpacity={0.7}>
              <X size={18} color={THEME.inkSecondary} strokeWidth={2} />
            </TouchableOpacity>
          </View>

          <View style={styles.optionList}>
            {/* 옵션 1: 마감일 연장 */}
            <TouchableOpacity
              style={[styles.optionCard, styles.optionCardRecommended]}
              onPress={() => onSelectMode('EXTEND_DEADLINE')}
              activeOpacity={0.8}
            >
              <View style={styles.optionIconGreen}>
                <CalendarPlus size={17} color={THEME.accent} strokeWidth={2} />
              </View>
              <View style={{ flex: 1 }}>
                <View style={styles.optionTitleRow}>
                  <Text style={styles.optionTitle}>
                    마감일을 {preview.suggestedExtendDays}일 여유 있게 연장
                  </Text>
                  <View style={styles.recPill}>
                    <Text style={styles.recPillText}>추천</Text>
                  </View>
                </View>
                <Text style={styles.optionDesc}>
                  마감일을 {preview.extendedEndDate}로 늦추고 하루 적정 분량으로 나눕니다.
                </Text>
              </View>
            </TouchableOpacity>

            {/* 옵션 2: 일부 단원 보류 */}
            <TouchableOpacity
              style={styles.optionCard}
              onPress={() => onSelectMode('DEFER_EXCESS')}
              activeOpacity={0.8}
            >
              <View style={styles.optionIconNeutral}>
                <Archive size={17} color={THEME.ink} strokeWidth={2} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.optionTitle}>
                  핵심만 남기고 {preview.deferrableCount}개 단원 보류
                </Text>
                <Text style={styles.optionDesc}>
                  현재 마감일을 유지하되 초과된 {preview.deferrableCount}개 과제는 마감 이후로 미룹니다.
                </Text>
              </View>
            </TouchableOpacity>

            {/* 옵션 3: 그대로 강제 배정 */}
            <TouchableOpacity
              style={styles.optionCard}
              onPress={() => onSelectMode('FORCE_FIT')}
              activeOpacity={0.8}
            >
              <View style={styles.optionIconNeutral}>
                <Zap size={17} color={THEME.inkSecondary} strokeWidth={2} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.optionTitle}>현재 기간 내에 모두 배정</Text>
                <Text style={styles.optionDesc}>
                  마감일({preview.currentEndDate}) 변경 없이 남은 날짜에 모두 밀어 넣습니다.
                </Text>
              </View>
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
    maxWidth: 430,
    backgroundColor: THEME.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: THEME.border,
    padding: 22,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    marginBottom: 18,
  },
  warnBadge: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: THEME.warnBg,
    borderWidth: 1,
    borderColor: THEME.warnBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { fontSize: 16, fontWeight: '700', color: THEME.ink, marginBottom: 4 },
  subtitle: { fontSize: 12.5, color: THEME.inkSecondary, lineHeight: 18 },
  closeBtn: { padding: 4 },
  optionList: { gap: 10 },
  optionCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    backgroundColor: THEME.bg,
    borderWidth: 1,
    borderColor: THEME.border,
    borderRadius: 12,
    padding: 14,
  },
  optionCardRecommended: {
    backgroundColor: THEME.accentSoft,
    borderColor: THEME.accentBorder,
  },
  optionIconGreen: {
    width: 34,
    height: 34,
    borderRadius: 9,
    backgroundColor: THEME.surface,
    borderWidth: 1,
    borderColor: THEME.accentBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionIconNeutral: {
    width: 34,
    height: 34,
    borderRadius: 9,
    backgroundColor: THEME.surface,
    borderWidth: 1,
    borderColor: THEME.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  optionTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 7, marginBottom: 3 },
  optionTitle: { fontSize: 13.5, fontWeight: '700', color: THEME.ink, marginBottom: 2 },
  recPill: {
    backgroundColor: THEME.accent,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 999,
  },
  recPillText: { fontSize: 10.5, fontWeight: '700', color: '#FFFFFF' },
  optionDesc: { fontSize: 12, color: THEME.inkSecondary, lineHeight: 17 },
});

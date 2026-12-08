import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';
import { BookOpen, ArrowRight, User, Target } from 'lucide-react';
import { getApiBaseUrl } from '../store/flowPlanStore';
import { THEME } from '../theme/tokens';

interface LoginScreenProps {
  onLoginSuccess: (payload: { token: string; nickname: string; targetExam: string }) => void;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({ onLoginSuccess }) => {
  const [nickname, setNickname] = useState('');
  const [targetExam, setTargetExam] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const handleStart = async () => {
    const trimmedName = nickname.trim();
    const trimmedGoal = targetExam.trim();

    if (!trimmedName) {
      setErrorMsg('사용하실 이름을 입력해 주세요.');
      return;
    }

    setErrorMsg('');
    setIsLoading(true);

    try {
      const apiBase = getApiBaseUrl();
      let accessToken = `fp_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;

      if (apiBase) {
        try {
          const response = await fetch(`${apiBase}/api/auth/kakao`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ provider_token: `user_${trimmedName}` }),
          });
          if (response.ok) {
            const data = await response.json();
            if (data?.access_token) {
              accessToken = data.access_token;
            }
          }
        } catch {
          // 서버 미연결 시 로컬 영속 세션으로 계속 진행
        }
      }

      onLoginSuccess({
        token: accessToken,
        nickname: trimmedName,
        targetExam: trimmedGoal || '나의 학습 목표',
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      {/* 상단 브랜드 마크 */}
      <View style={styles.headerBlock}>
        <View style={styles.brandRow}>
          <View style={styles.brandMark}>
            <BookOpen size={18} color="#FFFFFF" strokeWidth={2} />
          </View>
          <Text style={styles.brandName}>FlowPlan</Text>
        </View>

        <Text style={styles.headline}>오늘의 공부를{'\n'}차분하게 시작하세요</Text>
        <Text style={styles.subcopy}>
          공부할 분량을 날짜별로 나누고, 매일의 집중 기록을 한곳에 쌓아둡니다.
        </Text>
      </View>

      {/* 입력 폼 */}
      <View style={styles.formBlock}>
        <View style={styles.fieldGroup}>
          <Text style={styles.fieldLabel}>
            이름 또는 닉네임 <Text style={styles.requiredMark}>*</Text>
          </Text>
          <View style={styles.inputBox}>
            <User size={16} color={THEME.inkMuted} strokeWidth={1.75} />
            <TextInput
              style={styles.input}
              value={nickname}
              onChangeText={text => {
                setNickname(text);
                if (errorMsg) setErrorMsg('');
              }}
              placeholder="예: 민수"
              placeholderTextColor={THEME.inkSubtle}
            />
          </View>
        </View>

        <View style={styles.fieldGroup}>
          <Text style={styles.fieldLabel}>주요 학습 목표 (선택)</Text>
          <View style={styles.inputBox}>
            <Target size={16} color={THEME.inkMuted} strokeWidth={1.75} />
            <TextInput
              style={styles.input}
              value={targetExam}
              onChangeText={setTargetExam}
              placeholder="예: 정보처리기사 실기, 토익 900점"
              placeholderTextColor={THEME.inkSubtle}
            />
          </View>
        </View>

        {errorMsg ? <Text style={styles.errorText}>{errorMsg}</Text> : null}
      </View>

      {/* 하단 액션 */}
      <View style={styles.footerBlock}>
        <TouchableOpacity
          style={styles.submitButton}
          onPress={handleStart}
          disabled={isLoading}
          activeOpacity={0.85}
        >
          {isLoading ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <View style={styles.submitButtonInner}>
              <Text style={styles.submitButtonText}>플래너 시작하기</Text>
              <ArrowRight size={17} color="#FFFFFF" strokeWidth={2} />
            </View>
          )}
        </TouchableOpacity>

        <Text style={styles.footnote}>
          모든 목표와 학습 기록은 브라우저에 자동 저장됩니다.
        </Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: THEME.surface,
    justifyContent: 'space-between',
    paddingHorizontal: 32,
    paddingVertical: 44,
  },
  headerBlock: {
    marginTop: 4,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 28,
  },
  brandMark: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: THEME.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandName: {
    fontSize: 17,
    fontWeight: '700',
    color: THEME.ink,
    letterSpacing: -0.3,
  },
  headline: {
    fontSize: 26,
    fontWeight: '700',
    color: THEME.ink,
    lineHeight: 35,
    letterSpacing: -0.6,
    marginBottom: 10,
  },
  subcopy: {
    fontSize: 14,
    color: THEME.inkSecondary,
    lineHeight: 21,
  },
  formBlock: {
    gap: 18,
    marginVertical: 28,
  },
  fieldGroup: {
    gap: 8,
  },
  fieldLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: THEME.ink,
  },
  requiredMark: {
    color: THEME.warnAccent,
  },
  inputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    height: 46,
    backgroundColor: THEME.bg,
    borderWidth: 1,
    borderColor: THEME.border,
    borderRadius: 12,
    paddingHorizontal: 14,
  },
  input: {
    flex: 1,
    fontSize: 14,
    color: THEME.ink,
    height: '100%',
  },
  errorText: {
    fontSize: 12.5,
    color: THEME.dangerText,
    fontWeight: '600',
  },
  footerBlock: {
    gap: 14,
  },
  submitButton: {
    width: '100%',
    height: 48,
    backgroundColor: THEME.primary,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  submitButtonInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  submitButtonText: {
    fontSize: 14.5,
    fontWeight: '600',
    color: '#FFFFFF',
    letterSpacing: -0.2,
  },
  footnote: {
    fontSize: 12,
    color: THEME.inkMuted,
    textAlign: 'center',
  },
});

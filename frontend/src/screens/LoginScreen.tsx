import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';
import { getApiBaseUrl } from '../store/flowPlanStore';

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
      setErrorMsg('사용하실 닉네임을 입력해 주세요.');
      return;
    }

    setErrorMsg('');
    setIsLoading(true);

    try {
      const apiBase = getApiBaseUrl();
      let accessToken = `fp_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;

      // 백엔드 서버가 구성된 경우 서버 인증과 동기화 시도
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
          // 서버 미연결 시 로컬 세션 토큰으로 계속 진행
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
      {/* 상단 브랜딩 영역 */}
      <View style={styles.brandSection}>
        <View style={styles.logoCircle}>
          <Text style={styles.logoIcon}>✦</Text>
        </View>
        <Text style={styles.logoText}>FlowPlan</Text>
        <Text style={styles.tagline}>
          학습 범위를 일별 일정으로 나누고{'\n'}끝까지 완주하는 스마트 플래너
        </Text>
      </View>

      {/* 입력 폼 영역 */}
      <View style={styles.formSection}>
        <View style={styles.inputGroup}>
          <Text style={styles.label}>
            닉네임 <Text style={styles.required}>*</Text>
          </Text>
          <TextInput
            style={styles.input}
            value={nickname}
            onChangeText={text => {
              setNickname(text);
              if (errorMsg) setErrorMsg('');
            }}
            placeholder="예: 민수"
            placeholderTextColor="#94A3B8"
          />
        </View>

        <View style={styles.inputGroup}>
          <Text style={styles.label}>핵심 학습 목표 (선택)</Text>
          <TextInput
            style={styles.input}
            value={targetExam}
            onChangeText={setTargetExam}
            placeholder="예: 정보처리기사 합격, 토익 900점"
            placeholderTextColor="#94A3B8"
          />
        </View>

        {errorMsg ? <Text style={styles.errorText}>{errorMsg}</Text> : null}
      </View>

      {/* 하단 시작 버튼 */}
      <View style={styles.actionSection}>
        <TouchableOpacity
          style={styles.startButton}
          onPress={handleStart}
          disabled={isLoading}
          activeOpacity={0.85}
        >
          {isLoading ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={styles.startButtonText}>FlowPlan 시작하기 ➔</Text>
          )}
        </TouchableOpacity>

        <Text style={styles.termsText}>
          입력한 목표와 학습 기록은 기기에 안전하게 자동 저장됩니다.
        </Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    justifyContent: 'space-between',
    paddingHorizontal: 28,
    paddingVertical: 48,
  },
  brandSection: {
    alignItems: 'center',
    marginTop: 12,
  },
  logoCircle: {
    width: 56,
    height: 56,
    borderRadius: 18,
    backgroundColor: '#4F46E5',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
    shadowColor: '#4F46E5',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.28,
    shadowRadius: 12,
    elevation: 4,
  },
  logoIcon: {
    color: '#FFFFFF',
    fontSize: 26,
    fontWeight: '900',
  },
  logoText: {
    fontSize: 34,
    fontWeight: '800',
    color: '#0F172A',
    letterSpacing: -0.8,
    marginBottom: 8,
  },
  tagline: {
    fontSize: 14,
    color: '#64748B',
    textAlign: 'center',
    lineHeight: 21,
  },
  formSection: {
    width: '100%',
    gap: 16,
  },
  inputGroup: {
    width: '100%',
  },
  label: {
    fontSize: 13,
    fontWeight: '700',
    color: '#334155',
    marginBottom: 8,
  },
  required: {
    color: '#EF4444',
  },
  input: {
    width: '100%',
    height: 48,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 14,
    paddingHorizontal: 14,
    fontSize: 14,
    color: '#0F172A',
  },
  errorText: {
    fontSize: 12.5,
    color: '#EF4444',
    fontWeight: '600',
  },
  actionSection: {
    width: '100%',
    alignItems: 'center',
  },
  startButton: {
    width: '100%',
    height: 52,
    backgroundColor: '#4F46E5',
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 14,
    shadowColor: '#4F46E5',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.25,
    shadowRadius: 12,
    elevation: 4,
  },
  startButtonText: {
    fontSize: 15.5,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  termsText: {
    fontSize: 12,
    color: '#94A3B8',
    textAlign: 'center',
    lineHeight: 18,
  },
});

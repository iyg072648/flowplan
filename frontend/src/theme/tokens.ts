export const THEME = {
  // Warm Editorial Paper Palette (Non-AI, Calm Study Aesthetic)
  bg: '#F7F6F3',          // 따뜻한 종이 톤 캔버스
  surface: '#FFFFFF',     // 순백 카드 서피스
  surfaceMuted: '#F3F2EE',// 미세한 음영 서피스
  border: '#E7E5E4',      // 정교한 1px 헤어라인 보더
  borderStrong: '#D6D3D1',

  ink: '#18181B',         // 딥 차콜 주 텍스트
  inkSecondary: '#52525B',// 보조 본문
  inkMuted: '#71717A',    // 캡션/힌트
  inkSubtle: '#A1A1AA',

  // Brand Accent: Deep Forest & Charcoal
  primary: '#18181B',     // 절제된 차콜 블랙 버튼
  primaryHover: '#27272A',
  accent: '#14532D',      // 딥 포레스트 그린 (집중/완료/브랜드 포인트)
  accentSoft: '#ECFDF5',  // 은은한 세이지 틴트
  accentBorder: '#BBF7D0',
  accentText: '#166534',

  // Semantic
  warnBg: '#FFF7ED',
  warnBorder: '#FED7AA',
  warnText: '#9A3412',
  warnAccent: '#C2410C',

  dangerBg: '#FEF2F2',
  dangerText: '#B91C1C',

  radius: {
    sm: 8,
    md: 12,
    lg: 16,
    xl: 20,
    full: 999,
  },
} as const;

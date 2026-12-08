# 🚩 FlowPlan Feature Flag, A/B 테스트 및 Canary 롤아웃 운영 리포트

## 1. Feature Flag 설계 및 토글 제어 (4종)

환경 변수(`FF_*` / `VITE_FF_*`), 대상 사용자 Allowlist, 결정적 해시(FNV-1a) 롤아웃 비율, 사용자 로컬 토글 우선순위로 기능을 제어합니다.

| Flag Key | 환경변수 (Backend / Frontend) | 제어 기능 | Allowlist 대상 |
| :--- | :--- | :--- | :--- |
| `pomodoro_timer` | `FF_POMODORO_TIMER` / `VITE_FF_POMODORO_TIMER` | 홈 포커스 카드 및 과제별 뽀모도로 집중 타이머 | `admin`, `beta_tester` |
| `smart_reschedule` | `FF_SMART_RESCHEDULE` / `VITE_FF_SMART_RESCHEDULE` | 밀린 일정 감지 배너 및 자동 재조정 | `admin`, `beta_tester` |
| `weekly_streak_widget` | `FF_WEEKLY_STREAK_WIDGET` / `VITE_FF_WEEKLY_STREAK_WIDGET` | 이번 주 집중 현황 & 연속 학습 스트릭 위젯 | `admin`, `beta_tester` |
| `study_guide_card` | `FF_STUDY_GUIDE_CARD` / `VITE_FF_STUDY_GUIDE_CARD` | 맞춤형 학습 가이드 카드 | `admin`, `beta_tester` |

- **백엔드 구현**: `backend/src/services/featureFlagService.ts`, `backend/src/controllers/featureFlagController.ts`, `backend/src/routes/featureFlagRoutes.ts`
- **프론트엔드 구현**: `frontend/src/utils/featureFlags.ts`, `frontend/src/screens/HomeScreen.tsx`, `frontend/src/screens/MyPageScreen.tsx`

---

## 2. A/B 테스트 설계 (`hero_cta_experiment_v1`)

- **실험 목표**: 홈 대시보드 메인 CTA 버튼의 카피 및 컬러 변화가 뽀모도로 집중 시작 전환율에 미치는 영향 측정
- **Variant 구성 (50:50 결정적 해시 할당)**:
  - **Variant A (Control)**: `"뽀모도로 시작"` (차콜 버튼 `#18181B`)
  - **Variant B (Treatment)**: `"25분 바로 집중하기"` (딥 포레스트 그린 버튼 `#14532D`)
- **할당 일관성 보장**: `FNV-1a(experimentId + ":" + userId) % 100` 버킷팅을 사용하여 동일 사용자는 새로고침/재접속 시에도 항상 동일 Variant에 고정 할당됩니다.
- **이벤트 추적**:
  - `exposure`: 홈 대시보드 진입 시 최초 1회 자동 기록
  - `conversion`: CTA 버튼 클릭 시 기록 (`localStorage` + `POST /api/flags/events`)
  - 마이페이지의 **Feature Flag & A/B 테스트 현황** 및 `GET /api/flags/experiments` 엔드포인트에서 실시간 집계 확인 가능

---

## 3. Canary 1% → 10% → 50% → 100% 롤아웃 & 자동 롤백 검증

- **롤아웃 정책 설정**: `deploy/canary-rollout.yaml`
- **롤아웃/자동 롤백 엔진**: `backend/src/services/canaryRolloutService.ts`
- **자동 검증 워크플로우**: `.github/workflows/canary-rollout.yml`

### 검증 시나리오
1. **정상 점진적 롤아웃**: 실제 Docker 컨테이너 `/health` 프로브 응답(`HTTP 200`, 에러율 ≤ 1.0%, P95 ≤ 1000ms)을 단계별로 확인하며 `1% → 10% → 50% → 100%` 완료.
2. **장애 주입 자동 롤백**: `10%` 또는 `50%` 단계에서 `HTTP 503` 또는 에러율 임계치 초과(`> 1.0%`) 감지 시 즉시 `Canary 0% / Stable 100%`로 자동 롤백하고 롤백 사유를 리포트에 기록.

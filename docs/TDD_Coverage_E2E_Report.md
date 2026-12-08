# 🧪 FlowPlan Jest 80%+ 커버리지 · TDD · 레거시 리팩토링 · Playwright E2E 리포트

## 1. Jest 단위 테스트 커버리지 (임계치 80% 강제)

`backend/jest.config.js`에 글로벌 커버리지 임계치(`branches/functions/lines/statements >= 80%`)를 적용하고 CI(`.github/workflows/test-coverage-e2e.yml`)에서 매 Push/PR마다 자동 검증합니다.

| 지표 | 임계치 | 달성률 | 판정 |
| :--- | :---: | :---: | :---: |
| **Statements** | 80% | **98.56%** | ✅ PASS |
| **Branches** | 80% | **81.65%** | ✅ PASS |
| **Functions** | 80% | **98.18%** | ✅ PASS |
| **Lines** | 80% | **98.77%** | ✅ PASS |

---

## 2. TDD (Red → Green → Refactor) 핵심 기능 5종 구현

- **대상 모듈**: `backend/src/services/studyPlanDomain.ts`
- **테스트 파일**: `backend/src/services/studyPlanDomain.jest.test.ts` (15개 케이스)

| # | 핵심 기능 | Red (실패 테스트) | Green (최소 구현) | Refactor (구조 개선) |
| :-: | :--- | :---: | :---: | :---: |
| 1 | `calculateDdayStatus` (목표 D-Day & 긴급도 판별) | 5건 FAIL 확인 | 구현 후 PASS | `parseUtcDate`, `diffDays` 공통 유틸 추출 |
| 2 | `calculateDailyStudyStreak` (현재·최장 연속 학습일) | 3건 FAIL 확인 | 구현 후 PASS | `shiftDate` 날짜 이동 헬퍼 분리 |
| 3 | `calculateGoalRiskScore` (지연 위험도 0~100점) | 4건 FAIL 확인 | 구현 후 PASS | 경계값(0분/0일) 방어 및 가독성 정리 |
| 4 | `detectOverloadedDays` (일일 상한 초과일 탐지) | 1건 FAIL 확인 | 구현 후 PASS | 완료 과제 필터링 및 날짜 정렬 파이프라인화 |
| 5 | `recommendNextFocusTask` (최적 다음 집중 과제 추천) | 2건 FAIL 확인 | 구현 후 PASS | 불변 배열 정렬 및 점수 계산 함수 분리 |

---

## 3. 레거시 코드 테스트 보강 & 리팩토링 안정성 검증

- **테스트 파일**: `backend/src/services/legacyRefactor.jest.test.ts`
- **리팩토링 대상 1 (`backend/src/middlewares/authMiddleware.ts`)**:
  - `extractBearerToken()` 순수 헬퍼 분리, 공백만 있는 `"Bearer   "` 토큰 방어 강화 → 100% 커버리지 및 회귀 없음 검증.
- **리팩토링 대상 2 (`backend/src/utils/ocrParser.ts`)**:
  - 정규식 상수(`HEADER_EXCLUSION_REGEX`, `TRAILING_DOTS_PAGE_REGEX`, `TRAILING_PAGE_NUM_REGEX`) 분리 및 `cleanChapterLine()` 함수화 → 100% Statements/Functions/Lines 커버리지 및 회귀 없음 검증.

---

## 4. Playwright E2E 시나리오 & 실패 시 스크린샷 아티팩트

- **설정 파일**: `frontend/playwright.config.ts` (`screenshot: 'only-on-failure'`, `trace: 'retain-on-failure'`)
- **E2E 시나리오**: `frontend/e2e/flowplan.spec.ts`
  - 로그인(닉네임·목표 입력) → 홈 대시보드 진입 → 새 목표 생성 & 일정 자동 분배 → 캘린더 등록 및 과제 완료 토글 → 통계 화면 달성률(50%) 반영까지 전 구간 검증.
- **CI 아티팩트**: `.github/workflows/test-coverage-e2e.yml`에서 `if: always()` 조건으로 `playwright-report/` 및 `test-results/`(실패 스크린샷) 자동 업로드.

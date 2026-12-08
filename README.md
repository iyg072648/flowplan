# FlowPlan — AI 기반 적응형 스터디 플래너

[![License: MIT](https://img.shields.io/badge/License-MIT-14532D.svg)](./LICENSE)
[![Live Demo](https://img.shields.io/badge/Live-GitHub%20Pages-18181B.svg)](https://iyg072648.github.io/flowplan/)
[![CI/CD](https://github.com/iyg072648/flowplan/actions/workflows/ci-cd.yml/badge.svg)](https://github.com/iyg072648/flowplan/actions/workflows/ci-cd.yml)
[![Jest Coverage & E2E](https://github.com/iyg072648/flowplan/actions/workflows/test-coverage-e2e.yml/badge.svg)](https://github.com/iyg072648/flowplan/actions/workflows/test-coverage-e2e.yml)

**FlowPlan**은 방대한 학습 분량을 목표 기간에 맞춰 일별 과제로 자동 분할하고, 학습이 밀렸을 때 남은 기간에 맞게 동적으로 재조정(Adaptive Rescheduling)해 주는 오픈소스 스터디 플래너입니다.

- **라이브 웹 앱**: https://iyg072648.github.io/flowplan/
- **패키지 레지스트리 (npm & Docker GHCR)**: https://github.com/iyg072648/flowplan/packages

---

## 주요 기능

1. **목표 생성 & 자동 일정 분배**
   - 교재 목차(OCR 텍스트 추출 및 직접 입력)를 시작일~마감일 사이에 균등/AI 기반으로 자동 분할해 캘린더에 등록합니다.
2. **동적 일정 재조정 (Adaptive Rescheduling)**
   - 미완료된 과거 과제를 감지하여 남은 가용 날짜에 부하를 고려해 자동 재배치합니다.
3. **뽀모도로 집중 타이머 & 학습 통계**
   - 25분 집중·5분 휴식·스톱워치 모드를 지원하며, 누적 집중 시간과 목표별 달성률을 주간/월간 차트로 시각화합니다.
4. **Feature Flag & A/B 테스트 실험 체계**
   - 4종의 Feature Flag(환경변수·대상 사용자 Allowlist·실시간 토글)와 결정적 해시 기반 A/B 테스트(`hero_cta_experiment_v1`) 및 이벤트 추적을 지원합니다.
5. **완전 자동화된 DevOps 파이프라인**
   - GitHub Pages 프로덕션/PR 프리뷰 배포, GitHub Packages npm 배포(`1.0.0 → 1.0.1`), GHCR Docker 이미지 빌드/푸시, GCP Cloud Run 배포, Canary `1%→10%→50%→100%` 자동 롤백, Dependabot 정책, `npm audit`/Snyk 보안 스캔, Jest 80%+ 커버리지 및 Playwright E2E CI를 제공합니다.

---

## 기술 스택

| 영역 | 기술 |
| :--- | :--- |
| **Frontend** | React 18, TypeScript, Vite, React Native Web, Lucide Icons, Pretendard |
| **Backend** | Node.js 20, Express 5, TypeScript, MySQL 2, JWT, OpenAI API, Google Cloud Vision |
| **Testing** | Jest (`ts-jest`, 80%+ 커버리지 임계치), Node Test Runner, Playwright E2E |
| **DevOps & Security** | GitHub Actions, Docker (Multi-stage), GHCR, GitHub Packages, GitHub Pages, GCP Cloud Run, Dependabot, npm audit/Snyk |

---

## 빠른 시작 (Quick Start)

### 1. 저장소 클론
```bash
git clone https://github.com/iyg072648/flowplan.git
cd flowplan
```

### 2. 프론트엔드 실행
```bash
cd frontend
npm install
npm run dev
# http://localhost:3000 접속
```

### 3. 백엔드 실행
```bash
cd backend
npm install
npm run build
npm start
# http://localhost:5000/health 확인
```

### 4. Docker Compose로 한 번에 실행
```bash
docker compose up -d
# Backend: http://localhost:5000/health
```

---

## 테스트 실행

```bash
# 백엔드 Jest 단위 테스트 + 80% 이상 커버리지 검증
cd backend
npm run test:coverage

# 프론트엔드 Playwright E2E 테스트 (실패 시 스크린샷 자동 저장)
cd ../frontend
npm run build
npm run test:e2e
```

---

## 프로젝트 구조

```text
flowplan/
├── .github/                  # CI/CD, Pages/PR 프리뷰, Docker, Canary, 보안 스캔, Dependabot
├── backend/                  # Express + TypeScript API 서버, Jest 단위/통합 테스트, Dockerfile
├── frontend/                 # React + Vite 웹 앱, 디자인 토큰, Feature Flag, Playwright E2E
├── deploy/                   # GCP Cloud Run 스펙, Monitoring 정책, Canary 롤아웃 정책
├── docs/                     # 아키텍처, 배포 전략, TDD/E2E 리포트, OSS 라이선스·Inner Source 로드맵
├── CODE_OF_CONDUCT.md        # 오픈소스 행동 강령 (Contributor Covenant v2.1)
├── CONTRIBUTING.md           # 기여 가이드라인
├── LICENSE                   # MIT License
└── docker-compose.yml        # 로컬 MySQL + Backend 컨테이너 구성
```

---

## 핵심 문서

- [기여 가이드라인 (CONTRIBUTING.md)](./CONTRIBUTING.md)
- [행동 강령 (CODE_OF_CONDUCT.md)](./CODE_OF_CONDUCT.md)
- [OSS 라이선스 비교 분석 & AI 기반 Inner Source 도입 로드맵](./docs/OSS_License_Analysis_and_InnerSource_Roadmap.md)
- [10명 LLM 페르소나 피드백 · 2주 A/B 테스트 · Pivot/Persevere 결정 기록](./docs/Experiment_Pivot_Persevere_Decision.md)
- [Docker 기반 배포 파이프라인 전략](./docs/Docker_Deployment_Strategy.md)
- [Feature Flag · A/B 테스트 · Canary 롤아웃 리포트](./docs/Feature_Flags_AB_Canary_Report.md)
- [Jest 80%+ 커버리지 · TDD · Playwright E2E 리포트](./docs/TDD_Coverage_E2E_Report.md)
- [Getting Started Wiki](./docs/wiki/Getting-Started.md) · [Development Guide](./docs/wiki/Development-Guide.md) · [Troubleshooting](./docs/wiki/Troubleshooting.md)

---

## AI 활용 명시 (AI Attribution)

본 프로젝트는 개발 및 실험 과정에서 생성형 AI(LLM)를 보조 도구로 활용했으며, 모든 코드는 개발자의 검토와 CI 자동 검증(Jest 80%+ 커버리지, Playwright E2E, 보안 스캔)을 거쳐 반영되었습니다.

| 활용 영역 | 활용 내용 | 관련 산출물 |
| :--- | :--- | :--- |
| **개발 · 테스트 보조** | 기능 구현, UI 리팩토링, Jest 단위 테스트 및 Playwright E2E 작성 보조 | `backend/`, `frontend/` |
| **AI 프롬프트 설계** | 학습 분량 자동 분할용 프롬프트 엔지니어링 | [`docs/AI_Prompt_Strategy.md`](./docs/AI_Prompt_Strategy.md) |
| **페르소나 실험** | 서로 다른 학습 패턴을 가진 10명 LLM 페르소나 시나리오 평가 | [`experiments/personas.json`](./experiments/personas.json) |
| **Inner Source 정책** | 조직 내 AI 보조 코드의 출처 표기·라이선스·보안 가이드라인 반영 | [`docs/OSS_License_Analysis_and_InnerSource_Roadmap.md`](./docs/OSS_License_Analysis_and_InnerSource_Roadmap.md) |

---

## 라이선스

이 프로젝트는 **[MIT License](./LICENSE)** 하에 배포됩니다. 누구나 자유롭게 사용, 수정, 배포할 수 있습니다.

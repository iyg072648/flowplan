# 🐳 FlowPlan Docker 기반 배포 파이프라인 전략

## 1. 전체 아키텍처 개요

FlowPlan은 프론트엔드(GitHub Pages)와 백엔드(Docker 컨테이너 기반 서버리스 GCP Cloud Run)를 분리하여 독립적이고 안정적인 CI/CD 배포 파이프라인을 운영합니다.

```mermaid
flowchart LR
    DEV["개발자 Push / PR"] --> CI["CI 파이프라인\n(TypeScript 빌드 + 29개 테스트)"]
    CI -->|"PR 생성"| PR_PREV["GitHub Pages\nPR 프리뷰 배포\n(/pr-preview/pr-N/)"]
    CI -->|"main 머지 / v* 태그"| FE_PROD["GitHub Pages\n프론트엔드 프로덕션 배포"]
    CI -->|"main 머지 / v* 태그"| DOCKER["Docker 멀티스테이지 빌드\n+ 컨테이너 /health 검증"]
    DOCKER --> GHCR["GHCR 이미지 푸시\nghcr.io/iyg072648/flowplan-backend"]
    GHCR --> CLOUDRUN["GCP Cloud Run\n서버리스 컨테이너 자동 배포\n(Blue-Green 트래픽 전환)"]
    CLOUDRUN --> MONITOR["업타임 & 헬스체크 모니터링\n(Startup/Liveness Probe + Cron 감시)"]
    FE_PROD --> MONITOR
    MONITOR -->|"장애 감지"| ALERT["GitHub Issue 자동 알림\n(monitoring 라벨)"]
```

---

## 2. Docker 이미지 최적화 및 보안 전략 (`backend/Dockerfile`)

| 전략 항목 | 적용 내용 | 기대 효과 |
| :--- | :--- | :--- |
| **멀티스테이지 빌드** | `builder` 단계에서 TypeScript 컴파일 후 `runner` 단계로 `dist/`와 프로덕션 의존성(`--omit=dev`)만 복사 | devDependencies 및 소스코드 제외로 이미지 크기 최소화 |
| **경량 베이스 이미지** | `node:20-alpine` 사용 | 공격 표면 축소 및 빠른 콜드 스타트(Cloud Run 최적화) |
| **최소 권한 원칙 (Non-Root)** | `USER node`로 비루트 계정 실행 | 컨테이너 탈출 시 호스트 권한 상승 위험 차단 |
| **빌드 캐시 최적화** | `package.json` 먼저 복사 + GitHub Actions Buildx 캐시(`type=gha`) | 의존성 미변경 시 빌드 시간 단축 |
| **컨테이너 헬스체크** | `HEALTHCHECK` (`GET /health`, 30s 주기, 타임아웃 5s) | 비정상 컨테이너 자동 감지 및 재시작 |

---

## 3. 이미지 태깅 및 환경 분리 전략

| 트리거 / 환경 | 생성 태그 | 배포 대상 | 비고 |
| :--- | :--- | :--- | :--- |
| **Pull Request** | 로컬 검증 전용 (`flowplan-backend:verify`) | 푸시 생략 | 빌드 및 `/health` 기동 검증만 수행 |
| **`main` 브랜치 Push** | `latest`, `sha-<7자리>` | Staging / Production (Cloud Run) | 최신 통합 버전 자동 배포 |
| **릴리스 태그 (`v1.0.1`)** | `1.0.1`, `1.0`, `latest`, `sha-<7자리>` | Production + GitHub Packages | 불변(Immutable) 버전 태그로 롤백 보장 |

---

## 4. 무중단 배포 및 롤백 전략 (GCP Cloud Run)

1. **트래픽 분리 기반 무중단 배포 (Revision & Blue-Green)**
   - Cloud Run은 매 배포마다 새로운 불변 **Revision**을 생성합니다.
   - 신규 Revision은 `startupProbe` (`/health`)를 통과해야만 트래픽을 수신합니다.
   - 필요 시 `--no-traffic` 옵션으로 카나리(Canary) 배포 후 `gcloud run services update-traffic --to-revisions=NEW=10,OLD=90` 방식으로 점진적 트래픽 전환이 가능합니다.
2. **즉각 롤백 (Zero-Downtime Rollback)**
   - 배포 후 스모크 테스트(`/health` HTTP 200) 실패 또는 에러율 급증 시, 직전 정상 Revision으로 트래픽을 100% 즉시 되돌립니다:
     ```bash
     gcloud run services update-traffic flowplan-backend \
       --region asia-northeast3 \
       --to-revisions <PREVIOUS_HEALTHY_REVISION>=100
     ```
3. **오토스케일링 및 비용 최적화**
   - `minScale: 0` ~ `maxScale: 5`, 동시성(`containerConcurrency: 80`) 설정으로 유휴 시간 비용 최소화 및 트래픽 급증 대응.

---

## 5. 헬스체크 및 모니터링 체계

1. **애플리케이션 레벨**: `GET /health` 엔드포인트 (`200 OK`, `{ "status": "ok", "timestamp": "..." }`)
2. **컨테이너/플랫폼 레벨 (`deploy/cloud-run-service.yaml`)**:
   - `startupProbe`: 컨테이너 기동 후 3초 간격으로 `/health` 검증 (최대 5회 실패 시 기동 중단)
   - `livenessProbe`: 30초 간격으로 생존 여부 지속 확인
3. **외부 업타임 모니터링 (`.github/workflows/uptime-monitor.yml` & `deploy/monitoring-alert-policy.json`)**:
   - 매 6시간 주기(Cron) 및 배포 직후 프론트엔드 라이브 URL과 백엔드 `/health` 응답 코드 및 지연시간(ms) 측정
   - 비정상 응답 감지 시 `monitoring` 라벨이 부착된 장애 알림 GitHub 이슈 자동 생성/업데이트

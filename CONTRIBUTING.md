# FlowPlan 기여 가이드라인 (Contributing Guide)

FlowPlan 오픈소스 프로젝트에 관심을 가져주셔서 감사합니다! 버그 제보, 문서 개선, 신규 기능 제안, 코드 기여 등 모든 형태의 참여를 환영합니다.

기여에 앞서 반드시 [행동 강령 (CODE_OF_CONDUCT.md)](./CODE_OF_CONDUCT.md)을 확인해 주세요.

---

## 1. 기여 방법

### 버그 제보 및 기능 제안
- 이슈를 등록하기 전에 기존 [Issues](https://github.com/iyg072648/flowplan/issues)에서 중복 여부를 확인해 주세요.
- 버그 제보는 `.github/ISSUE_TEMPLATE/bug_report.md`, 기능 제안은 `.github/ISSUE_TEMPLATE/feature_request.md` 템플릿을 사용해 주세요.

### 코드 기여 (Fork & Pull Request)
1. 이 저장소를 Fork하고 로컬에 클론합니다.
2. `main` 브랜치에서 작업용 Feature 브랜치를 생성합니다.
   - 브랜치 네이밍 규칙: `feature/issue-<번호>-<간단설명>`, `fix/issue-<번호>-<간단설명>`, `docs/<주제>`
3. 변경 사항을 구현하고 단위 테스트 및 E2E 테스트를 통과시킵니다.
4. Conventional Commits 규칙에 맞춰 커밋합니다.
5. `main` 브랜치를 대상으로 Pull Request를 생성합니다.

---

## 2. 커밋 메시지 컨벤션 (Conventional Commits)

```text
<type>(<scope>): <간결한 설명> (fixes #<이슈번호>)
```

- `feat`: 새로운 기능 추가
- `fix`: 버그 수정
- `refactor`: 동작 변경 없는 코드 구조 개선
- `test`: 단위/통합/E2E 테스트 추가 및 보강
- `docs`: README, Wiki, 전략 문서 수정
- `style`: 디자인/스타일 개선 및 포맷팅
- `ci` / `chore`: CI/CD 워크플로우, 패키지, 설정 변경

---

## 3. 로컬 개발 및 필수 검증 명령어

PR을 올리기 전에 아래 검증을 모두 통과해야 합니다:

```bash
# 1. 백엔드 타입 체크 및 빌드
cd backend
npm install
npm run lint
npm run build

# 2. 백엔드 Jest 단위 테스트 및 80% 이상 커버리지 검증
npm run test:coverage

# 3. 프론트엔드 빌드 및 Playwright E2E 테스트
cd ../frontend
npm install
npm run build
npm run test:e2e
```

---

## 4. Pull Request 체크리스트

- [ ] 관련 이슈 번호(`fixes #N` 또는 `refs #N`)를 PR 본문에 명시했는가?
- [ ] 신규 기능은 TDD(테스트 우선) 또는 충분한 단위 테스트를 포함하며, 커버리지 80% 임계치를 통과하는가?
- [ ] 불필요한 더미 데이터, 하드코딩된 시크릿/토큰, 디버그 로그가 포함되지 않았는가?
- [ ] 프론트엔드 변경 시 자동 생성된 **GitHub Pages PR 프리뷰 URL**에서 UI가 정상 렌더링되는지 확인했는가?
- [ ] CI 파이프라인(`CI/CD Pipeline`, `Jest Coverage & Playwright E2E`, `Security Scan`)이 모두 통과했는가?

---

## 5. 라이선스 동의

FlowPlan에 기여하는 모든 코드는 프로젝트의 [MIT License](./LICENSE) 조건에 따라 배포되는 것에 동의하는 것으로 간주합니다.

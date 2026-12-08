import { test, expect } from '@playwright/test';

test.describe('FlowPlan 핵심 사용자 여정 E2E 시나리오', () => {
  test('로그인 -> 새 목표 생성 및 일정 자동 분배 -> 캘린더 완료 처리 -> 통계 반영 확인', async ({
    page,
  }) => {
    // 1. 앱 진입 및 로그인 화면 확인
    await page.goto('/');
    await expect(page.getByText('오늘의 공부를')).toBeVisible();

    await page.getByPlaceholder('예: 민수').fill('민수');
    await page.getByPlaceholder('예: 정보처리기사 실기, 토익 900점').fill('정보처리기사 실기');
    await page.getByText('플래너 시작하기').click();

    // 2. 홈 대시보드 진입 확인
    await expect(page.getByText('안녕하세요, 민수님')).toBeVisible();

    // 3. 새 목표 만들기 플로우
    await page.getByText('새 목표 만들기').first().click();
    await expect(page.getByText('목표 이름 *')).toBeVisible();

    await page.getByPlaceholder('예: 정보처리기사 실기 완독').fill('정보처리기사 완독');
    await page.getByText('다음 단계').click();

    // 4. 학습 분량 입력 및 일정 자동 분배
    await page
      .getByPlaceholder('1장 요구사항 확인')
      .fill('1장 요구사항 확인\n2장 데이터 입출력 구현');
    await page.getByText('일정 자동 분배').click();

    await expect(page.getByText('생성된 학습 일정 (2개)')).toBeVisible();
    await page.getByText('캘린더에 등록').click();

    // 5. 캘린더 이동 및 등록된 일정 완료 체크
    await expect(page.getByText('학습 캘린더')).toBeVisible();
    await expect(page.getByText('1장 요구사항 확인')).toBeVisible();
    await page.getByText('1장 요구사항 확인').click();

    // 6. 학습 통계 화면에서 목표 진행률 반영 확인
    await page.getByText('학습 통계').first().click();
    await expect(page.getByText('정보처리기사 완독')).toBeVisible();
    await expect(page.getByText('50%', { exact: true }).first()).toBeVisible();
  });
});

const { test, expect } = require('@playwright/test');

// Helper: set a range slider value and fire input event
async function setSlider(page, testId, value) {
  const slider = page.locator(`[data-testid="${testId}"]`);
  await slider.evaluate((el, val) => {
    el.value = val;
    el.dispatchEvent(new Event('input', { bubbles: true }));
  }, String(value));
}

test.beforeEach(async ({ page }) => {
  // Stub speechSynthesis to prevent hangs in headless
  await page.addInitScript(() => {
    window.speechSynthesis = {
      speak: () => {},
      cancel: () => {},
      pause: () => {},
      resume: () => {},
      getVoices: () => [],
    };
    window.SpeechSynthesisUtterance = function() {};
    // Clear localStorage for test isolation
    localStorage.clear();
  });
  await page.goto('/');
});

test('1. 페이지 로드 — 제목과 핵심 요소가 보인다', async ({ page }) => {
  await expect(page).toHaveTitle(/분수/);
  await expect(page.locator('text=분수 시각화')).toBeVisible();
  await expect(page.locator('[data-testid="denominator-slider"]')).toBeVisible();
  await expect(page.locator('[data-testid="numerator-slider"]')).toBeVisible();
  await expect(page.locator('[data-testid="simplify-btn"]')).toBeVisible();
});

test('2. 분모 슬라이더 변경 — 분수 표기가 업데이트된다', async ({ page }) => {
  await setSlider(page, 'denominator-slider', 6);
  const display = page.locator('[data-testid="fraction-display"]');
  await expect(display).toContainText('/6');
});

test('3. 분자 슬라이더 변경 — 소수 표기가 업데이트된다', async ({ page }) => {
  // 분모를 4로 설정
  await setSlider(page, 'denominator-slider', 4);
  // 분자를 1로 설정 → 1/4 = 0.250
  await setSlider(page, 'numerator-slider', 1);
  const decimal = page.locator('[data-testid="decimal-display"]');
  await expect(decimal).toContainText('0.250');
});

test('4. 약분 버튼 — 2/4를 1/2로 간단하게 한다', async ({ page }) => {
  await setSlider(page, 'denominator-slider', 4);
  await setSlider(page, 'numerator-slider', 2);

  const display = page.locator('[data-testid="fraction-display"]');
  await expect(display).toContainText('2/4');

  await page.locator('[data-testid="simplify-btn"]').click();
  await expect(display).toContainText('1/2');
});

test('5. 약분 버튼 비활성화 — 이미 기약분수면 버튼이 비활성화된다', async ({ page }) => {
  // 1/3 은 이미 기약분수
  await setSlider(page, 'denominator-slider', 3);
  await setSlider(page, 'numerator-slider', 1);
  const btn = page.locator('[data-testid="simplify-btn"]');
  await expect(btn).toBeDisabled();
});

test('6. 비교 모드 토글 — 두 번째 슬라이더가 나타난다', async ({ page }) => {
  // 비교 모드 켜기
  await page.locator('[data-testid="compare-toggle"]').evaluate(el => {
    el.checked = true;
    el.dispatchEvent(new Event('change', { bubbles: true }));
  });
  await expect(page.locator('[data-testid="denominator-slider-2"]')).toBeVisible();
  await expect(page.locator('[data-testid="numerator-slider-2"]')).toBeVisible();
});

test('7. 비교 결과 — 1/2 > 1/3 이 올바르게 표시된다', async ({ page }) => {
  // 비교 모드 ON
  await page.locator('[data-testid="compare-toggle"]').evaluate(el => {
    el.checked = true;
    el.dispatchEvent(new Event('change', { bubbles: true }));
  });

  // 첫 번째 분수: 1/2
  await setSlider(page, 'denominator-slider', 2);
  await setSlider(page, 'numerator-slider', 1);

  // 두 번째 분수: 1/3
  await setSlider(page, 'denominator-slider-2', 3);
  await setSlider(page, 'numerator-slider-2', 1);

  const result = page.locator('[data-testid="compare-result"]');
  await expect(result).toContainText('>');
});

test('8. 파이/막대 탭 전환 — 시각화 SVG가 전환된다', async ({ page }) => {
  // 기본은 파이
  await expect(page.locator('[data-testid="pie-chart"]')).toBeVisible();

  // 막대 탭 클릭
  await page.locator('[data-testid="bar-tab"]').click();
  await expect(page.locator('[data-testid="bar-chart"]')).toBeVisible();

  // 다시 파이 탭
  await page.locator('[data-testid="pie-tab"]').click();
  await expect(page.locator('[data-testid="pie-chart"]')).toBeVisible();
});

test('9. 분자=분모일 때 소수 1.000 표시', async ({ page }) => {
  await setSlider(page, 'denominator-slider', 4);
  await setSlider(page, 'numerator-slider', 4);
  await expect(page.locator('[data-testid="decimal-display"]')).toContainText('1.000');
});

test('10. 분자=0일 때 소수 0.000 표시', async ({ page }) => {
  await setSlider(page, 'denominator-slider', 5);
  await setSlider(page, 'numerator-slider', 0);
  await expect(page.locator('[data-testid="decimal-display"]')).toContainText('0.000');
});

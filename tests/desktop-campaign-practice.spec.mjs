import { expect, test } from '@playwright/test';

function openModule(page, name) {
  return page.getByRole('navigation', { name: '教學功能' }).getByRole('button', { name, exact: true }).click();
}

test('a saved desktop audience can trigger a sequenced campaign with a branch and a simulated delivery time', async ({ page }) => {
  await page.goto('/');
  await openModule(page, '受眾');
  await page.getByRole('button', { name: '建立受眾', exact: true }).click();
  await page.getByLabel('受眾名稱').fill('常客');
  await page.getByLabel('練習資料來源').selectOption('門市會員');
  await page.getByRole('button', { name: '儲存受眾' }).click();
  await expect(page.getByRole('heading', { name: '常客' })).toBeVisible();
  await expect(page.getByText('聊天標籤受眾 · 可用 · 18 位練習對象')).toBeVisible();

  await openModule(page, '漸進式訊息');
  await page.getByRole('button', { name: '建立情境' }).click();
  await page.getByLabel('情境名稱').fill('回訪活動');
  await page.getByLabel('觸發方式').selectOption('audience');
  await page.getByRole('checkbox', { name: '常客' }).check();
  const first = page.getByRole('group', { name: '步驟 1' });
  await first.getByLabel('步驟名稱').fill('會員問候');
  await first.getByLabel('間隔天數').fill('2');
  await first.getByLabel('訊息文字').fill('我們準備了新禮。');
  await page.getByRole('button', { name: '新增分歧條件' }).click();
  await page.getByLabel('分歧名稱').fill('北部好友');
  await page.getByLabel('符合的條件').selectOption('北部');
  const matched = page.locator('.campaign-steps').filter({ has: page.getByRole('heading', { name: '符合條件', exact: true }) });
  await matched.getByRole('button', { name: '新增步驟' }).click();
  await matched.getByLabel('步驟名稱').fill('台北門市');
  await matched.getByLabel('指定發送時間').fill('12:00');
  await matched.getByLabel('發送時段結束').fill('13:00');
  await matched.getByLabel('訊息文字').fill('歡迎到台北門市領取。');
  await page.getByRole('button', { name: '啟用情境' }).click();
  await expect(page.getByText('啟用中 · 受眾 · Asia/Taipei')).toBeVisible();

  await page.reload();
  await openModule(page, '漸進式訊息');
  await page.getByRole('button', { name: '模擬', exact: true }).click();
  await page.getByLabel('觸發時間').fill('2026-12-02T15:00');
  await page.getByRole('button', { name: '試算發送順序' }).click();
  await expect(page.getByRole('heading', { name: '這位練習好友不符合觸發條件。' })).toBeVisible();
  await page.getByRole('checkbox', { name: '常客' }).check();
  await page.getByRole('button', { name: '試算發送順序' }).click();
  const result = page.getByRole('region', { name: '模擬結果' });
  await expect(result.getByRole('heading', { name: '北部好友' })).toBeVisible();
  await expect(result.getByText('2026-12-04 15:00')).toBeVisible();
  await expect(result.getByText('2026-12-06 12:00')).toBeVisible();
  await expect(result.getByText('歡迎到台北門市領取。')).toBeVisible();
});

test('LINE Tag records only enabled matching events and links conversions to a website audience', async ({ page }) => {
  await page.goto('/');
  await openModule(page, '追蹤（LINE Tag）');
  await expect(page.getByRole('button', { name: '記錄測試事件' })).toBeDisabled();
  await page.getByRole('button', { name: '建立轉換' }).click();
  await page.getByLabel('轉換名稱').fill('完成付款');
  await page.getByLabel('轉換類型').selectOption('conversion');
  await page.getByLabel('網址包含').fill('/paid');
  await page.getByRole('button', { name: '儲存轉換' }).click();
  await page.getByRole('checkbox', { name: '啟用本機追蹤' }).check();
  await page.getByLabel('事件類型').selectOption('conversion');
  await page.getByLabel('事件網址').fill('https://example.com/paid');
  await page.getByRole('button', { name: '記錄測試事件' }).click();
  await expect(page.getByText('https://example.com/paid · 符合 1 條規則')).toBeVisible();
  await page.getByLabel('事件網址').fill('https://example.com/declined');
  await page.getByRole('button', { name: '記錄測試事件' }).click();
  await expect(page.getByText('https://example.com/declined · 符合 0 條規則')).toBeVisible();
  await page.getByRole('checkbox', { name: '啟用本機追蹤' }).uncheck();
  await expect(page.getByRole('button', { name: '記錄測試事件' })).toBeDisabled();

  await openModule(page, '受眾');
  await page.getByRole('button', { name: '建立受眾' }).click();
  await page.getByLabel('受眾名稱').fill('付款完成訪客');
  await page.getByLabel('受眾類型').selectOption('web');
  await page.getByLabel('LINE Tag 轉換').selectOption({ label: '完成付款' });
  await page.getByRole('button', { name: '儲存受眾' }).click();
  await expect(page.getByText('網站流量受眾 · 準備中 · 1 次練習事件')).toBeVisible();
  await page.reload();
  await openModule(page, '追蹤（LINE Tag）');
  await expect(page.getByText('轉換 · 30 天 · 1 次')).toBeVisible();
  await expect(page.getByRole('checkbox', { name: '啟用本機追蹤' })).not.toBeChecked();
});

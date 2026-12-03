import { expect, test } from '@playwright/test';

const home = page => page.locator('.desktop-home');
const topHome = page => page.getByRole('navigation', { name: '主要導覽' }).getByRole('button', { name: '主頁', exact: true });

test('desktop home exposes a direct message composer and returns from a setup shortcut', async ({ page }) => {
  await page.goto('/');
  await expect(home(page).getByRole('heading', { name: '主頁', exact: true })).toBeVisible();
  await expect(home(page).getByRole('button', { name: '建立圖文選單', exact: true })).toBeVisible();

  await home(page).getByRole('button', { name: '建立新訊息', exact: true }).click();
  const broadcast = page.locator('.broadcast-latest-screen');
  await expect(broadcast.locator('.broadcast-slot-area')).toBeVisible();
  await expect(broadcast.getByLabel('訊息狀態')).toHaveCount(0);
  await broadcast.getByRole('button', { name: '新增', exact: true }).first().click();
  const picker = broadcast.getByRole('dialog', { name: '選擇訊息類型', exact: true });
  await picker.getByRole('button', { name: '文字', exact: true }).click();
  await broadcast.getByPlaceholder('輸入文字', { exact: true }).fill('從主頁開始編輯');
  await expect(broadcast.getByPlaceholder('輸入文字', { exact: true })).toHaveValue('從主頁開始編輯');

  await topHome(page).click();
  await expect(topHome(page)).toHaveAttribute('aria-current', 'page');
  await expect(home(page).getByRole('heading', { name: '基本設定列表', exact: true })).toBeVisible();
  await home(page).getByText('與好友用戶互動', { exact: true }).click();
  await home(page).getByRole('button', { name: '自訂加入好友的歡迎訊息', exact: true }).click();
  await expect(page.getByRole('heading', { name: '加入好友的歡迎訊息', exact: true })).toBeVisible();
});

test('each desktop home content shortcut opens its creation form', async ({ page }) => {
  await page.goto('/');
  const openChooser = home(page).getByRole('button', { name: '建立內容', exact: true });
  const chooser = page.getByRole('dialog', { name: '建立內容', exact: true });
  await openChooser.click();
  await expect(chooser).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(chooser).toBeHidden();

  const destinations = [
    ['圖文訊息', () => page.getByLabel('圖文訊息標題', { exact: true })],
    ['進階影片訊息', () => page.getByLabel('影片標題', { exact: true })],
    ['多頁訊息', () => page.getByLabel('多頁訊息名稱', { exact: true })],
    ['優惠券', () => page.getByRole('heading', { name: '建立優惠券', exact: true })],
  ];
  for (const [name, form] of destinations) {
    await openChooser.click();
    await expect(chooser).toBeVisible();
    await chooser.getByRole('button', { name, exact: true }).click();
    await expect(chooser).toBeHidden();
    await expect(form()).toBeVisible();
    await topHome(page).click();
    await expect(home(page)).toBeVisible();
  }
});

import { expect, test } from '@playwright/test';

const handset = page => page.locator('.oa-mobile-device');
const back = page => handset(page).getByRole('button', { name: '返回', exact: true });
const home = (page, name) => page.locator('.mobile-home-grid').getByRole('button', { name, exact: true });
const bottom = (page, index) => page.locator('.mobile-bottom-tabs button').nth(index);

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: '手機版', exact: true }).click();
});

test('business profile preserves a published preview independently from a later draft', async ({ page }) => {
  await home(page, '商業簡介').click();
  const device = handset(page);
  await device.getByLabel('商業名稱', { exact: true }).fill('沙灘旅宿');
  await device.getByRole('button', { name: '按鈕設定（最多 3 個）' }).click();
  await device.getByLabel('撥打電話', { exact: true }).check();
  await back(page).click();
  await device.getByRole('button', { name: '公開', exact: true }).click();
  await expect(device.getByRole('status')).toContainText('電話號碼');
  await device.getByLabel('電話', { exact: true }).fill('03-1234567');
  await device.getByRole('button', { name: '公開', exact: true }).click();
  await expect(device.getByRole('status')).toContainText('已在模擬器中公開');
  await device.getByLabel('商業名稱', { exact: true }).fill('房型草稿');
  await device.getByRole('button', { name: '儲存', exact: true }).click();
  await page.reload();
  await home(page, '商業簡介').click();
  await expect(device.getByLabel('商業名稱', { exact: true })).toHaveValue('房型草稿');
  await device.getByRole('button', { name: '預覽', exact: true }).click();
  await expect(device.getByLabel('顧客端商業簡介')).toContainText('房型草稿');
  await device.getByRole('button', { name: '公開版本', exact: true }).click();
  await expect(device.getByLabel('顧客端商業簡介')).toContainText('沙灘旅宿');
  await expect(device.getByLabel('顧客端商業簡介')).toContainText('撥打電話');
  await expect(device.getByText('03-1234567', { exact: true })).toBeVisible();
  await device.getByRole('button', { name: '撥打電話', exact: true }).click();
  await expect(device.getByRole('status')).toContainText('撥打電話 · 03-1234567');
});

test('chat search, replies, labels and unread state persist and update analysis', async ({ page }) => {
  await bottom(page, 1).click();
  const device = handset(page);
  await device.getByRole('textbox', { name: '搜尋聊天' }).fill('沒有這個客戶');
  await expect(device.getByText('沒有符合條件的聊天')).toBeVisible();
  await device.getByRole('textbox', { name: '搜尋聊天' }).fill('營業');
  await device.getByRole('button', { name: /王小明/ }).click();
  await device.getByRole('textbox', { name: '輸入訊息' }).fill('今天營業到晚上九點。');
  await device.getByRole('button', { name: '傳送訊息' }).click();
  await device.getByRole('button', { name: '管理', exact: true }).click();
  await device.getByLabel('標示為未讀').check();
  await device.getByRole('textbox', { name: '新增聊天標籤' }).fill('營業時間');
  await device.getByRole('button', { name: '新增標籤', exact: true }).click();
  await expect(device.getByRole('button', { name: '移除標籤 營業時間' })).toBeVisible();
  await page.reload();
  await bottom(page, 1).click();
  await device.getByRole('textbox', { name: '搜尋聊天' }).fill('營業時間');
  await device.getByLabel('只顯示未讀').check();
  await device.getByRole('button', { name: /王小明/ }).click();
  await expect(device.getByRole('log')).toContainText('今天營業到晚上九點。');
  await back(page).click();
  await expect(device.getByText('沒有符合條件的聊天')).toBeVisible();
  await back(page).click();
  await bottom(page, 2).click();
  await device.getByRole('button', { name: '聊天', exact: true }).click();
  await expect(device.locator('.analysis-card-grid section').filter({ hasText: '已傳送聊天訊息' })).toContainText('1');
});

test('latest information drafts retain both title and body and Help exposes official instructions', async ({ page }) => {
  const device = handset(page);
  await home(page, '最新資訊').click();
  await device.getByRole('button', { name: '建立', exact: true }).click();
  await device.getByLabel('標題', { exact: true }).fill('休館通知');
  await device.getByRole('textbox', { name: '內容', exact: true }).fill('週二上午休館，下午照常營業。');
  await device.getByRole('button', { name: '儲存', exact: true }).click();
  await page.reload();
  await home(page, '最新資訊').click();
  await device.getByRole('button', { name: '休館通知', exact: true }).click();
  await expect(device.getByRole('textbox', { name: '內容', exact: true })).toHaveValue('週二上午休館，下午照常營業。');
  await device.getByRole('button', { name: '預覽', exact: true }).click();
  await expect(device.getByText('週二上午休館，下午照常營業。')).toBeVisible();
  for (let i = 0; i < 3; i++) await back(page).click();
  await home(page, 'Help').click();
  await device.getByRole('textbox', { name: '搜尋說明' }).fill('集點卡');
  await device.getByRole('button', { name: '集點卡', exact: true }).click();
  await expect(device.getByRole('link', { name: '查看 LINE 官方操作說明' })).toHaveAttribute('href', /oa-manager-stampcard/);
});

test('LINE Touch requires consent and retains the action associated with its practice NFC tag', async ({ page }) => {
  const device = handset(page);
  await home(page, 'LINE Touch').click();
  const activate = device.getByRole('button', { name: '開始使用 LINE Touch' });
  await expect(activate).toBeDisabled();
  await device.getByLabel('我已閱讀並同意 LINE Touch 使用條款').check();
  await activate.click();
  await device.getByRole('button', { name: '動作設定', exact: true }).click();
  await device.getByRole('button', { name: '建立動作', exact: true }).click();
  await device.getByLabel('動作名稱').fill('櫃台加好友');
  await device.getByRole('button', { name: '儲存動作' }).click();
  await back(page).click();
  await device.getByRole('button', { name: /NFC 標籤/ }).click();
  await device.getByLabel('標籤名稱').fill('服務台');
  await device.getByRole('combobox', { name: '綁定動作', exact: true }).selectOption({ label: '櫃台加好友' });
  await device.getByRole('button', { name: '登錄 NFC 標籤' }).click();
  await page.reload();
  await home(page, 'LINE Touch').click();
  await device.getByRole('button', { name: 'NFC 標籤（1）' }).click();
  await expect(device.getByRole('heading', { name: '服務台', exact: true })).toBeVisible();
  await expect(device.getByRole('combobox', { name: '綁定動作', exact: true }).last().locator('option:checked')).toHaveText('櫃台加好友');
  await device.getByRole('button', { name: '模擬感應 服務台' }).click();
  await expect(device.getByRole('region', { name: '感應結果' })).toContainText('顯示基本檔案');
});

test('response and notification preferences remain applied after leaving their screens', async ({ page }) => {
  const device = handset(page);
  await home(page, '設定').click();
  await device.getByRole('button', { name: '回應設定', exact: true }).click();
  await device.getByLabel('聊天', { exact: true }).uncheck();
  await back(page).click();
  await back(page).click();
  await bottom(page, 1).click();
  await device.getByRole('button', { name: /王小明/ }).click();
  await expect(device.getByRole('textbox', { name: '輸入訊息' })).toBeDisabled();
  await back(page).click();
  await back(page).click();
  await bottom(page, 3).click();
  await device.getByRole('button', { name: '通知音', exact: true }).click();
  await device.getByLabel('練習通知音').selectOption('靜音');
  await page.reload();
  await bottom(page, 3).click();
  await device.getByRole('button', { name: '通知音', exact: true }).click();
  await expect(device.getByLabel('練習通知音')).toHaveValue('靜音');
});

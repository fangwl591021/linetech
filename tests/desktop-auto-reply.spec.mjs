import { expect, test } from '@playwright/test';

const desktop = page => page.getByRole('main');
const desktopCustomer = page => page.getByRole('region', { name: '顧客聊天室測試', exact: true });
const desktopComposer = page => desktop(page).locator('.auto-reply-message-slots');
const picker = page => page.getByRole('dialog', { name: '選擇訊息類型', exact: true });
const mobile = page => page.locator('.auto-reply-screen');
const scheduleDialog = page => page.getByRole('dialog', { name: '指定日期或時間', exact: true });

async function openDesktopAutoReply(page) {
  await page.locator('.sidebar').getByRole('button', { name: '自動回應訊息', exact: true }).click();
}

async function createDesktopRule(page, title) {
  await desktop(page).getByRole('button', { name: '建立', exact: true }).click();
  await desktop(page).getByRole('textbox', { name: '標題', exact: true }).fill(title);
}

async function addDesktopReply(page, type) {
  await desktopComposer(page).getByRole('button', { name: '新增', exact: true }).click();
  await picker(page).getByRole('button', { name: type, exact: true }).click();
}

async function send(customer, message) {
  await customer.getByRole('textbox', { name: '顧客訊息', exact: true }).fill(message);
  await customer.getByRole('button', { name: '傳送', exact: true }).click();
}

test('desktop keyword reply respects the selected overnight time and can be edited on mobile', async ({ page }) => {
  const title = '夜間預約桌機版';
  const renamed = '夜間預約手機版';
  const text = '晚安，我們已收到預約需求。';
  await page.setViewportSize({ width: 1280, height: 825 });
  await page.clock.setFixedTime(new Date('2026-12-02T04:00:00Z'));
  await page.goto('/');
  await openDesktopAutoReply(page);
  await createDesktopRule(page, title);
  await desktop(page).getByRole('radio', { name: '關鍵字回應', exact: true }).check();
  const keywords = desktop(page).locator('.auto-keyword-entry');
  await keywords.getByRole('textbox', { name: '輸入關鍵字', exact: true }).fill('BOOK');
  await keywords.getByRole('button', { name: '新增', exact: true }).click();
  const openSchedule = desktop(page).getByRole('button', { name: /指定日期或時間/ });
  const composerSend = await desktopCustomer(page).getByRole('button', { name: '傳送', exact: true }).boundingBox();
  const modeSwitcher = await page.getByLabel('教學版本切換').boundingBox();
  expect(composerSend.y + composerSend.height).toBeLessThan(modeSwitcher.y);
  await openSchedule.click();
  const schedule = scheduleDialog(page);
  await expect(schedule.getByRole('switch')).not.toBeChecked();
  await schedule.getByRole('switch').check();
  await schedule.getByRole('combobox', { name: '時區', exact: true }).selectOption('Asia/Tokyo');
  await schedule.getByRole('radio', { name: '時間', exact: true }).check();
  await schedule.getByLabel('時間開始', { exact: true }).fill('23:30');
  await schedule.getByLabel('時間結束', { exact: true }).fill('00:15');
  await schedule.getByRole('button', { name: '儲存', exact: true }).click();
  await expect(schedule).toBeHidden();
  await expect(openSchedule).toBeFocused();

  await addDesktopReply(page, '文字');
  await desktopComposer(page).getByRole('textbox', { name: '回應訊息 1', exact: true }).fill(text);
  await desktop(page).getByRole('button', { name: '啟用', exact: true }).click();
  const search = desktop(page).getByRole('searchbox', { name: '搜尋自動回應', exact: true });
  await search.fill('ｂｏｏｋ');
  await expect(desktop(page).getByRole('button', { name: title, exact: true })).toBeVisible();
  await search.fill('沒有符合的回應');
  await expect(desktop(page).getByRole('button', { name: title, exact: true })).toHaveCount(0);
  await search.clear();

  const customer = desktopCustomer(page);
  const replies = customer.locator('.customer-chat').getByText(text, { exact: true });
  await page.clock.setFixedTime(new Date('2026-12-02T14:29:00Z'));
  await send(customer, 'book');
  await expect(replies).toHaveCount(0);
  await page.clock.setFixedTime(new Date('2026-12-02T14:30:00Z'));
  await send(customer, '可否 BOOK');
  await expect(replies).toHaveCount(0);
  await send(customer, 'ｂｏｏｋ');
  await expect(replies).toHaveCount(1);
  await page.clock.setFixedTime(new Date('2026-12-02T15:15:00Z'));
  await send(customer, 'BOOK');
  await expect(replies).toHaveCount(2);
  await page.clock.setFixedTime(new Date('2026-12-02T15:16:00Z'));
  await send(customer, 'BOOK');
  await expect(replies).toHaveCount(2);

  await page.getByRole('button', { name: '手機版', exact: true }).click();
  await page.locator('.mobile-home-grid').getByRole('button', { name: /^自動回應\s*訊息$/ }).click();
  await mobile(page).getByRole('button', { name: new RegExp(title) }).click();
  await expect(mobile(page).getByRole('textbox', { name: '標題', exact: true })).toHaveValue(title);
  await expect(mobile(page).getByRole('button', { name: /指定日期或時間/ })).toContainText(/23:30.*00:15/);
  await mobile(page).getByRole('textbox', { name: '標題', exact: true }).fill(renamed);
  await mobile(page).getByRole('button', { name: '下一步', exact: true }).click();
  await expect(mobile(page).getByRole('textbox', { name: '回應訊息 1', exact: true })).toHaveValue(text);
  await mobile(page).getByRole('button', { name: '啟用', exact: true }).click();

  await page.getByRole('button', { name: '電腦版', exact: true }).click();
  await openDesktopAutoReply(page);
  await expect(desktop(page).getByText(renamed, { exact: true })).toBeVisible();
  await expect(desktop(page).getByText(title, { exact: true })).toHaveCount(0);
});

test('desktop composer offers nine formats and delivers saved photo and coupon after activation', async ({ page }) => {
  const title = '桌機圖照與優惠券';
  const coupon = {
    id: 'desktop-reply-coupon', type: '無條件', name: '桌機回覆優惠券', status: 'saved',
    start: '2026-12-01', end: '2026-12-31', details: '', image: '',
    publicListing: false, singleUse: true, code: '', condition: '', chance: '', winnerLimit: '', referrals: '1',
  };
  const photo = {
    name: 'desktop-auto-reply.png',
    mimeType: 'image/png',
    buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jH1sAAAAASUVORK5CYII=', 'base64'),
  };
  await page.clock.setFixedTime(new Date('2026-12-02T04:00:00Z'));
  await page.addInitScript(saved => {
    localStorage.setItem('linetech.training.assets.v1', JSON.stringify({ coupons: [saved], richMessages: [], reward: null }));
  }, coupon);
  await page.goto('/');
  await openDesktopAutoReply(page);
  await createDesktopRule(page, title);

  const composer = desktopComposer(page);
  await expect(composer.getByRole('listitem')).toHaveCount(5);
  const add = composer.getByRole('button', { name: '新增', exact: true });
  await add.click();
  await page.keyboard.press('Escape');
  await expect(picker(page)).toBeHidden();
  await expect(add).toBeFocused();
  await add.click();
  const formats = ['文字', '照片', '圖文訊息', '多頁訊息', '影片', '優惠券', '進階影片訊息', '貼圖', '語音訊息'];
  for (const type of formats) {
    await expect(picker(page).getByRole('button', { name: type, exact: true })).toBeVisible();
  }
  await picker(page).getByRole('button', { name: '照片', exact: true }).click();
  await composer.getByLabel('選擇照片', { exact: true }).setInputFiles(photo);
  await addDesktopReply(page, '優惠券');
  const couponSelection = composer.getByRole('combobox', { name: '選擇優惠券', exact: true });
  await couponSelection.selectOption(coupon.id);

  await desktop(page).getByRole('button', { name: '預覽', exact: true }).click();
  const preview = page.getByRole('dialog', { name: '預覽', exact: true });
  await expect(preview.getByRole('img', { name: '回應照片', exact: true })).toBeVisible();
  await expect(preview).toContainText(coupon.name);
  await preview.getByRole('button', { name: '關閉預覽', exact: true }).click();

  await desktop(page).getByRole('button', { name: '儲存', exact: true }).click();
  const customer = desktopCustomer(page);
  await send(customer, '你好');
  await expect(customer.locator('.customer-chat').getByRole('img', { name: '回應照片', exact: true })).toHaveCount(0);
  await expect(customer.getByRole('button', { name: coupon.name, exact: true })).toHaveCount(0);

  await desktop(page).getByText(title, { exact: true }).click();
  await expect(composer.getByRole('img', { name: '回應照片', exact: true })).toBeVisible();
  await expect(couponSelection).toHaveValue(coupon.id);
  await desktop(page).getByRole('button', { name: '啟用', exact: true }).click();
  const globalReply = desktop(page).getByRole('switch', { name: '全域自動回應', exact: true });
  await globalReply.uncheck();
  await send(customer, '你好');
  await expect(customer.getByRole('button', { name: coupon.name, exact: true })).toHaveCount(0);
  await globalReply.check();
  await send(customer, '你好');
  await expect(customer.locator('.customer-chat').getByRole('img', { name: '回應照片', exact: true })).toBeVisible();
  await customer.getByRole('button', { name: coupon.name, exact: true }).click();
  await expect(customer.getByRole('article', { name: '優惠券預覽', exact: true })).toContainText(coupon.name);
  await customer.getByRole('button', { name: '返回聊天室', exact: true }).click();
  await expect(customer.getByRole('button', { name: coupon.name, exact: true })).toBeVisible();
});

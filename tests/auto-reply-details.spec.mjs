import { expect, test } from '@playwright/test';

const wizard = page => page.locator('.auto-reply-screen');
const messagePicker = page => wizard(page).locator('.broadcast-type-grid');
const scheduleLink = page => wizard(page).getByRole('button', { name: /指定日期或時間/ });
const calendar = page => page.locator('.auto-page-schedule');

async function openMobileAutoReply(page) {
  await page.getByRole('button', { name: '手機版', exact: true }).click();
  await page.locator('.mobile-home-grid').getByRole('button', { name: /^自動回應\s*訊息$/ }).click();
}

async function startRule(page, title) {
  await wizard(page).getByRole('button', { name: '建立', exact: true }).click();
  await wizard(page).getByRole('textbox', { name: '標題', exact: true }).fill(title);
}

async function addTextAndEnable(page, text) {
  await wizard(page).getByRole('button', { name: '下一步', exact: true }).click();
  await wizard(page).locator('.auto-compose').getByRole('button', { name: '新增', exact: true }).first().click();
  await messagePicker(page).getByRole('button', { name: '文字', exact: true }).click();
  await wizard(page).getByRole('textbox', { name: '回應訊息 1', exact: true }).fill(text);
  await wizard(page).getByRole('button', { name: '啟用', exact: true }).click();
}

async function checkDeliveredAt(page, timestamp, text, count) {
  await page.clock.setFixedTime(new Date(timestamp));
  await page.getByRole('textbox', { name: '顧客訊息', exact: true }).fill('你好');
  await page.locator('.customer-input').getByRole('button', { name: '傳送', exact: true }).click();
  await expect(page.locator('.customer-bubble.oa').filter({ hasText: text })).toHaveCount(count);
}

test('a new schedule reveals the Taipei date settings only when enabled, and includes its full end date', async ({ page }) => {
  const title = '指定日期練習';
  const reply = '今日限定的自動回應';
  await page.clock.setFixedTime(new Date('2026-12-02T04:00:00Z'));
  await page.goto('/');
  await openMobileAutoReply(page);
  await startRule(page, title);

  await expect(scheduleLink(page)).toContainText('不設定');
  await scheduleLink(page).click();
  const toggle = calendar(page).getByRole('switch', { name: '指定日期或時間', exact: true });
  const zone = calendar(page).getByRole('combobox', { name: '時區', exact: true });
  const start = calendar(page).getByLabel('期間開始', { exact: true });
  const end = calendar(page).getByLabel('期間結束', { exact: true });
  const save = calendar(page).getByRole('button', { name: '儲存', exact: true });
  await expect(toggle).not.toBeChecked();
  await expect(zone).toBeHidden();
  await expect(start).toBeHidden();
  await expect(save).toBeHidden();

  await toggle.check();
  await expect(zone).toHaveValue('Asia/Taipei');
  await expect(calendar(page).getByRole('radio', { name: '期間', exact: true })).toBeChecked();
  await expect(start).toHaveValue('2026-12-02');
  await expect(end).toHaveValue('2026-12-02');
  await expect(calendar(page).getByLabel('時間開始', { exact: true })).toBeDisabled();
  await expect(calendar(page).getByLabel('時間結束', { exact: true })).toBeDisabled();
  await start.fill('2026-12-04');
  await end.fill('2026-12-03');
  await expect(save).toBeDisabled();
  await start.fill('2026-12-03');
  await save.click();
  await expect(scheduleLink(page)).not.toContainText('不設定');
  await addTextAndEnable(page, reply);

  await page.reload();
  await openMobileAutoReply(page);
  await wizard(page).getByRole('button', { name: new RegExp(title) }).click();
  await scheduleLink(page).click();
  await expect(toggle).toBeChecked();
  await expect(start).toHaveValue('2026-12-03');
  await expect(end).toHaveValue('2026-12-03');
  await save.click();

  await checkDeliveredAt(page, '2026-12-02T15:59:00Z', reply, 0);
  await checkDeliveredAt(page, '2026-12-02T16:00:00Z', reply, 1);
  await checkDeliveredAt(page, '2026-12-03T15:59:00Z', reply, 2);
  await checkDeliveredAt(page, '2026-12-03T16:00:00Z', reply, 2);
});

test('a daily schedule uses its selected time zone and accepts time windows that cross midnight', async ({ page }) => {
  const reply = '夜間自動回應';
  await page.clock.setFixedTime(new Date('2026-12-02T04:00:00Z'));
  await page.goto('/');
  await openMobileAutoReply(page);
  await startRule(page, '每日時間練習');
  await scheduleLink(page).click();
  await calendar(page).getByRole('switch', { name: '指定日期或時間', exact: true }).check();
  await calendar(page).getByRole('combobox', { name: '時區', exact: true }).selectOption('Asia/Tokyo');
  await calendar(page).getByRole('radio', { name: '時間', exact: true }).check();
  await expect(calendar(page).getByLabel('期間開始', { exact: true })).toBeDisabled();
  await expect(calendar(page).getByLabel('期間結束', { exact: true })).toBeDisabled();
  await calendar(page).getByLabel('時間開始', { exact: true }).fill('23:30');
  await calendar(page).getByLabel('時間結束', { exact: true }).fill('00:15');
  await calendar(page).getByRole('button', { name: '儲存', exact: true }).click();
  await addTextAndEnable(page, reply);

  await checkDeliveredAt(page, '2026-12-02T14:29:00Z', reply, 0);
  await checkDeliveredAt(page, '2026-12-02T14:30:00Z', reply, 1);
  await checkDeliveredAt(page, '2026-12-02T15:15:00Z', reply, 2);
  await checkDeliveredAt(page, '2026-12-02T15:16:00Z', reply, 2);
});

test('the five message slots offer the nine Taiwan picker formats and deliver a photo, a coupon, and audio', async ({ page }) => {
  const coupon = {
    id: 'auto-reply-test-coupon',
    type: '無條件',
    name: '自動回應用優惠券',
    status: 'saved',
    start: '2026-12-01',
    end: '2026-12-31',
    details: '',
    image: '',
    publicListing: false,
    singleUse: true,
    code: '',
    condition: '',
    chance: '',
    winnerLimit: '',
    referrals: '1',
  };
  const photo = {
    name: 'reply-photo.png',
    mimeType: 'image/png',
    buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jH1sAAAAASUVORK5CYII=', 'base64'),
  };
  await page.clock.setFixedTime(new Date('2026-12-02T04:00:00Z'));
  await page.addInitScript(coupon => {
    localStorage.setItem('linetech.training.assets.v1', JSON.stringify({ coupons: [coupon], richMessages: [], reward: null }));
  }, coupon);
  await page.goto('/');
  await openMobileAutoReply(page);
  await startRule(page, '圖片與優惠券');
  await wizard(page).getByRole('button', { name: '下一步', exact: true }).click();

  const slots = wizard(page).locator('.auto-reply-message-slots');
  const add = slots.getByRole('button', { name: /^新增/ });
  await expect(add).toHaveCount(5);
  await expect(add.first()).toBeEnabled();
  for (const placeholder of (await add.all()).slice(1)) await expect(placeholder).toBeDisabled();
  await add.first().click();
  const formats = ['文字', '照片', '圖文訊息', '多頁訊息', '影片', '優惠券', '進階影片訊息', '貼圖', '語音訊息'];
  const choices = messagePicker(page).getByRole('button');
  await expect(choices).toHaveCount(formats.length);
  for (const [index, name] of formats.entries()) await expect(choices.nth(index)).toHaveAccessibleName(name);
  await messagePicker(page).getByRole('button', { name: '照片', exact: true }).click();
  await wizard(page).getByLabel('選擇照片', { exact: true }).setInputFiles(photo);
  await expect(wizard(page).getByRole('button', { name: '啟用', exact: true })).toBeEnabled();

  await add.first().click();
  await messagePicker(page).getByRole('button', { name: '優惠券', exact: true }).click();
  await wizard(page).getByRole('combobox', { name: '選擇優惠券', exact: true }).selectOption(coupon.id);
  await add.first().click();
  await messagePicker(page).getByRole('button', { name: '語音訊息', exact: true }).click();
  const wave = Buffer.alloc(1644);
  wave.write('RIFF', 0);
  wave.writeUInt32LE(wave.length - 8, 4);
  wave.write('WAVEfmt ', 8);
  wave.writeUInt32LE(16, 16);
  wave.writeUInt16LE(1, 20);
  wave.writeUInt16LE(1, 22);
  wave.writeUInt32LE(8000, 24);
  wave.writeUInt32LE(16000, 28);
  wave.writeUInt16LE(2, 32);
  wave.writeUInt16LE(16, 34);
  wave.write('data', 36);
  wave.writeUInt32LE(wave.length - 44, 40);
  await wizard(page).getByLabel('選擇語音訊息', { exact: true }).setInputFiles({
    name: 'reply-audio.wav', mimeType: 'audio/wav', buffer: wave,
  });
  await expect(wizard(page).locator('audio')).toBeVisible();
  await wizard(page).getByRole('button', { name: '預覽', exact: true }).click();
  const preview = wizard(page).getByRole('dialog', { name: '預覽', exact: true });
  await expect(preview.getByRole('img', { name: '回應照片', exact: true })).toBeVisible();
  await expect(preview).toContainText(coupon.name);
  await expect(preview.locator('audio')).toBeVisible();
  await preview.getByRole('button', { name: '關閉預覽', exact: true }).click();
  await wizard(page).getByRole('button', { name: '啟用', exact: true }).click();
  await page.getByRole('textbox', { name: '顧客訊息', exact: true }).fill('你好');
  await page.locator('.customer-input').getByRole('button', { name: '傳送', exact: true }).click();
  const reply = page.locator('.customer-bubble.oa');
  await expect(reply).toHaveCount(3);
  await expect(reply.nth(0).getByRole('img', { name: '回應照片', exact: true })).toBeVisible();
  await expect(reply.nth(2).locator('audio')).toBeVisible();
  await reply.nth(1).getByRole('button', { name: coupon.name, exact: true }).click();
  const couponDetails = page.getByRole('article', { name: '優惠券預覽', exact: true });
  await expect(couponDetails).toContainText(coupon.name);
  await expect(couponDetails.getByRole('button', { name: '領取優惠券', exact: true })).toBeVisible();
});

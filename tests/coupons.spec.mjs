import { test, expect } from '@playwright/test';

const couponName = '甜點任選折抵券';
const couponDetails = '結帳前請向店員出示優惠券。';
const cover = {
  name: 'bakery-coupon.png',
  mimeType: 'image/png',
  buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jH1sAAAAASUVORK5CYII=', 'base64'),
};

const desktopCouponLink = page => page.locator('.sidebar').getByRole('button', { name: '優惠券', exact: true });
const couponRow = page => page.locator('.asset-record').filter({ hasText: couponName });
const saveActions = page => page.locator('.coupon-flow-footer');

async function openDesktopCouponEditor(page) {
  await desktopCouponLink(page).click();
  await page.getByRole('button', { name: '建立優惠券', exact: true }).click();
  await page.getByRole('button', { name: '無條件', exact: true }).click();
}

async function openDesktopMenu(page) {
  await page.locator('.sidebar').getByRole('button', { name: '圖文選單', exact: true }).click();
  await page.getByRole('button', { name: '建立圖文選單', exact: true }).click();
  const action = page.locator('.action-card').first();
  await action.getByRole('combobox', { name: '類型', exact: true }).selectOption('coupon');
  return action;
}

test('a desktop coupon is saved as a draft, published, redeemed through a menu, and shared with mobile mode', async ({ page }) => {
  await page.goto('/');
  await openDesktopCouponEditor(page);

  await page.getByLabel('優惠券名稱', { exact: true }).fill(couponName);
  await page.getByLabel('開始日期', { exact: true }).fill('2020-01-01');
  await page.getByLabel('結束日期', { exact: true }).fill('2099-12-31');
  await page.getByLabel('優惠券圖片', { exact: true }).setInputFiles(cover);
  await page.getByLabel('使用說明', { exact: true }).fill(couponDetails);
  await page.getByLabel('折抵金額', { exact: true }).fill('100');
  await saveActions(page).getByRole('button', { name: '儲存草稿', exact: true }).click();
  await expect(couponRow(page)).toContainText('草稿');

  const draftAction = await openDesktopMenu(page);
  await expect(draftAction.getByRole('combobox', { name: '選擇優惠券', exact: true })).not.toContainText(couponName);

  await page.reload();
  await desktopCouponLink(page).click();
  await couponRow(page).getByRole('button', { name: '編輯', exact: true }).click();
  await expect(page.getByLabel('優惠券名稱', { exact: true })).toHaveValue(couponName);
  await expect(page.getByLabel('使用說明', { exact: true })).toHaveValue(couponDetails);
  await expect(page.getByLabel('折抵金額', { exact: true })).toHaveValue('100');
  await expect(page.locator('.asset-upload-preview')).toBeVisible();
  await saveActions(page).getByRole('button', { name: '儲存', exact: true }).click();
  await expect(couponRow(page).getByRole('button', { name: '複製', exact: true })).toBeVisible();

  const firstAction = await openDesktopMenu(page);
  await firstAction.getByRole('combobox', { name: '選擇優惠券', exact: true }).selectOption({ label: couponName });
  await firstAction.getByLabel('動作標籤', { exact: true }).fill('查看甜點優惠');
  await page.locator('.rich-menu-preview .hotspot').first().click();

  const preview = page.getByRole('article', { name: '優惠券預覽', exact: true });
  await expect(preview).toContainText(couponName);
  await expect(preview).toContainText(couponDetails);
  await expect(preview).toContainText(/折抵\s*100\s*元/);
  await preview.getByRole('button', { name: '領取優惠券', exact: true }).click();
  await preview.getByRole('button', { name: '模擬核銷', exact: true }).click();
  await expect(preview.getByRole('status')).toContainText('已核銷');
  await expect(preview.getByRole('button', { name: '模擬核銷', exact: true })).toHaveCount(0);

  const closePreview = page.getByRole('button', { name: '關閉優惠券預覽', exact: true });
  await closePreview.click();
  await page.locator('.rich-menu-preview .hotspot').first().click();
  await expect(preview.getByRole('status')).toContainText('已核銷');
  await expect(preview.getByRole('button', { name: '模擬核銷', exact: true })).toHaveCount(0);
  await closePreview.click();

  await page.getByRole('button', { name: '手機版', exact: true }).click();
  await page.locator('.mobile-home-grid').getByRole('button', { name: '優惠券', exact: true }).click();
  await expect(couponRow(page)).toContainText(couponName);
  await expect(couponRow(page).getByRole('button', { name: '複製', exact: true })).toBeVisible();

  await page.locator('.oa-mobile-header').getByRole('button', { name: '返回', exact: true }).click();
  await page.locator('.mobile-home-grid').getByRole('button', { name: '群發訊息', exact: true }).click();
  await page.getByRole('button', { name: '建立新訊息', exact: true }).click();
  await page.locator('.broadcast-type-grid').getByRole('button', { name: '優惠券', exact: true }).click();
  await page.getByLabel('選擇優惠券', { exact: true }).selectOption({ label: couponName });
  await expect(page.locator('.broadcast-media-editor img')).toBeVisible();
  await expect(page.getByRole('button', { name: '下一步', exact: true })).toBeEnabled();
});

test('the desktop editor previews the benefit separately from the claim condition and restores the complete draft', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-01T16:05:00Z'));
  await page.goto('/');
  await openDesktopCouponEditor(page);

  const design = page.getByRole('article', { name: '設計預覽', exact: true });
  const benefit = page.getByRole('combobox', { name: '優惠券類型', exact: true });
  const startDate = page.getByLabel('開始日期', { exact: true });
  const startTime = page.getByLabel('開始時間', { exact: true });
  const endDate = page.getByLabel('結束日期', { exact: true });
  const endTime = page.getByLabel('結束時間', { exact: true });
  const timeZone = page.getByRole('combobox', { name: '時區', exact: true });
  const instructions = page.getByLabel('使用說明', { exact: true });
  const condition = page.getByLabel('使用條件', { exact: true });
  const serial = page.getByRole('textbox', { name: '序號', exact: true });
  const amount = page.getByLabel('折抵金額', { exact: true });
  const percent = page.getByLabel('折抵百分比', { exact: true });
  const original = page.getByLabel('折扣前', { exact: true });
  const discounted = page.getByLabel('折扣後', { exact: true });
  const title = '冬季折扣券';
  const usageCondition = '消費滿 499 元可使用';

  await expect(startDate).toHaveValue('2026-12-02');
  await expect(startTime).toHaveValue('00:00');
  await expect(endDate).toHaveValue('2026-12-09');
  await expect(endTime).toHaveValue('23:59');
  await expect(timeZone).toHaveValue('Asia/Taipei');
  await expect(benefit.locator('option')).toHaveText(['折扣', '免費', '贈品', '現金回饋', '其他']);
  await expect(benefit).toHaveValue('折扣');
  await expect(instructions).toHaveAttribute('maxlength', '500');
  await expect(condition).toHaveAttribute('maxlength', '30');
  await expect(design).toContainText(/折抵\s*0\s*元/);
  await expect(design).toContainText(/2026\/12\/09\s+23:59/);

  await page.getByLabel('優惠券名稱', { exact: true }).fill(title);
  await amount.fill('250');
  await expect(percent).toBeDisabled();
  await expect(design).toContainText(/折抵\s*250\s*元/);
  await page.getByRole('radio', { name: '%折抵', exact: true }).check();
  await expect(amount).toBeDisabled();
  await percent.fill('15');
  await expect(design).toContainText(/折抵\s*15\s*%/);

  await page.getByRole('radio', { name: '刪除線', exact: true }).check();
  await original.fill('1200');
  await discounted.fill('990');
  await expect(design.locator('del')).toHaveText(/1,?200/);
  await expect(design).toContainText(/990\s*元/);
  await page.getByRole('radio', { name: '不設定', exact: true }).check();
  await expect(design.locator('del')).toHaveCount(0);
  await expect(design).not.toContainText(/990\s*元/);

  await benefit.selectOption({ label: '贈品' });
  await expect(amount).toHaveCount(0);
  await expect(design).toContainText('贈品');
  await benefit.selectOption({ label: '折扣' });
  await page.getByRole('radio', { name: '刪除線', exact: true }).check();
  await page.getByRole('button', { name: '變更', exact: true }).click();
  await page.getByRole('button', { name: '抽獎', exact: true }).click();
  await expect(page.getByLabel('優惠券名稱', { exact: true })).toHaveValue(title);
  await expect(benefit).toHaveValue('折扣');
  await expect(discounted).toHaveValue('990');

  await startTime.fill('08:30');
  await endTime.fill('20:15');
  await timeZone.selectOption('Asia/Tokyo');
  await instructions.fill(couponDetails);
  await condition.fill(usageCondition);
  await page.getByRole('radio', { name: '刊登', exact: true }).check();
  await page.getByRole('group', { name: '可使用次數', exact: true }).getByRole('radio', { name: '不限次數', exact: true }).check();
  await page.getByRole('radio', { name: '顯示', exact: true }).check();
  await serial.fill('WINTER15');
  await expect(design).toContainText(title);
  await expect(design).toContainText(/2026\/12\/09\s+20:15/);
  await expect(design).toContainText(couponDetails);
  await expect(design).toContainText(usageCondition);
  await expect(design).toContainText('WINTER15');
  await expect(design).toContainText('不限次數');

  await saveActions(page).getByRole('button', { name: '儲存草稿', exact: true }).click();
  await page.reload();
  await desktopCouponLink(page).click();
  const row = page.locator('.asset-record').filter({ hasText: title });
  await expect(row).toContainText('抽獎');
  await row.getByRole('button', { name: '編輯', exact: true }).click();
  await expect(startTime).toHaveValue('08:30');
  await expect(endTime).toHaveValue('20:15');
  await expect(timeZone).toHaveValue('Asia/Tokyo');
  await expect(instructions).toHaveValue(couponDetails);
  await expect(condition).toHaveValue(usageCondition);
  await expect(page.getByRole('radio', { name: '刊登', exact: true })).toBeChecked();
  await expect(page.getByRole('group', { name: '可使用次數', exact: true }).getByRole('radio', { name: '不限次數', exact: true })).toBeChecked();
  await expect(page.getByRole('radio', { name: '顯示', exact: true })).toBeChecked();
  await expect(page.getByRole('radio', { name: '刪除線', exact: true })).toBeChecked();
  await expect(serial).toHaveValue('WINTER15');
  await expect(design.locator('del')).toHaveText(/1,?200/);
});

test('the customer preview honors the configured time zone and displays the serial only after claiming', async ({ page }) => {
  const coupon = {
    id: 'tokyo-hours',
    type: '無條件',
    name: '限時折抵券',
    status: 'saved',
    start: '2026-12-02',
    startTime: '14:30',
    end: '2026-12-02',
    endTime: '14:45',
    timeZone: 'Asia/Tokyo',
    benefitType: '折扣',
    discountMode: 'amount',
    discountAmount: '150',
    details: '',
    image: '',
    publicListing: false,
    singleUse: true,
    showCode: true,
    code: 'HOURS15',
    condition: '',
  };
  await page.clock.setFixedTime(new Date('2026-12-02T05:29:00Z'));
  await page.addInitScript(coupon => {
    localStorage.setItem('linetech.training.assets.v1', JSON.stringify({ coupons: [coupon], richMessages: [], reward: null }));
  }, coupon);
  await page.goto('/');
  await desktopCouponLink(page).click();

  const row = page.locator('.asset-record').filter({ hasText: coupon.name });
  const openPreview = () => row.getByRole('button', { name: '預覽', exact: true }).click();
  const back = page.getByRole('button', { name: '返回', exact: true });
  const preview = page.getByRole('article', { name: '優惠券預覽', exact: true });
  const claim = preview.getByRole('button', { name: '領取優惠券', exact: true });
  await expect(row).toContainText('即將生效');
  await openPreview();
  await expect(claim).toHaveCount(0);
  await expect(preview).not.toContainText(coupon.code);

  await page.clock.setFixedTime(new Date('2026-12-02T05:31:00Z'));
  await back.click();
  await expect(row).toContainText('有效');
  await openPreview();
  await expect(preview).not.toContainText(coupon.code);
  await claim.click();
  await expect(preview).toContainText(coupon.code);

  await page.clock.setFixedTime(new Date('2026-12-02T05:46:00Z'));
  await back.click();
  await expect(row).toContainText('過期');
  await openPreview();
  await expect(claim).toHaveCount(0);
});

test('lottery draws once and referral redemption starts the day after earning the coupon', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-02T04:00:00.000Z'));
  const fields = {
    start: '2026-12-01', end: '2026-12-31', status: 'saved', details: '', image: '',
    publicListing: false, singleUse: true, code: '', condition: '', chance: '100', winnerLimit: '', referrals: '1',
  };
  const coupons = [
    { ...fields, id: 'lesson-lottery', type: '抽獎', name: '抽獎練習券' },
    { ...fields, id: 'lesson-referral', type: '好友介紹', name: '好友介紹練習券',
      introductionImage: `data:image/png;base64,${cover.buffer.toString('base64')}`,
      validityDays: '3', perUserLimit: '1' },
  ];
  await page.addInitScript(coupons => {
    localStorage.setItem('linetech.training.assets.v1', JSON.stringify({ coupons, richMessages: [], reward: null }));
  }, coupons);

  await page.goto('/');
  await desktopCouponLink(page).click();
  const preview = page.getByRole('article', { name: '優惠券預覽', exact: true });
  const openPreview = name => page.locator('.asset-record').filter({ hasText: name })
    .getByRole('button', { name: '預覽', exact: true }).click();

  await openPreview('抽獎練習券');
  const draw = preview.getByRole('button', { name: '抽選碰運氣', exact: true });
  await draw.click();
  await expect(preview.getByText('中獎了！', { exact: true })).toBeVisible();
  await preview.getByRole('button', { name: '打開優惠券', exact: true }).click();
  await preview.getByRole('button', { name: '領取優惠券', exact: true }).click();
  await expect(preview.getByRole('status')).toHaveText('已領取優惠券');
  await expect(draw).toHaveCount(0);

  await page.getByRole('button', { name: '返回', exact: true }).click();
  await openPreview('好友介紹練習券');
  const claim = preview.getByRole('button', { name: '領取優惠券', exact: true });
  await expect(claim).toHaveCount(0);
  await preview.getByRole('button', { name: '分享介紹頁', exact: true }).click();
  await preview.getByRole('button', { name: '模擬首次加入好友', exact: true }).click();
  await claim.click();
  await expect(preview.getByRole('status')).toHaveText('已領取，2026-12-03 起可使用');
  await expect(claim).toHaveCount(0);
  await expect(preview.getByRole('button', { name: '模擬核銷', exact: true })).toHaveCount(0);
});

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

async function openDesktopMenu(page) {
  await page.locator('.sidebar').getByRole('button', { name: '圖文選單', exact: true }).click();
  await page.getByRole('button', { name: '建立圖文選單', exact: true }).click();
  const action = page.locator('.action-card').first();
  await action.getByRole('combobox', { name: '類型', exact: true }).selectOption('coupon');
  return action;
}

test('a desktop coupon is saved as a draft, published, redeemed through a menu, and shared with mobile mode', async ({ page }) => {
  await page.goto('/');
  await desktopCouponLink(page).click();
  await page.getByRole('button', { name: '建立優惠券', exact: true }).click();
  await page.getByRole('button', { name: '無條件', exact: true }).click();

  await page.getByLabel('優惠券名稱', { exact: true }).fill(couponName);
  await page.getByLabel('開始日期', { exact: true }).fill('2020-01-01');
  await page.getByLabel('結束日期', { exact: true }).fill('2099-12-31');
  await page.getByLabel('優惠券圖片', { exact: true }).setInputFiles(cover);
  await page.getByLabel('優惠券詳情', { exact: true }).fill(couponDetails);
  await page.getByRole('button', { name: '儲存草稿', exact: true }).click();
  await expect(couponRow(page)).toContainText('草稿');

  const draftAction = await openDesktopMenu(page);
  await expect(draftAction.getByRole('combobox', { name: '選擇優惠券', exact: true })).not.toContainText(couponName);

  await page.reload();
  await desktopCouponLink(page).click();
  await couponRow(page).getByRole('button', { name: '編輯', exact: true }).click();
  await expect(page.getByLabel('優惠券名稱', { exact: true })).toHaveValue(couponName);
  await expect(page.getByLabel('優惠券詳情', { exact: true })).toHaveValue(couponDetails);
  await expect(page.locator('.asset-upload-preview')).toBeVisible();
  await page.getByRole('button', { name: '儲存', exact: true }).click();
  await expect(couponRow(page).getByRole('button', { name: '複製', exact: true })).toBeVisible();

  const firstAction = await openDesktopMenu(page);
  await firstAction.getByRole('combobox', { name: '選擇優惠券', exact: true }).selectOption({ label: couponName });
  await firstAction.getByLabel('動作標籤', { exact: true }).fill('查看甜點優惠');
  await page.locator('.rich-menu-preview .hotspot').first().click();

  const preview = page.getByRole('article', { name: '優惠券預覽', exact: true });
  await expect(preview).toContainText(couponName);
  await expect(preview).toContainText(couponDetails);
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
  const draw = preview.getByRole('button', { name: '模擬抽獎', exact: true });
  await draw.click();
  await expect(preview.getByText('模擬中獎', { exact: true })).toBeVisible();
  await expect(preview.getByRole('status')).toHaveText('已領取優惠券');
  await expect(draw).toHaveCount(0);

  await page.getByRole('button', { name: '返回', exact: true }).click();
  await openPreview('好友介紹練習券');
  const claim = preview.getByRole('button', { name: '領取優惠券', exact: true });
  await expect(claim).toHaveCount(0);
  await preview.getByRole('button', { name: '模擬介紹一位新好友', exact: true }).click();
  await claim.click();
  await expect(preview.getByRole('status')).toHaveText('已領取，2026-12-03 起可使用');
  await expect(claim).toHaveCount(0);
  await expect(preview.getByRole('button', { name: '模擬核銷', exact: true })).toHaveCount(0);
});

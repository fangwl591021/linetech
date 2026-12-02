import { expect, test } from '@playwright/test';

const cover = {
  name: 'referral-cover.png',
  mimeType: 'image/png',
  buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jH1sAAAAASUVORK5CYII=', 'base64'),
};

const couponSidebar = page => page.locator('.sidebar').getByRole('button', { name: '優惠券', exact: true });
const couponRow = (page, name) => page.locator('.asset-record').filter({ hasText: name });
const saveActions = page => page.locator('.coupon-flow-footer');
const couponPreview = page => page.getByRole('article', { name: '優惠券預覽', exact: true });
const returnToList = page => page.getByRole('button', { name: '返回', exact: true }).click();

async function newCoupon(page, type, name) {
  await page.getByRole('button', { name: '建立優惠券', exact: true }).click();
  await page.getByRole('button', { name: type, exact: true }).click();
  await page.getByLabel('優惠券名稱', { exact: true }).fill(name);
}

async function openPreview(page, name) {
  await couponRow(page, name).getByRole('button', { name: '預覽', exact: true }).click();
}

test('a winning customer opens and claims the coupon once, and the first win exhausts the lottery limit', async ({ page }) => {
  const title = '限一位中獎的教學券';
  await page.clock.setFixedTime(new Date('2026-12-02T04:00:00Z'));
  await page.addInitScript(() => { Math.random = () => 0; });
  await page.goto('/');
  await couponSidebar(page).click();
  await newCoupon(page, '抽獎', title);

  const probability = page.getByRole('combobox', { name: '中獎機率', exact: true });
  await probability.selectOption('1');
  const limit = page.getByRole('group', { name: '中獎人數上限', exact: true });
  const winnerLimit = limit.getByRole('textbox', { name: '中獎人數上限（人）', exact: true });
  await expect(limit.getByRole('radio', { name: '不限次數', exact: true })).toBeChecked();
  await expect(winnerLimit).toBeDisabled();
  await limit.getByRole('radio', { name: '有上限', exact: true }).check();
  await expect(saveActions(page).getByRole('button', { name: '儲存', exact: true })).toBeDisabled();
  await expect(winnerLimit).toHaveAttribute('maxlength', '6');
  await winnerLimit.fill('1');
  await saveActions(page).getByRole('button', { name: '儲存草稿', exact: true }).click();
  await couponRow(page, title).getByRole('button', { name: '編輯', exact: true }).click();
  await expect(probability).toHaveValue('1');
  await expect(winnerLimit).toHaveValue('1');
  await saveActions(page).getByRole('button', { name: '儲存', exact: true }).click();

  await openPreview(page, title);
  const preview = couponPreview(page);
  const draw = preview.getByRole('button', { name: '抽選碰運氣', exact: true });
  const claim = preview.getByRole('button', { name: '領取優惠券', exact: true });
  const redeem = preview.getByRole('button', { name: '模擬核銷', exact: true });
  await draw.click();
  await expect(preview).toContainText('中獎了！');
  await expect(claim).toBeHidden();
  const customer = preview.getByRole('combobox', { name: '模擬顧客', exact: true });
  const firstCustomer = await customer.inputValue();
  await preview.getByRole('button', { name: '模擬下一位顧客', exact: true }).click();
  await expect(customer).not.toHaveValue(firstCustomer);
  const secondCustomer = await customer.inputValue();
  await expect(preview).toContainText('中獎名額已滿');
  await expect(draw).toBeHidden();
  await expect(claim).toBeHidden();
  await expect(redeem).toBeHidden();

  await customer.selectOption(firstCustomer);
  await preview.getByRole('button', { name: '打開優惠券', exact: true }).click();
  await expect(redeem).toBeHidden();
  await claim.click();
  await expect(redeem).toBeVisible();

  await returnToList(page);
  await openPreview(page, title);
  await expect(draw).toBeHidden();
  await expect(redeem).toBeVisible();

  await customer.selectOption(secondCustomer);
  await expect(preview).toContainText('中獎名額已滿');
  await expect(draw).toBeHidden();
  await expect(claim).toBeHidden();
  await expect(redeem).toBeHidden();
  await customer.selectOption(firstCustomer);
  await expect(redeem).toBeVisible();
});

test('a losing draw never reveals a coupon or gives the same customer another attempt', async ({ page }) => {
  const title = '未中獎流程驗證券';
  await page.clock.setFixedTime(new Date('2026-12-02T04:00:00Z'));
  await page.addInitScript(() => { Math.random = () => 0.99; });
  await page.goto('/');
  await couponSidebar(page).click();
  await newCoupon(page, '抽獎', title);
  await page.getByRole('combobox', { name: '中獎機率', exact: true }).selectOption('1');
  await page.getByLabel('優惠券圖片', { exact: true }).setInputFiles(cover);
  await saveActions(page).getByRole('button', { name: '儲存', exact: true }).click();

  await openPreview(page, title);
  const preview = couponPreview(page);
  const draw = preview.getByRole('button', { name: '抽選碰運氣', exact: true });
  await draw.click();
  await expect(preview).toContainText(/沒中|未中獎/);
  await expect(preview.getByRole('img', { name: '優惠券主要圖片', exact: true })).toBeHidden();
  await expect(preview.getByRole('button', { name: '打開優惠券', exact: true })).toBeHidden();
  await expect(preview.getByRole('button', { name: '領取優惠券', exact: true })).toBeHidden();
  await returnToList(page);
  await openPreview(page, title);
  await expect(draw).toBeHidden();
  await expect(preview).toContainText(/沒中|未中獎/);
});

test('referral setup requires a landing image and both eligible roles can redeem after introductions close', async ({ page }) => {
  const title = '好友介紹雙方優惠券';
  const notice = '請從本介紹頁首次加入好友。';
  await page.clock.setFixedTime(new Date('2026-12-04T03:59:00Z'));
  await page.goto('/');
  await couponSidebar(page).click();
  await newCoupon(page, '好友介紹', title);

  await page.getByLabel('介紹開始日期', { exact: true }).fill('2026-12-03');
  await page.getByLabel('介紹結束日期', { exact: true }).fill('2026-12-04');
  await page.getByRole('group', { name: '介紹期間', exact: true })
    .getByLabel('結束時間', { exact: true }).fill('12:00');
  await page.getByLabel('注意事項', { exact: true }).fill(notice);
  const period = page.getByRole('group', { name: '自領取日起的有效期間', exact: true });
  await expect(period.getByRole('radio', { name: '7天', exact: true })).toBeChecked();
  await period.getByRole('radio', { name: '自訂', exact: true }).check();
  const days = period.getByLabel('自訂有效天數', { exact: true });
  await days.fill('2');
  const distribution = page.getByRole('group', { name: '可領取數量', exact: true });
  const cap = distribution.getByRole('combobox', { name: '可領取張數', exact: true });
  await expect(distribution.getByRole('radio', { name: '不限次數', exact: true })).toBeChecked();
  await expect(cap).toBeDisabled();
  await distribution.getByRole('radio', { name: '有上限', exact: true }).check();
  await expect(cap.getByRole('option')).toHaveCount(30);
  await cap.selectOption('1');
  const save = saveActions(page).getByRole('button', { name: '儲存', exact: true });
  await expect(save).toBeDisabled();
  await page.getByLabel('首頁圖片', { exact: true }).setInputFiles(cover);
  await expect(save).toBeEnabled();
  await saveActions(page).getByRole('button', { name: '儲存草稿', exact: true }).click();

  await page.reload();
  await couponSidebar(page).click();
  await couponRow(page, title).getByRole('button', { name: '編輯', exact: true }).click();
  await expect(page.getByLabel('注意事項', { exact: true })).toHaveValue(notice);
  await expect(days).toHaveValue('2');
  await expect(cap).toHaveValue('1');
  await save.click();

  await openPreview(page, title);
  const preview = couponPreview(page);
  const referralPage = preview.getByRole('region', { name: '好友介紹頁', exact: true });
  const share = preview.getByRole('button', { name: '分享介紹頁', exact: true });
  const claim = preview.getByRole('button', { name: '領取優惠券', exact: true });
  const redeem = preview.getByRole('button', { name: '模擬核銷', exact: true });
  const role = preview.getByRole('combobox', { name: '查看身分', exact: true });
  await expect(claim).toBeHidden();
  await share.click();
  await expect(referralPage).toContainText(notice);
  await referralPage.getByRole('button', { name: '模擬曾加入過的好友', exact: true }).click();
  await expect(referralPage).toContainText('曾加入過官方帳號，無法領取這張優惠券。');
  await expect(claim).toBeHidden();
  await referralPage.getByRole('button', { name: '模擬從其他管道加入', exact: true }).click();
  await expect(referralPage).toContainText('需透過介紹頁加入官方帳號，才能領取這張優惠券。');
  await expect(claim).toBeHidden();

  await referralPage.getByRole('button', { name: '模擬首次加入好友', exact: true }).click();
  await expect(preview).toContainText(/通知介紹者|自動領券提醒/);
  const invitee = await role.getByRole('option', { name: /^被介紹者/ }).last().getAttribute('value');
  await role.selectOption(invitee);
  await claim.click();
  await expect(preview).toContainText('2026-12-05 起可使用');
  await expect(redeem).toBeHidden();
  await expect(claim).toBeHidden();
  await role.selectOption({ label: '介紹者' });
  await claim.click();
  await expect(preview).toContainText('2026-12-05 起可使用');
  await expect(claim).toBeHidden();
  await expect(redeem).toBeHidden();

  await share.click();
  await referralPage.getByRole('button', { name: '模擬首次加入好友', exact: true }).click();
  await expect(claim).toBeHidden();
  await role.selectOption({ label: '被介紹者 2' });
  await expect(claim).toBeVisible();
  await role.selectOption({ label: '介紹者' });

  await page.clock.setFixedTime(new Date('2026-12-04T04:01:00Z'));
  await returnToList(page);
  await expect(couponRow(page, title)).toContainText('介紹時間結束');
  await openPreview(page, title);
  await expect(share).toBeHidden();
  await expect(redeem).toBeHidden();

  await page.clock.setFixedTime(new Date('2026-12-04T16:00:00Z'));
  await returnToList(page);
  await openPreview(page, title);
  await role.selectOption(invitee);
  await expect(redeem).toBeVisible();

  await page.clock.setFixedTime(new Date('2026-12-06T15:59:00Z'));
  await returnToList(page);
  await openPreview(page, title);
  await role.selectOption({ label: '介紹者' });
  await redeem.click();
  await expect(preview).toContainText('已核銷');
  await expect(redeem).toBeHidden();

  await page.clock.setFixedTime(new Date('2026-12-06T16:00:00Z'));
  await returnToList(page);
  await expect(couponRow(page, title)).toContainText(/已結束|過期/);
  await openPreview(page, title);
  await role.selectOption(invitee);
  await expect(redeem).toBeHidden();
  await expect(preview).toContainText('已超過優惠券使用期間');
});

test('the referral share action opens a preselected message and omits feed posting', async ({ page }) => {
  const title = '透過訊息分享的好友介紹券';
  await page.clock.setFixedTime(new Date('2026-12-02T04:00:00Z'));
  await page.goto('/');
  await couponSidebar(page).click();
  await newCoupon(page, '好友介紹', title);
  await page.getByLabel('首頁圖片', { exact: true }).setInputFiles(cover);
  await saveActions(page).getByRole('button', { name: '儲存', exact: true }).click();

  await expect(page.getByRole('button', { name: '設定圖文選單', exact: true })).toBeVisible();
  await page.getByRole('button', { name: '以訊息傳送', exact: true }).click();
  const couponChoice = page.getByRole('combobox', { name: '選擇優惠券', exact: true });
  await expect(couponChoice.locator('option:checked')).toHaveText(title);
  await page.getByRole('button', { name: '下一步', exact: true }).click();
  await expect(page.getByRole('checkbox', { name: '同步張貼至貼文串', exact: true })).toBeDisabled();
  await page.locator('.broadcast-latest-header button').click();
  await returnToList(page);
  await expect(couponRow(page, title).getByRole('button', { name: '預覽', exact: true })).toBeVisible();
});

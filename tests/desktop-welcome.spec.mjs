import { expect, test } from '@playwright/test';

const featureName = '加入好友的歡迎訊息';

const desktop = page => page.getByRole('main');
const desktopCustomer = page => page.getByRole('region', { name: '顧客聊天室測試', exact: true });
const mobile = page => page.locator('.oa-mobile-device');
const composer = page => desktop(page).locator('.auto-reply-message-slots');
const picker = page => page.getByRole('dialog', { name: '選擇訊息類型', exact: true });
const greeting = scope => scope.getByRole('textbox', { name: /^(回應|歡迎)訊息 1$/ });
const follow = scope => scope.getByRole('button', { name: '模擬加入好友', exact: true }).click();

async function openDesktopWelcome(page) {
  await page.locator('.sidebar').getByRole('button', { name: featureName, exact: true }).click();
}

async function openMobileWelcome(page) {
  await page.getByRole('button', { name: '手機版', exact: true }).click();
  await page.locator('.mobile-home-grid').getByRole('button', { name: /^加入好友\s*的歡迎訊息$/ }).click();
}

async function addMessage(page, type) {
  await composer(page).getByRole('button', { name: '新增', exact: true }).click();
  await picker(page).getByRole('button', { name: type, exact: true }).click();
}

test('desktop welcomes new friends using saved content, shares the switch, and accepts mobile edits', async ({ page }) => {
  const legacyMessage = '先前建立的純文字歡迎訊息';
  const newMessage = '您好，[好友顯示名稱]！歡迎加入[帳號名稱]。';
  const rendered = '您好，王小明！歡迎加入康立全球智能系統。';
  const mobileEdit = '手機更新的歡迎訊息';
  await page.addInitScript(welcome => {
    const key = 'linetech.training.reply.v1';
    if (!localStorage.getItem(key)) {
      localStorage.setItem(key, JSON.stringify({ welcome: [welcome], welcomeEnabled: true, autoEnabled: false }));
    }
  }, legacyMessage);
  await page.goto('/');
  await openDesktopWelcome(page);

  const customer = desktopCustomer(page);
  const chat = customer.locator('.customer-chat');
  await expect(greeting(desktop(page))).toHaveValue(legacyMessage);
  await greeting(desktop(page)).fill(newMessage);
  await follow(customer);
  await expect(chat).toContainText(legacyMessage);
  await expect(chat).not.toContainText(rendered);

  await desktop(page).getByRole('button', { name: '預覽', exact: true }).click();
  const preview = page.getByRole('dialog', { name: '預覽', exact: true });
  await expect(preview).toContainText('您好，{Nickname}！歡迎加入康立全球智能系統。');
  await preview.getByRole('button', { name: '關閉預覽', exact: true }).click();

  await desktop(page).getByRole('button', { name: '儲存', exact: true }).click();
  await customer.getByRole('button', { name: '清空對話', exact: true }).click();
  await customer.getByRole('button', { name: '模擬解除封鎖', exact: true }).click();
  await expect(chat).toContainText(rendered);
  await expect(chat).not.toContainText(legacyMessage);

  const enabledSwitch = desktop(page).getByRole('switch', { name: featureName, exact: true });
  await expect(enabledSwitch).toBeChecked();
  await enabledSwitch.uncheck();
  await customer.getByRole('button', { name: '清空對話', exact: true }).click();
  await follow(customer);
  await expect(chat).not.toContainText(rendered);
  await customer.getByRole('button', { name: '模擬解除封鎖', exact: true }).click();
  await expect(chat).not.toContainText(rendered);

  await openMobileWelcome(page);
  await expect(greeting(mobile(page))).toHaveValue(newMessage);
  await follow(page);
  await expect(page.locator('.customer-chat')).not.toContainText(rendered);
  await greeting(mobile(page)).fill(mobileEdit);
  await mobile(page).getByRole('button', { name: '儲存', exact: true }).click();

  await page.getByRole('button', { name: '電腦版', exact: true }).click();
  await openDesktopWelcome(page);
  await expect(enabledSwitch).not.toBeChecked();
  await expect(greeting(desktop(page))).toHaveValue(mobileEdit);
  await enabledSwitch.check();
  await follow(customer);
  await expect(chat).toContainText(mobileEdit);
});

test('desktop welcome composer offers five slots and delivers saved assets and survey in order', async ({ page }) => {
  const coupon = {
    id: 'desktop-welcome-coupon', type: '無條件', name: '新好友優惠券', status: 'saved',
    start: '2026-12-01', end: '2026-12-31', details: '', image: '',
    publicListing: false, singleUse: true, code: '', condition: '', chance: '', winnerLimit: '', referrals: '1',
  };
  const photo = {
    name: 'desktop-welcome.png',
    mimeType: 'image/png',
    buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jH1sAAAAASUVORK5CYII=', 'base64'),
  };
  await page.clock.setFixedTime(new Date('2026-12-02T04:00:00Z'));
  await page.addInitScript(saved => {
    localStorage.setItem('linetech.training.assets.v1', JSON.stringify({ coupons: [saved], richMessages: [], reward: null }));
  }, coupon);
  await page.goto('/');
  await openDesktopWelcome(page);

  const slots = composer(page).getByRole('listitem');
  await expect(slots).toHaveCount(5);
  await greeting(desktop(page)).fill('以下是新好友專屬福利');
  await composer(page).getByRole('button', { name: '新增', exact: true }).click();
  for (const type of ['文字', '照片', '圖文訊息', '多頁訊息', '影片', '優惠券', '進階影片訊息', '貼圖', '語音訊息', '問卷調查']) {
    await expect(picker(page).getByRole('button', { name: type, exact: true })).toBeVisible();
  }
  await picker(page).getByRole('button', { name: '照片', exact: true }).click();
  await composer(page).getByLabel('選擇照片', { exact: true }).setInputFiles(photo);
  await addMessage(page, '優惠券');
  await composer(page).getByRole('combobox', { name: '選擇優惠券', exact: true }).selectOption(coupon.id);
  await addMessage(page, '問卷調查');
  await composer(page).getByRole('combobox', { name: '選擇問卷調查', exact: true }).selectOption('welcome-preferences');

  await desktop(page).getByRole('button', { name: '預覽', exact: true }).click();
  const preview = page.getByRole('dialog', { name: '預覽', exact: true });
  await expect(preview.getByRole('img', { name: /照片/ })).toBeVisible();
  await expect(preview).toContainText(coupon.name);
  await expect(preview).toContainText('好友偏好調查');
  await preview.getByRole('button', { name: '關閉預覽', exact: true }).click();

  await desktop(page).getByRole('button', { name: '儲存', exact: true }).click();
  await follow(desktopCustomer(page));
  const bubbles = desktopCustomer(page).locator('.customer-chat .customer-bubble.oa');
  await expect(bubbles).toHaveCount(4);
  await expect(bubbles.nth(0)).toHaveText('以下是新好友專屬福利');
  await expect(bubbles.nth(1).getByRole('img', { name: /照片/ })).toBeVisible();
  await bubbles.nth(2).getByRole('button', { name: coupon.name, exact: true }).click();
  await expect(desktopCustomer(page).getByRole('article', { name: '優惠券預覽', exact: true })).toContainText(coupon.name);
  await desktopCustomer(page).getByRole('button', { name: '返回聊天室', exact: true }).click();
  const survey = bubbles.nth(3);
  const submitSurvey = survey.getByRole('button', { name: '送出答案', exact: true });
  await expect(submitSurvey).toBeDisabled();
  await survey.getByRole('radio', { name: '新品消息', exact: true }).check();
  await submitSurvey.click();
  await expect(survey.getByRole('status')).toContainText('已送出答案');

  await openMobileWelcome(page);
  await expect(mobile(page).getByRole('combobox', { name: '選擇優惠券', exact: true })).toHaveValue(coupon.id);
  await expect(mobile(page).getByRole('combobox', { name: '選擇問卷調查', exact: true })).toHaveValue('welcome-preferences');
  await follow(page);
  const mobileBubbles = page.locator('.customer-chat .customer-bubble.oa');
  await expect(mobileBubbles).toHaveCount(4);
  await expect(mobileBubbles.nth(1).getByRole('img', { name: /照片/ })).toBeVisible();
  await expect(mobileBubbles.nth(2).getByRole('button', { name: coupon.name, exact: true })).toBeVisible();

  const editedIntroduction = '手機更新的優惠與調查說明';
  await greeting(mobile(page)).fill(editedIntroduction);
  await mobile(page).getByRole('button', { name: '儲存', exact: true }).click();
  await page.getByRole('button', { name: '電腦版', exact: true }).click();
  await page.reload();
  await openDesktopWelcome(page);
  await expect(greeting(desktop(page))).toHaveValue(editedIntroduction);
  await expect(composer(page).getByRole('img', { name: /照片/ })).toBeVisible();
  await expect(composer(page).getByRole('combobox', { name: '選擇優惠券', exact: true })).toHaveValue(coupon.id);
  await expect(composer(page).getByRole('combobox', { name: '選擇問卷調查', exact: true })).toHaveValue('welcome-preferences');
});

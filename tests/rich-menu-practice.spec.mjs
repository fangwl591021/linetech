import { expect, test } from '@playwright/test';

test('desktop rich-menu keywords use saved typed auto-replies and open linked coupons in the phone simulation', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-02T04:00:00Z'));
  await page.addInitScript(() => {
    const id = 'rich-menu-practice-coupon';
    localStorage.setItem('linetech.training.assets.v1', JSON.stringify({
      coupons: [{
        id, name: '熱區顧客優惠券', status: 'saved', type: '無條件', start: '2026-11-30', end: '2027-01-01',
        details: '出示畫面', image: '', publicListing: false, singleUse: true, code: '', condition: '',
        chance: '', winnerLimit: '', referrals: '',
      }], richMessages: [], reward: null,
    }));
    localStorage.setItem('linetech.training.reply.v1', JSON.stringify({
      autoEnabled: true, rules: [{
        id: 'menu-keyword-rule', title: '桌機圖文選單關鍵字', enabled: true, mode: '關鍵字', keyword: '預約',
        keywords: ['預約'], reply: '王小明您好，已收到預約詢問',
        replyMessages: [
          { id: 'typed-1', type: '文字', value: '[好友顯示名稱]您好，已收到預約詢問' },
          { id: 'typed-2', type: '優惠券', value: id, name: '熱區顧客優惠券' },
        ],
      }],
    }));
  });
  await page.goto('/');
  await page.locator('.sidebar').getByRole('button', { name: '圖文選單', exact: true }).click();
  await page.getByRole('button', { name: '建立圖文選單', exact: true }).click();
  const area = page.locator('.action-card').first();
  await area.getByLabel('類型', { exact: true }).selectOption('text');
  await area.getByPlaceholder('輸入點擊後傳送的文字').fill('預約');
  const simulator = page.locator('.simulator-panel');
  await simulator.getByRole('button', { name: '熱區 A', exact: true }).click();
  await expect(simulator.locator('.user-bubble')).toHaveText(['預約']);
  await expect(simulator.locator('.phone-practice-auto-reply')).toHaveCount(2);
  await expect(simulator.locator('.phone-practice-auto-reply').first()).toContainText('王小明您好，已收到預約詢問');
  await simulator.getByRole('button', { name: '熱區顧客優惠券', exact: true }).click();
  await expect(simulator.getByRole('article', { name: '優惠券預覽', exact: true })).toContainText('熱區顧客優惠券');
  await simulator.getByRole('button', { name: '關閉優惠券預覽', exact: true }).click();

  await simulator.getByLabel('顧客訊息', { exact: true }).fill('沒有設定的詢問');
  await simulator.getByRole('button', { name: '傳送', exact: true }).click();
  await expect(simulator.locator('.user-bubble')).toHaveText(['預約', '沒有設定的詢問']);
  await expect(simulator.locator('.phone-practice-auto-reply')).toHaveCount(2);
});

test('configured reward hotspots share points and a single earned coupon between desktop and mobile', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-02T04:00:00Z'));
  await page.addInitScript(() => {
    const id = 'stamp-practice-coupon';
    localStorage.setItem('linetech.training.assets.v1', JSON.stringify({
      coupons: [{
        id, name: '集滿五點禮', status: 'saved', type: '無條件', start: '2026-11-30', end: '2028-01-01',
        details: '門市使用', image: '', publicListing: false, singleUse: true, code: '', condition: '',
        chance: '', winnerLimit: '', referrals: '',
      }],
      reward: { color: '#168644', goal: 5, expiry: '最後一次使用後 6 個月', couponId: id, published: true },
    }));
    localStorage.setItem('linetech.richmenu.v01', JSON.stringify({
      templateId: 'large-6', actions: {
        A: { id: 'A', type: 'reward', value: 'reward' },
        B: { id: 'B', type: 'reward', value: '舊稿自由文字集點卡' },
      },
    }));
    localStorage.setItem('linetech.mobile.menu.v2', JSON.stringify({
      templateId: 'large-6',
      imageDataUrl: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jH1sAAAAASUVORK5CYII=',
      imageName: '集點卡測試',
      config: { title: '集點卡', start: '2026-12-01T00:00', end: '2026-12-20T23:59', barText: '選單', show: true,
        actions: { A: { type: 'reward', value: 'reward', label: '' } } },
    }));
  });
  await page.goto('/');
  await page.locator('.sidebar').getByRole('button', { name: '圖文選單', exact: true }).click();
  const phone = page.locator('.simulator-panel');
  await phone.getByRole('button', { name: '熱區 B', exact: true }).click();
  await expect(phone).toContainText('舊稿自由文字集點卡');
  await phone.getByRole('button', { name: '熱區 A', exact: true }).click();
  const desktopReward = phone.getByRole('region', { name: '顧客集點卡練習', exact: true });
  await expect(desktopReward.getByRole('button', { name: '領取滿點禮', exact: true })).toBeDisabled();
  for (let count = 0; count < 2; count++) {
    await desktopReward.getByRole('button', { name: '模擬發放 1 點', exact: true }).click();
  }
  await expect(desktopReward.getByRole('status')).toHaveText('2 / 5 點');
  await expect(desktopReward).toContainText('2027/06/02');

  await page.getByRole('button', { name: '手機版', exact: true }).click();
  const mobile = page.locator('.customer-practice');
  await mobile.getByRole('button', { name: '熱區 A', exact: true }).click();
  const mobileReward = mobile.getByRole('region', { name: '集點卡練習', exact: true });
  await expect(mobileReward.getByRole('status')).toHaveText('2 / 5 點');
  for (let count = 2; count < 5; count++) {
    await mobileReward.getByRole('button', { name: '模擬發放 1 點', exact: true }).click();
  }
  await mobileReward.getByRole('button', { name: '領取滿點禮', exact: true }).click();
  const coupon = mobile.getByRole('article', { name: '優惠券預覽', exact: true });
  await expect(coupon).toContainText('集滿五點禮');
  await coupon.getByRole('button', { name: '模擬核銷', exact: true }).click();
  await expect(coupon).toContainText('已核銷');

  await page.getByRole('button', { name: '電腦版', exact: true }).click();
  await page.locator('.sidebar').getByRole('button', { name: '圖文選單', exact: true }).click();
  await phone.getByRole('button', { name: '熱區 A', exact: true }).click();
  await desktopReward.getByRole('button', { name: '查看已領取的滿點禮', exact: true }).click();
  await expect(desktopReward.getByRole('article', { name: '優惠券預覽', exact: true })).toContainText('已核銷');
});

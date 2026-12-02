import { expect, test } from '@playwright/test';

const broadcast = page => page.locator('.broadcast-latest-screen');
const button = (page, name) => broadcast(page).getByRole('button', { name, exact: true });

async function openMobileBroadcast(page) {
  await page.goto('/');
  await page.getByRole('button', { name: '手機版', exact: true }).click();
  await page.locator('.mobile-home-grid').getByRole('button', { name: '群發訊息', exact: true }).click();
}

async function setFirstText(page, content) {
  await button(page, '建立新訊息').click();
  const picker = broadcast(page).getByRole('dialog', { name: '選擇訊息類型', exact: true });
  await picker.getByRole('button', { name: '文字', exact: true }).click();
  await broadcast(page).getByPlaceholder('輸入文字', { exact: true }).fill(content);
}

function waveFile() {
  const buffer = Buffer.alloc(844, 128);
  buffer.write('RIFF', 0);
  buffer.writeUInt32LE(836, 4);
  buffer.write('WAVEfmt ', 8);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20);
  buffer.writeUInt16LE(1, 22);
  buffer.writeUInt32LE(8000, 24);
  buffer.writeUInt32LE(8000, 28);
  buffer.writeUInt16LE(1, 32);
  buffer.writeUInt16LE(8, 34);
  buffer.write('data', 36);
  buffer.writeUInt32LE(800, 40);
  return { name: 'broadcast-demo.wav', mimeType: 'audio/wav', buffer };
}

test('broadcast supports all picker formats, media, test delivery and a Taiwan-time filtered schedule', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-12-02T04:00:00Z') });
  await page.addInitScript(() => {
    const coupon = {
      id: 'broadcast-demo-coupon', name: '群發練習優惠券', status: 'saved', type: '無條件',
      start: '2026-12-01', end: '2026-12-10', details: '出示畫面', image: '',
      publicListing: false, singleUse: true, code: '', condition: '', chance: '', winnerLimit: '', referrals: '',
    };
    localStorage.setItem('linetech.training.assets.v1', JSON.stringify({ coupons: [coupon] }));
  });
  await openMobileBroadcast(page);
  await button(page, '建立新訊息').click();
  const picker = broadcast(page).getByRole('dialog', { name: '選擇訊息類型', exact: true });
  await expect(picker.locator('.broadcast-type-grid button')).toHaveText([
    '文字', '照片', '圖文訊息', '多頁訊息', '影片', '優惠券', '進階影片訊息', '貼圖', '語音訊息', '問卷調查',
  ]);
  await picker.getByRole('button', { name: '文字', exact: true }).click();
  await broadcast(page).getByPlaceholder('輸入文字', { exact: true }).fill('十二點零一預約練習');
  await button(page, '新增').first().click();
  await picker.getByRole('button', { name: '語音訊息', exact: true }).click();
  await broadcast(page).getByLabel('選擇語音訊息', { exact: true }).setInputFiles(waveFile());
  await expect(broadcast(page).locator('audio')).toHaveCount(1);
  await button(page, '新增').click();
  await picker.getByRole('button', { name: '優惠券', exact: true }).click();
  await broadcast(page).getByRole('combobox', { name: '選擇優惠券', exact: true }).selectOption('broadcast-demo-coupon');
  await button(page, '下一步').click();

  await button(page, '傳送測試訊息').click();
  const testDialog = broadcast(page).getByRole('dialog', { name: '傳送測試訊息', exact: true });
  await testDialog.getByLabel('測試對象').selectOption('所有管理成員');
  await testDialog.getByRole('button', { name: '模擬傳送', exact: true }).click();
  await expect(testDialog.getByRole('status')).toContainText('所有管理成員');
  await expect(testDialog.locator('audio')).toHaveCount(1);
  await testDialog.getByRole('button', { name: '群發練習優惠券', exact: true }).click();
  await expect(testDialog.getByRole('article', { name: '優惠券預覽', exact: true })).toContainText('群發練習優惠券');
  await testDialog.getByRole('button', { name: '返回測試訊息', exact: true }).click();
  await testDialog.getByRole('button', { name: '關閉傳送測試訊息', exact: true }).click();

  await broadcast(page).getByRole('radio', { name: '依屬性篩選', exact: true }).check();
  await expect(button(page, '傳送')).toBeDisabled();
  await broadcast(page).getByLabel('教學好友數').selectOption('120');
  await broadcast(page).getByRole('combobox', { name: '性別', exact: true }).selectOption('女性');
  await expect(broadcast(page)).toContainText('推測目標好友 60 位');
  await broadcast(page).getByRole('radio', { name: '預約傳送', exact: true }).check();
  await broadcast(page).getByLabel('預約日期與時間（台灣）').fill('2026-12-02T12:01');
  await button(page, '傳送').click();
  await expect(broadcast(page).locator('.broadcast-records')).toContainText('十二點零一預約練習');
  await broadcast(page).getByRole('button', { name: /十二點零一預約練習/ }).click();
  await expect(broadcast(page)).toContainText('取消預約並移至草稿');

  await page.clock.fastForward(61_000);
  await expect(broadcast(page)).toContainText('60 則');
  await expect(button(page, '取消預約並移至草稿')).toHaveCount(0);
  await button(page, '返回').click();
  await broadcast(page).getByLabel('訊息狀態').selectOption('已傳送');
  await expect(broadcast(page).locator('.broadcast-records')).toContainText('十二點零一預約練習');
});

test('preexisting broadcast drafts can be reopened and cancelled schedules remain editable', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2026-12-02T04:00:00Z'));
  await page.addInitScript(() => {
    if (localStorage.getItem('linetech.mobile.broadcast.v2')) return;
    localStorage.setItem('linetech.mobile.broadcast.v2', JSON.stringify([{
      id: 'old-draft', status: '草稿', slots: ['文字', null, null],
      values: { 0: '舊稿相容' }, photos: {}, scheduled: false, scheduleTime: '', audience: '所有好友',
      postToFeed: false, limitEnabled: false, limitCount: '12', updatedAt: '2026-12-01T00:00:00Z',
    }]));
  });
  await openMobileBroadcast(page);
  await broadcast(page).getByLabel('訊息狀態').selectOption('草稿');
  await broadcast(page).getByRole('button', { name: /舊稿相容/ }).click();
  await expect(broadcast(page).getByPlaceholder('輸入文字')).toHaveValue('舊稿相容');
  await button(page, '返回').click();

  await setFirstText(page, '將取消的預約');
  await button(page, '下一步').click();
  await broadcast(page).getByRole('radio', { name: '預約傳送', exact: true }).check();
  await broadcast(page).getByLabel('預約日期與時間（台灣）').fill('2026-12-03T12:01');
  await button(page, '傳送').click();
  await broadcast(page).getByRole('button', { name: /將取消的預約/ }).click();
  await button(page, '取消預約並移至草稿').click();
  await expect(broadcast(page).getByLabel('訊息狀態')).toHaveValue('草稿');
  await broadcast(page).getByRole('button', { name: /將取消的預約/ }).click();
  await expect(broadcast(page).getByPlaceholder('輸入文字')).toHaveValue('將取消的預約');
});

test('desktop and mobile use the same local broadcast drafts', async ({ page }) => {
  await page.goto('/');
  await page.locator('.sidebar').getByRole('button', { name: '群發訊息', exact: true }).click();
  await expect(broadcast(page)).toHaveClass(/broadcast-embedded/);
  await expect(page.getByRole('link', { name: '官方操作手冊', exact: true }))
    .toHaveAttribute('href', 'https://tw.linebiz.com/manual/line-official-account/oa-manager-sendmsg/');
  await setFirstText(page, '桌面與手機共用的草稿');
  await button(page, '儲存草稿').click();
  await expect(broadcast(page).locator('.broadcast-records')).toContainText('桌面與手機共用的草稿');

  await page.getByRole('button', { name: '手機版', exact: true }).click();
  await page.locator('.mobile-home-grid').getByRole('button', { name: '群發訊息', exact: true }).click();
  await broadcast(page).getByLabel('訊息狀態').selectOption('草稿');
  await broadcast(page).getByRole('button', { name: /桌面與手機共用的草稿/ }).click();
  await expect(broadcast(page).getByPlaceholder('輸入文字')).toHaveValue('桌面與手機共用的草稿');
});

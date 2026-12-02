import { expect, test } from '@playwright/test';

const menu = (page, title) => page.getByRole('navigation', { name: '教學功能' }).getByRole('button', { name: title, exact: true });
const tab = (page, title) => page.getByRole('navigation', { name: '主要導覽' }).getByRole('button', { name: title, exact: true });
const visibleHeading = (page, name) => expect(page.getByRole('heading', { name, exact: true })).toBeVisible();

async function practiceImage(page) {
  const encoded = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 20;
    const context = canvas.getContext('2d');
    context.fillStyle = '#19764b';
    context.fillRect(0, 0, 20, 20);
    return canvas.toDataURL('image/png').split(',')[1];
  });
  return { name: 'card.png', mimeType: 'image/png', buffer: Buffer.from(encoded, 'base64') };
}

test('desktop top navigation opens each workspace and allows returning to the teaching home', async ({ page }) => {
  await page.goto('/');
  for (const title of ['分析', '聊天', '商業簡介', 'LINE VOOM', '擴充功能', '開店幫手', 'OA Plus', '設定']) {
    await tab(page, title).click();
    await expect(tab(page, title)).toHaveAttribute('aria-current', 'page');
    await visibleHeading(page, title);
  }
  for (const title of ['通知', 'Help']) {
    await page.locator('.topbar').getByRole('button', { name: title, exact: true }).click();
    await visibleHeading(page, title);
  }
  await tab(page, '主頁').click();
  await expect(tab(page, '主頁')).toHaveAttribute('aria-current', 'page');
  await expect(page.getByRole('button', { name: '建立圖文選單' })).toBeVisible();
});

test('desktop publishes a survey and a two-page message that opens in mobile and returns to desktop', async ({ page }) => {
  await page.goto('/');
  await menu(page, '問卷調查').click();
  await page.getByRole('button', { name: '建立問卷調查' }).click();
  const submitSurvey = page.getByRole('button', { name: '儲存並啟用問卷' });
  await expect(submitSurvey).toBeDisabled();
  await page.getByLabel('問卷名稱').fill('門市體驗問卷');
  await page.getByLabel('單選問題').fill('想參加哪一場？');
  await page.getByLabel('選項 1').fill('平日下午');
  await page.getByLabel('選項 2').fill('平日下午');
  await expect(submitSurvey).toBeDisabled();
  await page.getByLabel('選項 2').fill('週末上午');
  await submitSurvey.click();
  await page.getByRole('button', { name: '查看問卷' }).click();
  await expect(page.getByText(/收到 0 份練習答案/)).toBeVisible();
  await page.getByRole('radio', { name: '週末上午' }).check();
  await page.getByRole('button', { name: '送出答案' }).click();
  await expect(page.getByText('已送出練習答案。')).toBeVisible();
  await expect(page.getByText(/收到 0 份練習答案/)).toBeVisible();

  await menu(page, '多頁訊息').click();
  await page.getByRole('button', { name: '建立多頁訊息' }).click();
  await page.getByLabel('多頁訊息名稱').fill('週末門市指南');
  const card1 = page.getByRole('group', { name: '頁面 1', exact: true });
  await card1.getByLabel('頁面標題').fill('活動報名');
  await card1.getByLabel('頁面說明').fill('填寫您的偏好。');
  await card1.getByLabel('頁面圖片', { exact: false }).setInputFiles(await practiceImage(page));
  await expect(card1.getByRole('img', { name: '頁面 1 圖片' })).toBeVisible();
  await card1.getByLabel('動作標籤').fill('填寫問卷');
  await card1.getByLabel('動作類型').selectOption('問卷調查');
  await card1.getByLabel('選擇問卷調查').selectOption({ label: '門市體驗問卷' });

  await page.getByRole('button', { name: '新增頁面' }).click();
  const card2 = page.getByRole('group', { name: '頁面 2', exact: true });
  await card2.getByLabel('頁面標題').fill('營業時段');
  await card2.getByLabel('頁面圖片', { exact: false }).setInputFiles(await practiceImage(page));
  await expect(card2.getByRole('img', { name: '頁面 2 圖片' })).toBeVisible();
  await card2.getByLabel('動作標籤').fill('查看時段');
  await card2.getByLabel('傳送文字').fill('週末上午十點營業');
  await page.getByRole('button', { name: '顧客預覽' }).click();
  await page.getByRole('button', { name: '查看時段' }).click();
  await expect(page.getByRole('status').filter({ hasText: '週末上午十點營業' })).toBeVisible();
  await page.getByRole('button', { name: '儲存', exact: true }).click();
  await expect(page.getByRole('region', { name: '多頁訊息清單' }).getByText('週末門市指南')).toBeVisible();

  await page.getByRole('button', { name: '手機版', exact: true }).click();
  await page.locator('.mobile-home-grid').getByRole('button', { name: '多頁訊息', exact: true }).click();
  await page.getByRole('button', { name: '週末門市指南', exact: true }).click();
  await expect(page.getByRole('article', { name: '第 1 張卡片' }).getByText('活動報名')).toBeVisible();
  await page.getByRole('button', { name: '下一頁', exact: true }).click();
  await expect(page.getByRole('article', { name: '第 2 張卡片' }).getByText('營業時段')).toBeVisible();
  await expect(page.getByRole('button', { name: '下一頁', exact: true })).toBeDisabled();
  await page.getByRole('button', { name: '返回', exact: true }).click();
  await page.getByRole('button', { name: '開啟電腦版多頁訊息' }).click();
  await visibleHeading(page, '多頁訊息');
  await expect(page.getByRole('region', { name: '多頁訊息清單' }).getByText('週末門市指南')).toBeVisible();
});

test('desktop OA Plus, shop, VOOM, and customer Q&A save usable training records', async ({ page }) => {
  await page.goto('/');
  await tab(page, '開店幫手').click();
  await page.getByRole('button', { name: '前往 OA Plus' }).click();
  await visibleHeading(page, 'OA Plus');
  await expect(page.getByRole('button', { name: '開啟開店幫手' })).toBeDisabled();
  await page.getByRole('button', { name: '啟用 OA Plus 練習' }).click();
  await page.getByRole('button', { name: '開啟開店幫手' }).click();
  await page.getByLabel('練習出貨地').fill('台北市練習門市');
  await page.getByRole('button', { name: '儲存出貨設定' }).click();
  await page.getByLabel('商品名稱').fill('門市帆布袋');
  await page.getByLabel('售價（元）').fill('240');
  await page.getByLabel('庫存數量').fill('4');
  await page.getByLabel('商品狀態').selectOption('published');
  await page.getByRole('button', { name: '儲存商品' }).click();
  await expect(page.getByText(/上架 · NT\$ 240 · 庫存 4/)).toBeVisible();
  await page.getByRole('button', { name: '編輯商品' }).click();
  await page.getByLabel('庫存數量').fill('3');
  await page.getByRole('button', { name: '儲存商品' }).click();
  await expect(page.getByText(/上架 · NT\$ 240 · 庫存 3/)).toBeVisible();

  await tab(page, 'LINE VOOM').click();
  await page.getByLabel('貼文內容').fill('今週門市營業時間');
  await page.getByLabel('顯示範圍').selectOption('好友');
  await page.getByRole('button', { name: '儲存草稿', exact: true }).click();
  await expect(page.getByText('草稿 · 好友')).toBeVisible();
  await page.getByRole('button', { name: '編輯貼文' }).click();
  await expect(page.getByLabel('貼文內容')).toHaveValue('今週門市營業時間');
  await page.getByRole('button', { name: '發布練習貼文' }).click();
  await expect(page.getByText('已發布 · 好友')).toBeVisible();

  await menu(page, 'AI 聊天機器人（β）').click();
  await page.getByLabel('比對詞').fill('營業');
  await page.getByLabel('回答').fill('上午十點開始。');
  await page.getByRole('button', { name: '儲存問答' }).click();
  await page.getByLabel('顧客提問').fill('何時開始營業？');
  await page.getByRole('button', { name: '測試回應' }).click();
  await expect(page.getByRole('status').filter({ hasText: '上午十點開始。' })).toBeVisible();

  await page.reload();
  await tab(page, '開店幫手').click();
  await expect(page.getByLabel('練習出貨地')).toHaveValue('台北市練習門市');
  await expect(page.getByText(/上架 · NT\$ 240 · 庫存 3/)).toBeVisible();
  await tab(page, 'LINE VOOM').click();
  await expect(page.getByText('已發布 · 好友')).toBeVisible();
});

import { expect, test } from '@playwright/test';

test('desktop sidebar highlights implemented modules even when another page is selected', async ({ page }) => {
  await page.goto('/');
  const sidebar = page.locator('.sidebar');
  const moduleButton = name => sidebar.getByRole('button', { name, exact: true });

  const populatedGroups = ['自動回應', '訊息項目', '推廣相關', '聊天室相關', '資料管理'];
  const implementedModules = [
    '群發訊息', '漸進式訊息', '自動回應訊息', 'AI 聊天機器人（β）', '圖文訊息', '進階影片訊息',
    '多頁訊息', '優惠券', '集點卡', '問卷調查', 'LINE Touch', '加入好友的歡迎訊息', '圖文選單', '受眾',
    '追蹤（LINE Tag）', '增加好友人數',
  ];
  const populatedEntries = [
    ...populatedGroups.map(name => sidebar.getByText(name, { exact: true })),
    ...implementedModules.map(moduleButton)
  ];
  for (const entry of populatedEntries) {
    await expect(entry).toHaveCSS('color', 'rgb(8, 123, 57)');
    await expect(entry).toHaveCSS('font-weight', '700');
  }

  const messageGroup = sidebar.getByText('訊息項目', { exact: true });
  await messageGroup.click();
  await expect(moduleButton('多頁訊息')).toBeHidden();
  await messageGroup.click();
  await expect(moduleButton('多頁訊息')).toBeVisible();

  const richMenu = moduleButton('圖文選單');
  const coupon = moduleButton('優惠券');
  await richMenu.click();
  await expect(richMenu).toHaveAttribute('aria-current', 'page');
  const selectedBackground = await richMenu.evaluate(button => getComputedStyle(button).backgroundColor);
  const unselectedBackground = await coupon.evaluate(button => getComputedStyle(button).backgroundColor);
  expect(selectedBackground).not.toBe(unselectedBackground);
  await coupon.click();
  await expect(page.getByRole('heading', { name: '優惠券', exact: true })).toBeVisible();
  await expect(sidebar.locator('[aria-current="page"]')).toHaveText('優惠券');
  await expect(coupon).toHaveCSS('background-color', selectedBackground);
  await expect(richMenu).toHaveCSS('background-color', unselectedBackground);
  await expect(richMenu).toHaveCSS('color', 'rgb(8, 123, 57)');
  await expect(richMenu).toHaveCSS('font-weight', '700');
});

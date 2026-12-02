import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';

const frameTitle = 'Menu Atelier 選單設計工作區';
const generatorFrame = page => page.frameLocator(`iframe[title="${frameTitle}"]`);
const generatorDialog = page => page.getByRole('dialog', { name: '選單生成器', exact: true });

async function desktopEditor(page) {
  await page.goto('/');
  await page.getByRole('button', { name: '電腦版', exact: true }).click();
  await page.getByRole('button', { name: '建立圖文選單', exact: true }).click();
}

async function mobileEditor(page) {
  await page.goto('/');
  await page.getByRole('button', { name: '手機版', exact: true }).click();
  await page.locator('.mobile-home-grid > button').nth(9).click();
  await page.locator('.mobile-fixed-action button').click();
}

async function openGenerator(page, templateName) {
  await page.getByRole('button', { name: '選單生成器', exact: true }).click();
  await expect(generatorDialog(page)).toBeVisible();
  const frame = generatorFrame(page);
  await expect(frame.locator('#applyToSimulator')).toBeAttached();
  if (templateName) {
    await frame.locator('.template-card').filter({ hasText: templateName }).click();
  } else {
    await frame.locator('.template-card').first().click();
  }
  await expect(frame.locator('#applyToSimulator')).toBeVisible();
  return frame;
}

async function changeGeometry(frame, values) {
  for (const [key, value] of Object.entries(values)) {
    await frame.locator(`#area_${key}`).fill(String(value));
    await frame.locator(`#area_${key}`).press('Tab');
  }
}

async function applyGenerator(page, frame) {
  await frame.locator('#applyToSimulator').click();
  await expect(generatorDialog(page)).toHaveCount(0);
}

async function expectImageDimensions(image, width, height) {
  await expect(image).toBeVisible();
  await expect.poll(() => image.evaluate(element => [element.naturalWidth, element.naturalHeight])).toEqual([width, height]);
}

test('desktop applies edited image, custom coordinates and both actions, then restores its editable design', async ({ page }) => {
  await desktopEditor(page);
  const frame = await openGenerator(page);
  const coversSwitcher = await page.locator('.teaching-mode-switcher').evaluate(element => {
    const box = element.getBoundingClientRect();
    return Boolean(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2)?.closest('.menu-generator-overlay'));
  });
  expect(coversSwitcher).toBe(true);
  await frame.locator('#projectName').fill('整合測試選單');
  await frame.locator('#itemLabel').fill('預約測試');
  await frame.locator('#actionValue').fill('我要預約整合測試');
  await changeGeometry(frame, { width: 800, x: 20, height: 800 });
  await frame.locator('#chatBarText').fill('服務選單');
  await frame.locator('.item-tab').nth(1).click();
  await frame.locator('#itemLabel').fill('查看網站');
  await frame.locator('#actionType').selectOption('uri');
  await frame.locator('#actionValue').fill('https://example.com/menu-test');
  await applyGenerator(page, frame);

  await expectImageDimensions(page.locator('.preview-menu img'), 2500, 1686);
  await expect(page.locator('.file-name')).toContainText('整合測試選單');
  await expect(page.locator('.chatbar strong')).toHaveText('服務選單');
  await expect(page.locator('.rich-menu-preview .hotspot')).toHaveCount(6);
  const geometry = await page.locator('.rich-menu-preview .hotspot').first().evaluate(element => ({ left: element.style.left, width: element.style.width }));
  expect(geometry).toEqual({ left: '0.8%', width: '32%' });
  await page.locator('.rich-menu-preview .hotspot').first().click();
  await expect(page.locator('.user-bubble')).toHaveText('我要預約整合測試');
  await page.locator('.rich-menu-preview .hotspot').nth(1).click();
  await expect(page.locator('.webview-body code')).toHaveText('https://example.com/menu-test');
  await page.locator('.webview-head button').click();
  await page.locator('.editor-toolbar').getByRole('button', { name: '儲存草稿', exact: true }).click();
  await expect(page.locator('.toast')).toHaveText('已儲存於本機瀏覽器');

  await page.reload();
  await page.getByRole('button', { name: '建立圖文選單', exact: true }).click();
  await expectImageDimensions(page.locator('.preview-menu img'), 2500, 1686);
  await expect(page.locator('.action-card').first().locator('input')).toHaveValue('我要預約整合測試');
  await page.getByRole('button', { name: '選單生成器', exact: true }).click();
  const restored = generatorFrame(page);
  await expect(restored.locator('#projectName')).toHaveValue('整合測試選單');
  await expect(restored.locator('#itemLabel')).toHaveValue('預約測試');
  await expect(restored.locator('#area_x')).toHaveValue('20');
  await expect(restored.locator('#area_width')).toHaveValue('800');
  await expect(restored.locator('#chatBarText')).toHaveValue('服務選單');
});

test('closing the generator discards unapplied edits and reopening keeps the applied design', async ({ page }) => {
  await desktopEditor(page);
  const frame = await openGenerator(page);
  await frame.locator('#itemLabel').fill('原本選單');
  await frame.locator('#actionValue').fill('原本訊息');
  await applyGenerator(page, frame);
  const previousImage = await page.locator('.preview-menu img').getAttribute('src');
  await page.getByRole('button', { name: '選單生成器', exact: true }).click();
  await generatorFrame(page).locator('#itemLabel').fill('取消的變更');
  await generatorFrame(page).locator('#actionValue').fill('不應套用的訊息');
  await page.getByRole('button', { name: '關閉選單生成器', exact: true }).click();
  await expect(page.locator('.preview-menu img')).toHaveAttribute('src', previousImage);
  await expect(page.locator('.action-card').first().locator('input')).toHaveValue('原本訊息');
  await page.getByRole('button', { name: '選單生成器', exact: true }).click();
  await expect(generatorFrame(page).locator('#itemLabel')).toHaveValue('原本選單');
  await expect(generatorFrame(page).locator('#actionValue')).toHaveValue('原本訊息');
});

test('desktop action and chat-bar edits survive reopening the generator for a visual change', async ({ page }) => {
  await desktopEditor(page);
  const frame = await openGenerator(page);
  await applyGenerator(page, frame);
  await page.locator('.action-card').first().locator('input').fill('從模擬器修改的訊息');
  await page.getByPlaceholder('輸入自訂文字', { exact: true }).fill('後台服務選單');
  await page.getByRole('button', { name: '選單生成器', exact: true }).click();
  const reopened = generatorFrame(page);
  await expect(reopened.locator('#actionValue')).toHaveValue('從模擬器修改的訊息');
  await expect(reopened.locator('#chatBarText')).toHaveValue('後台服務選單');
  await reopened.locator('#itemLabel').fill('重新設計按鈕');
  await applyGenerator(page, reopened);
  await expect(page.locator('.action-card').first().locator('input')).toHaveValue('從模擬器修改的訊息');
  await expect(page.locator('.chatbar strong')).toHaveText('後台服務選單');
  await page.locator('.rich-menu-preview .hotspot').first().click();
  await expect(page.locator('.user-bubble')).toHaveText('從模擬器修改的訊息');
});

test('desktop visual edits retain a coupon action but selecting another design replaces it even with matching message text', async ({ page }) => {
  await desktopEditor(page);
  const frame = await openGenerator(page);
  await expect(frame.locator('#actionValue')).toHaveValue('查看菜單');
  await applyGenerator(page, frame);
  const firstAction = page.locator('.action-card').first();
  await firstAction.locator('select').selectOption('coupon');
  await firstAction.locator('input').fill('教學優惠券');

  await page.getByRole('button', { name: '選單生成器', exact: true }).click();
  const visualEdit = generatorFrame(page);
  await visualEdit.locator('#style').selectOption('wave');
  await applyGenerator(page, visualEdit);
  await expect(firstAction.locator('select')).toHaveValue('coupon');
  await expect(firstAction.locator('input')).toHaveValue('教學優惠券');
  await page.locator('.rich-menu-preview .hotspot').first().click();
  await expect(page.locator('.sim-notice')).toContainText('教學優惠券');

  await page.getByRole('button', { name: '選單生成器', exact: true }).click();
  const replacement = generatorFrame(page);
  await replacement.locator('#backBtn').click();
  await replacement.locator('.template-card').filter({ hasText: '日常・手作烘焙' }).click();
  // Distinct catalog designs have distinct A defaults. Reuse the old text
  // deliberately: a new design must replace the coupon even when text matches.
  await replacement.locator('#actionValue').fill('查看菜單');
  await applyGenerator(page, replacement);
  await expect(page.locator('.file-name')).toContainText('日常・手作烘焙');
  await expect(firstAction.locator('select')).toHaveValue('text');
  await expect(firstAction.locator('input')).toHaveValue('查看菜單');
  await page.locator('.rich-menu-preview .hotspot').first().click();
  await expect(page.locator('.user-bubble')).toHaveText('查看菜單');
});

test('opening the desktop layout chooser without selecting another layout preserves the generated menu', async ({ page }) => {
  await desktopEditor(page);
  const frame = await openGenerator(page);
  await changeGeometry(frame, { width: 800, x: 20 });
  await applyGenerator(page, frame);
  const previousImage = await page.locator('.preview-menu img').getAttribute('src');
  await page.locator('.setting-row').first().getByRole('button', { name: '變更', exact: true }).click();
  await expect(page.locator('.template-modal')).toBeVisible();
  await expect(page.locator('.template-modal .template-card.selected')).toHaveCount(0);
  const apply = page.locator('.template-modal').getByRole('button', { name: '套用', exact: true });
  await expect(apply).toBeDisabled();
  await page.locator('.template-modal').getByRole('button', { name: '取消', exact: true }).click();
  await expect(page.locator('.template-modal')).toHaveCount(0);
  await expect(page.locator('.preview-menu img')).toHaveAttribute('src', previousImage);
  expect(await page.locator('.rich-menu-preview .hotspot').first().evaluate(element => element.style.left)).toBe('0.8%');
  await page.getByRole('button', { name: '選單生成器', exact: true }).click();
  await expect(generatorFrame(page).locator('#area_x')).toHaveValue('20');
});

test('overlapping areas block apply until corrected', async ({ page }) => {
  await desktopEditor(page);
  const frame = await openGenerator(page);
  await changeGeometry(frame, { width: 1000 });
  await expect(frame.locator('#validationNotice')).toContainText('重疊');
  await frame.locator('#applyToSimulator').click();
  await expect(frame.locator('#toast')).toContainText('重疊');
  await expect(generatorDialog(page)).toBeVisible();
  await expect(page.locator('.preview-menu img')).toHaveCount(0);
  await changeGeometry(frame, { width: 833 });
  await applyGenerator(page, frame);
  await expectImageDimensions(page.locator('.preview-menu img'), 2500, 1686);
});

test('mobile applies a small menu with labels and actions and preserves custom geometry in its draft', async ({ page }) => {
  await mobileEditor(page);
  const frame = await openGenerator(page, '暮光・餐酒小館');
  await frame.locator('#projectName').fill('手機生成草稿');
  await frame.locator('#itemLabel').fill('手機預約');
  await frame.locator('#actionValue').fill('手機預約測試');
  await frame.locator('#chatBarText').fill('手機服務');
  await changeGeometry(frame, { width: 780, x: 20, height: 800 });
  await frame.locator('.item-tab').nth(1).click();
  await frame.locator('#itemLabel').fill('電話預約');
  await frame.locator('#actionType').selectOption('uri');
  await frame.locator('#actionValue').fill('tel:+886212345678');
  await applyGenerator(page, frame);

  await expectImageDimensions(page.locator('.mobile-selected-preview img'), 2500, 843);
  await expect(page.locator('.linetech-label-summary')).toContainText('手機預約');
  await expect(page.locator('.mobile-next-area button')).toBeEnabled();
  await page.locator('.mobile-next-area button').click();
  await expect(page.locator('.menu-practice-screen')).toContainText('內容設定（2/3）');
  const actions = page.locator('.menu-practice-body .official-form-section');
  await expect(actions).toHaveCount(3);
  await expect(actions.nth(0).locator('select')).toHaveValue('text');
  await expect(actions.nth(0).locator('input')).toHaveValue('手機預約測試');
  await expect(actions.nth(1).locator('select')).toHaveValue('url');
  await expect(actions.nth(1).locator('input').nth(0)).toHaveValue('tel:+886212345678');
  await expect(actions.nth(1).locator('input').nth(1)).toHaveValue('電話預約');
  await page.getByRole('button', { name: '熱區 A', exact: true }).click();
  await expect(page.locator('.customer-chat')).toContainText('手機預約測試');
  await page.getByRole('button', { name: '儲存本機教學草稿', exact: true }).click();
  await expect(page.locator('.menu-tw-record')).toHaveCount(1);

  await page.reload();
  await page.locator('.mobile-home-grid > button').nth(9).click();
  await page.getByRole('tab', { name: '待設定', exact: true }).click();
  await page.locator('.menu-tw-record').click();
  await expectImageDimensions(page.locator('.mobile-selected-preview img'), 2500, 843);
  await expect(page.locator('.linetech-label-summary')).toContainText('手機預約');
  const geometry = await page.locator('.mobile-area-label').first().evaluate(element => ({ left: element.style.left, width: element.style.width }));
  expect(geometry).toEqual({ left: '0.8%', width: '31.2%' });
  await page.getByRole('button', { name: '選單生成器', exact: true }).click();
  await expect(generatorFrame(page).locator('#projectName')).toHaveValue('手機生成草稿');
  await expect(generatorFrame(page).locator('#itemLabel')).toHaveValue('手機預約');
  await expect(generatorFrame(page).locator('#area_x')).toHaveValue('20');
  await expect(generatorFrame(page).locator('#area_width')).toHaveValue('780');
  await page.getByRole('button', { name: '關閉選單生成器', exact: true }).click();
  await page.locator('.mobile-next-area button').click();
  await expect(actions.nth(1).locator('input').nth(1)).toHaveValue('電話預約');
});

test('mobile action and chat-bar edits survive a later generator visual change', async ({ page }) => {
  await mobileEditor(page);
  const frame = await openGenerator(page, '暮光・餐酒小館');
  await applyGenerator(page, frame);
  await page.locator('.mobile-next-area button').click();
  await page.locator('.menu-practice-body .official-form-section').first().locator('input').fill('手機設定頁的新訊息');
  await page.locator('.menu-practice-footer button').click();
  await page.getByLabel('選單列顯示文字', { exact: true }).fill('手機新選單列');
  await page.locator('.menu-practice-screen .oa-mobile-header button').click();
  await page.locator('.menu-practice-screen .oa-mobile-header button').click();
  await page.getByRole('button', { name: '選單生成器', exact: true }).click();
  const reopened = generatorFrame(page);
  await expect(reopened.locator('#actionValue')).toHaveValue('手機設定頁的新訊息');
  await expect(reopened.locator('#chatBarText')).toHaveValue('手機新選單列');
  await reopened.locator('#itemLabel').fill('修改手機圖片文字');
  await applyGenerator(page, reopened);
  await expect(page.locator('.customer-chatbar')).toContainText('手機新選單列');
  await page.locator('.mobile-next-area button').click();
  await expect(page.locator('.menu-practice-body .official-form-section').first().locator('input')).toHaveValue('手機設定頁的新訊息');
});

test('mobile custom URL action label survives a generator color-only change without changing its artwork label', async ({ page }) => {
  await mobileEditor(page);
  const frame = await openGenerator(page, '暮光・餐酒小館');
  await expect(frame.locator('#itemLabel')).toHaveValue('品味菜單');
  await frame.locator('#actionType').selectOption('uri');
  await frame.locator('#actionValue').fill('https://example.com/independent-label');
  await applyGenerator(page, frame);
  await page.locator('.mobile-next-area button').click();
  const firstAction = page.locator('.menu-practice-body .official-form-section').first();
  await firstAction.locator('input').nth(1).fill('網站獨立標籤');
  await page.locator('.menu-practice-screen .oa-mobile-header button').click();

  await page.getByRole('button', { name: '選單生成器', exact: true }).click();
  const recolored = generatorFrame(page);
  await expect(recolored.locator('#itemLabel')).toHaveValue('品味菜單');
  await recolored.locator('#color_bg').fill('#345678');
  await expect(recolored.locator('#itemLabel')).toHaveValue('品味菜單');
  await applyGenerator(page, recolored);
  await expect(page.locator('.linetech-label-summary')).toContainText('品味菜單');
  await page.locator('.mobile-next-area button').click();
  await expect(firstAction.locator('select')).toHaveValue('url');
  await expect(firstAction.locator('input').nth(0)).toHaveValue('https://example.com/independent-label');
  await expect(firstAction.locator('input').nth(1)).toHaveValue('網站獨立標籤');
});

test('embedded editor retains PNG download at full LINE image dimensions', async ({ page }) => {
  await desktopEditor(page);
  const frame = await openGenerator(page, '暮光・餐酒小館');
  await frame.locator('#exportBtn').click();
  await frame.locator('#exportFormat').selectOption('image/png');
  const downloadPromise = page.waitForEvent('download');
  await frame.locator('#downloadImage').click();
  const download = await downloadPromise;
  expect(await download.failure()).toBeNull();
  expect(download.suggestedFilename()).toMatch(/\.png$/);
  const bytes = await readFile(await download.path());
  expect(bytes.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a');
  expect([bytes.readUInt32BE(16), bytes.readUInt32BE(20)]).toEqual([2500, 843]);
  expect(bytes.length).toBeLessThanOrEqual(1000000);
  await expect(frame.locator('#exportStatus')).toContainText('圖片已下載');
});

test('generator gallery and editor fit a 390px phone viewport', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await mobileEditor(page);
  await page.getByRole('button', { name: '選單生成器', exact: true }).click();
  const frame = generatorFrame(page);
  await expect(frame.locator('.template-card')).toHaveCount(18);
  const box = await generatorDialog(page).boundingBox();
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(390);
  await expect.poll(() => frame.locator('html').evaluate(element => element.scrollWidth <= window.innerWidth + 1)).toBe(true);
  await frame.locator('.template-card').first().click();
  await expect(frame.locator('#applyToSimulator')).toBeVisible();
  await expect.poll(() => frame.locator('html').evaluate(element => element.scrollWidth <= window.innerWidth + 1)).toBe(true);
  await frame.locator('#itemLabel').fill('手機窄版編輯');
  await applyGenerator(page, frame);
  await expectImageDimensions(page.locator('.mobile-selected-preview img'), 2500, 1686);
});

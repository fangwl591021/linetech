import { expect, test } from '@playwright/test';
import { readFile } from 'node:fs/promises';

const launch = page => page.getByRole('button', { name: '教學與範例', exact: true });
const lesson = page => page.getByRole('dialog', { name: '教學與範例', exact: true });
const catalog = dialog => dialog.getByRole('navigation', { name: '課程目錄', exact: true });

test('desktop catalog searches all 29 lessons and preserves progress after reload', async ({ page }) => {
  await page.goto('/');
  await launch(page).click();
  const dialog = lesson(page);
  const index = catalog(dialog);
  await expect(index.getByRole('button')).toHaveCount(29);
  await index.getByLabel('搜尋教學').fill('群發');
  await index.getByRole('button', { name: '群發訊息', exact: true }).click();
  const guide = dialog.getByRole('article', { name: '群發訊息', exact: true });
  await expect(guide.getByRole('heading', { name: '操作步驟' })).toBeVisible();
  await expect(guide.getByRole('heading', { name: '咖啡店臨時營業公告' })).toBeVisible();
  await expect(guide).toContainText('本週六門市提早至 17:00 打烊');
  await expect(guide.getByRole('heading', { name: '完成後應看到' })).toBeVisible();
  await expect(guide).toContainText('已模擬傳送測試訊息給自己');

  await guide.getByRole('button', { name: '前往練習' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByRole('heading', { name: '群發訊息', exact: true })).toBeVisible();
  await launch(page).click();
  await expect(guide).toBeVisible();
  await expect(guide.getByRole('button', { name: '回到練習' })).toBeVisible();
  await guide.getByRole('button', { name: '標記完成', exact: true }).click();
  await expect(index.getByText('已完成 1 / 29 項', { exact: true })).toBeVisible();

  await page.reload();
  await launch(page).click();
  await expect(index.getByText('已完成 1 / 29 項', { exact: true })).toBeVisible();
  await index.getByRole('button', { name: '群發訊息', exact: true }).click();
  await expect(guide.getByRole('button', { name: '取消完成標記' })).toBeVisible();
});

test.describe('mobile lesson catalog', () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

  test('opens the touch catalog and follows the mobile rich-menu practice steps', async ({ page }) => {
    await page.goto('/');
    await launch(page).tap();
    const dialog = lesson(page);
    const index = catalog(dialog);
    await dialog.getByRole('button', { name: '課程目錄' }).tap();
    await index.getByLabel('搜尋教學').fill('圖文選單');
    await index.getByRole('button', { name: '圖文選單', exact: true }).tap();
    await expect(index).toBeHidden();
    const guide = dialog.getByRole('article', { name: '圖文選單', exact: true });
    await expect(guide).toContainText('內容設定（1/3）');
    await expect(guide).toContainText('森日・咖啡時光');
    await guide.getByRole('button', { name: '前往練習' }).tap();
    await expect(dialog).toHaveCount(0);
    await expect(page.getByRole('tablist', { name: '圖文選單狀態' })).toBeVisible();
    await launch(page).tap();
    await expect(guide).toBeVisible();
  });
});
test('the image and video lessons download valid practice files', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: '教學與範例' }).click();
  const lesson = page.getByRole('dialog', { name: '教學與範例' });
  const catalog = lesson.getByRole('navigation', { name: '課程目錄' });
  await catalog.getByRole('button', { name: '圖文訊息', exact: true }).click();
  const imageEvent = page.waitForEvent('download');
  await lesson.getByRole('link', { name: '下載 1040 × 1040 範例圖' }).click();
  const image = await imageEvent;
  const bytes = await readFile(await image.path());
  expect(bytes.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a');
  expect([bytes.readUInt32BE(16), bytes.readUInt32BE(20)]).toEqual([1040, 1040]);
  await catalog.getByRole('button', { name: '進階影片訊息', exact: true }).click();
  const video = lesson.getByRole('link', { name: '下載 MP4 練習影片' });
  const videoEvent = page.waitForEvent('download');
  await video.click();
  const media = await readFile(await (await videoEvent).path());
  expect(media.subarray(4, 8).toString()).toBe('ftyp');
  expect(media.length).toBeLessThan(2_000_000);
  await lesson.getByRole('button', { name: '前往練習' }).click();
  await page.getByRole('button', { name: '建立進階影片訊息' }).click();
  await page.getByLabel('影片標題').fill('咖啡影片練習');
  await page.getByLabel(/上傳 MP4/).setInputFiles({ name: 'coffee-class.mp4', mimeType: 'video/mp4', buffer: media });
  const preview = page.locator('video[aria-label="咖啡影片練習"]');
  await expect.poll(() => preview.evaluate(element => element.videoWidth)).toBe(480);
});

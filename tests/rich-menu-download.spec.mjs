import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';

const maxBytes = 1_000_000;
const pngSignature = Buffer.from('89504e470d0a1a0a', 'hex');
const colors = [[37, 112, 195], [245, 100, 70]];
const downloadButton = container => container.getByRole('button', { name: '下載選單圖片', exact: true });

async function artwork(page, width, height) {
  const base64 = await page.evaluate(({ width, height, colors }) => {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d');
    colors.forEach((color, index) => {
      context.fillStyle = 'rgb(' + color.join(',') + ')';
      context.fillRect(index * width / 2, 0, width / 2, height);
    });
    return canvas.toDataURL('image/png').split(',')[1];
  }, { width, height, colors });
  return Buffer.from(base64, 'base64');
}

function crc32(bytes) {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit++) {
      crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0);
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function padPngToBoundary(png) {
  const extra = Buffer.alloc(maxBytes - png.length, 0x61);
  extra.writeUInt32BE(extra.length - 12, 0);
  extra.write('tEXtNotes\0', 4, 'ascii');
  extra.writeUInt32BE(crc32(extra.subarray(4, -4)), extra.length - 4);
  return Buffer.concat([png.subarray(0, -12), extra, png.subarray(-12)]);
}

async function downloadArtwork(page, button) {
  const started = page.waitForEvent('download');
  await button.click();
  const download = await started;
  expect(await download.failure()).toBeNull();
  const bytes = await readFile(await download.path());
  expect(bytes.length).toBeLessThan(maxBytes);
  const isPng = bytes.subarray(0, 8).equals(pngSignature);
  if (!isPng) expect(bytes.subarray(0, 3).toString('hex')).toBe('ffd8ff');
  expect(download.suggestedFilename()).toMatch(isPng ? /\.png$/i : /\.jpe?g$/i);
  return { bytes, mimeType: isPng ? 'image/png' : 'image/jpeg' };
}

async function inspectArtwork(page, { bytes, mimeType }) {
  return page.evaluate(async ({ base64, mimeType }) => {
    const image = new Image();
    image.src = 'data:' + mimeType + ';base64,' + base64;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    const context = canvas.getContext('2d');
    context.drawImage(image, 0, 0);
    return {
      size: [canvas.width, canvas.height],
      pixels: [canvas.width / 4, canvas.width * 3 / 4].map(x =>
        [...context.getImageData(Math.floor(x), 64, 1, 1).data.slice(0, 3)]),
    };
  }, { base64: bytes.toString('base64'), mimeType });
}

async function expectArtwork(page, downloaded, width, height) {
  const result = await inspectArtwork(page, downloaded);
  expect(result.size).toEqual([width, height]);
  for (const [index, pixel] of result.pixels.entries()) {
    pixel.forEach((channel, component) => expect(Math.abs(channel - colors[index][component])).toBeLessThanOrEqual(4));
  }
}

test('desktop downloads the saved LINE-size PNG without adding the hotspot overlay', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: '建立圖文選單', exact: true }).click();
  const download = downloadButton(page.locator('.rich-title-row'));
  await expect(download).toBeHidden();
  const original = await artwork(page, 2500, 1686);
  await page.locator('.image-setting-row input[type=file]').setInputFiles({
    name: 'finished-menu.png', mimeType: 'image/png', buffer: original,
  });
  await expect(page.locator('.file-name')).toHaveText('finished-menu.png');
  await page.locator('.rich-title-row').getByRole('button', { name: '儲存', exact: true }).click();
  await expect(page.locator('.toast')).toHaveText('已儲存於本機瀏覽器');

  await page.reload();
  await page.getByRole('button', { name: '建立圖文選單', exact: true }).click();
  await expect(page.locator('.preview-area > b')).toHaveCount(6);
  const downloaded = await downloadArtwork(page, download);
  expect(downloaded.bytes.equals(original)).toBe(true);
  await expectArtwork(page, downloaded, 2500, 1686);
});

test('a legacy image at exactly 1 MB is reduced strictly below the limit without changing its dimensions', async ({ page }) => {
  await page.goto('/');
  const boundaryImage = padPngToBoundary(await artwork(page, 1200, 810));
  expect(boundaryImage.length).toBe(maxBytes);
  await page.evaluate(base64 => {
    localStorage.setItem('linetech.richmenu.v01', JSON.stringify({
      title: '舊版已儲存選單',
      templateId: 'large-6',
      imageName: 'legacy.png',
      imageDataUrl: 'data:image/png;base64,' + base64,
    }));
  }, boundaryImage.toString('base64'));
  await page.reload();
  await page.getByRole('button', { name: '建立圖文選單', exact: true }).click();
  const preview = page.locator('.preview-menu img');
  await expect.poll(() => preview.evaluate(image => image.naturalWidth)).toBe(1200);

  const downloaded = await downloadArtwork(page, downloadButton(page.locator('.rich-title-row')));
  await expectArtwork(page, downloaded, 1200, 810);
});

test('mobile downloads the saved menu after finishing the wizard and reopening it', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: '手機版', exact: true }).click();
  const library = page.locator('.mobile-home-grid').getByRole('button', { name: '圖文選單', exact: true });
  await library.click();
  await page.locator('.menu-tw-create').getByRole('button', { name: '建立', exact: true }).click();
  await page.getByRole('button', { name: '選擇版型', exact: true }).click();
  await page.locator('.mobile-template-thumb').first().click();
  await page.locator('.mobile-picker-actions .select').click();
  const original = await artwork(page, 2500, 843);
  await page.locator('.mobile-step1-controls input[type=file]').setInputFiles({
    name: 'mobile-finished.png', mimeType: 'image/png', buffer: original,
  });
  await expect(page.locator('.mobile-file-status')).toContainText('mobile-finished.png');
  await page.locator('.mobile-next-area').getByRole('button', { name: '下一步', exact: true }).click();
  const step = page.locator('.menu-practice-screen');
  await step.locator('.menu-practice-body select').first().selectOption('text');
  await step.locator('.menu-practice-body input').first().fill('測試選單動作');
  await step.getByRole('button', { name: '下一步', exact: true }).click();
  await step.getByLabel('標題', { exact: true }).fill('已完成的手機選單');
  await step.getByLabel('使用期間（開始）', { exact: true }).fill('2020-01-01T00:00');
  await step.getByLabel('使用期間（結束）', { exact: true }).fill('2099-12-31T23:59');
  await expect(downloadButton(step)).toBeEnabled();
  await step.getByRole('button', { name: '儲存', exact: true }).click();
  const current = page.locator('.menu-tw-current');
  const activeMenu = current.locator('.menu-tw-current-item').filter({ hasText: '已完成的手機選單' });
  await expect(activeMenu).toBeVisible();

  await page.reload();
  await library.click();
  const downloaded = await downloadArtwork(page, downloadButton(current));
  expect(downloaded.bytes.equals(original)).toBe(true);
  await expectArtwork(page, downloaded, 2500, 843);
  await activeMenu.click();
  await expect(page.locator('.mobile-area-label')).toHaveCount(3);
  await expect(downloadButton(page.locator('.menu-step1-screen'))).toBeEnabled();
});

test('the embedded generator downloads a compliant JPEG when its full-size PNG is too large', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: '建立圖文選單', exact: true }).click();
  await page.getByRole('button', { name: '選單生成器', exact: true }).click();
  const frame = page.frameLocator('iframe[title="Menu Atelier 選單設計工作區"]');
  await frame.locator('.template-card').filter({ hasText: '日常・手作烘焙' }).click();

  const base64 = await page.evaluate(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 1250;
    canvas.height = 843;
    const context = canvas.getContext('2d');
    const pixels = context.createImageData(canvas.width, canvas.height);
    let seed = 123456;
    for (let index = 0; index < pixels.data.length; index += 4) {
      seed ^= seed << 13;
      seed ^= seed >>> 17;
      seed ^= seed << 5;
      pixels.data[index] = seed & 255;
      pixels.data[index + 1] = (seed >>> 8) & 255;
      pixels.data[index + 2] = (seed >>> 16) & 255;
      pixels.data[index + 3] = 255;
    }
    context.putImageData(pixels, 0, 0);
    return canvas.toDataURL('image/png').split(',')[1];
  });
  const pickedFile = page.waitForEvent('filechooser');
  await frame.locator('#pickBg').click();
  await (await pickedFile).setFiles({
    name: 'detailed-background.png', mimeType: 'image/png', buffer: Buffer.from(base64, 'base64'),
  });
  await expect(frame.locator('#bgFileName')).toContainText('detailed-background.png');
  const canvas = frame.locator('#mainCanvas');
  await expect.poll(() => canvas.evaluate(element => new Promise(resolve =>
    element.toBlob(blob => resolve(blob.size), 'image/png')))).toBeGreaterThan(maxBytes);
  await frame.locator('#exportBtn').click();
  await frame.locator('#exportFormat').selectOption('image/png');
  const downloaded = await downloadArtwork(page, frame.locator('#downloadImage'));
  expect(downloaded.mimeType).toBe('image/jpeg');
  expect((await inspectArtwork(page, downloaded)).size).toEqual([2500, 1686]);
});

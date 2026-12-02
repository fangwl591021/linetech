import { test, expect } from '@playwright/test';
import { readFile } from 'node:fs/promises';

const frameTitle = 'Menu Atelier 選單設計工作區';
const generatorFrame = page => page.frameLocator(`iframe[title="${frameTitle}"]`);
const generatorDialog = page => page.getByRole('dialog', { name: '選單生成器', exact: true });
const bakery = '日常・手作烘焙';
const bakeryActions = ['今日出爐', '預訂甜點', '節慶禮盒', '取貨資訊'];
const topOneBottomThree = [
  [0, 0, 100, 50],
  [0, 50, 100 / 3, 50],
  [100 / 3, 50, 100 / 3, 50],
  [200 / 3, 50, 100 / 3, 50],
];
const compactThree = [
  [0, 0, 100 / 3, 100],
  [100 / 3, 0, 100 / 3, 100],
  [200 / 3, 0, 100 / 3, 100],
];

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

async function expectHotspots(hotspots, positions) {
  await expect(hotspots).toHaveCount(positions.length);
  const actual = await hotspots.evaluateAll(elements => elements.map(({ style }) =>
    [style.left, style.top, style.width, style.height].map(Number.parseFloat)
  ));
  for (const [index, position] of positions.entries()) {
    for (const [coordinate, value] of position.entries()) {
      expect(actual[index][coordinate]).toBeCloseTo(value, 1);
    }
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

async function stripedBackground(page, name, height, colors) {
  const base64 = await page.evaluate(({ height, colors }) => {
    const canvas = document.createElement('canvas');
    canvas.width = 2500;
    canvas.height = height;
    const context = canvas.getContext('2d');
    for (const [index, color] of colors.entries()) {
      context.fillStyle = `rgb(${color.join(',')})`;
      context.fillRect(index * 1250, 0, 1250, height);
    }
    return canvas.toDataURL('image/png').split(',')[1];
  }, { height, colors });
  return { name, mimeType: 'image/png', buffer: Buffer.from(base64, 'base64') };
}

async function readArtworkColors(artwork, samplePositions) {
  return artwork.evaluate((element, positions) => {
    let canvas = element;
    if (!(element instanceof HTMLCanvasElement)) {
      if (!element.complete || !element.naturalWidth) return [];
      canvas = document.createElement('canvas');
      canvas.width = element.naturalWidth;
      canvas.height = element.naturalHeight;
      canvas.getContext('2d').drawImage(element, 0, 0);
    }
    const context = canvas.getContext('2d');
    return positions.map(([x, y]) => [...context.getImageData(x, y, 1, 1).data].slice(0, 3));
  }, samplePositions);
}

async function expectArtworkColors(artwork, samplePositions, colors) {
  await expect.poll(async () => {
    const pixels = await readArtworkColors(artwork, samplePositions);
    return pixels.map((pixel, index) => pixel.every((channel, i) => Math.abs(channel - colors[index][i]) <= 4));
  }).toEqual(colors.map(() => true));
}

async function chooseBackground(page, frame, file) {
  const chooser = page.waitForEvent('filechooser');
  await frame.locator('#pickBg').click();
  await (await chooser).setFiles(file);
}

test('a desktop menu background is previewed, exported, applied and restored from the saved draft', async ({ page }) => {
  await desktopEditor(page);
  const frame = await openGenerator(page, bakery);
  const originalColors = [[35, 108, 192], [240, 117, 54]];
  const replacementColors = [[56, 158, 81], [117, 60, 152]];
  const samples = [[100, 80], [2300, 80], [100, 1610], [2400, 1610]];
  const repeated = ([left, right]) => [left, right, left, right];
  const background = await stripedBackground(page, 'bakery-background.png', 1686, originalColors);
  const replacement = await stripedBackground(page, 'replacement-background.png', 1686, replacementColors);
  await expect(frame.getByRole('button', { name: '上傳背景圖片', exact: true })).toBeVisible();
  await chooseBackground(page, frame, background);
  await expect(frame.locator('#bgFileName')).toContainText('bakery-background.png');
  await expect(frame.locator('#bgFade')).toHaveValue('0');
  await expectArtworkColors(frame.locator('#mainCanvas'), samples, repeated(originalColors));
  await expectHotspots(frame.locator('#hitLayer .hit'), topOneBottomThree);

  await frame.locator('#exportBtn').click();
  await frame.locator('#exportFormat').selectOption('image/png');
  const downloadPromise = page.waitForEvent('download');
  await frame.locator('#downloadImage').click();
  const download = await downloadPromise;
  const exported = await readFile(await download.path());
  expect([exported.readUInt32BE(16), exported.readUInt32BE(20)]).toEqual([2500, 1686]);
  expect(exported.length).toBeLessThanOrEqual(1000000);
  await frame.locator('#closeExport').click();
  await applyGenerator(page, frame);

  const artwork = page.locator('.preview-menu img');
  await expectImageDimensions(artwork, 2500, 1686);
  await expectArtworkColors(artwork, samples, repeated(originalColors));
  const decodedExport = await artwork.evaluate(async (img, base64) => {
    const exportedImage = new Image();
    exportedImage.src = `data:image/png;base64,${base64}`;
    await exportedImage.decode();
    const canvas = document.createElement('canvas');
    canvas.width = img.naturalWidth;
    canvas.height = img.naturalHeight;
    const context = canvas.getContext('2d');
    context.drawImage(img, 0, 0);
    const applied = context.getImageData(0, 0, canvas.width, canvas.height).data;
    context.drawImage(exportedImage, 0, 0);
    const downloaded = context.getImageData(0, 0, canvas.width, canvas.height).data;
    return downloaded.every((value, index) => value === applied[index]);
  }, exported.toString('base64'));
  expect(decodedExport).toBe(true);
  await page.locator('.editor-toolbar').getByRole('button', { name: '儲存草稿', exact: true }).click();
  await expect(page.locator('.toast')).toHaveText('已儲存於本機瀏覽器');
  await page.reload();
  await page.getByRole('button', { name: '建立圖文選單', exact: true }).click();
  await page.getByRole('button', { name: '選單生成器', exact: true }).click();
  const restored = generatorFrame(page);
  await expectArtworkColors(restored.locator('#mainCanvas'), samples, repeated(originalColors));
  await expect(restored.getByRole('button', { name: '更換背景圖片', exact: true })).toBeVisible();
  await chooseBackground(page, restored, replacement);
  await expect(restored.locator('#bgFileName')).toContainText('replacement-background.png');
  await expectArtworkColors(restored.locator('#mainCanvas'), samples, repeated(replacementColors));
  await chooseBackground(page, restored, {
    name: 'broken-background.png', mimeType: 'image/png', buffer: Buffer.from('broken PNG file'),
  });
  await expect(restored.locator('#toast')).toContainText(/圖片無法讀取|不支援|圖片格式/);
  await expect(restored.locator('#bgFileName')).toContainText('replacement-background.png');
  await expectArtworkColors(restored.locator('#mainCanvas'), samples, repeated(replacementColors));
  await restored.getByRole('button', { name: '移除背景圖片', exact: true }).click();
  await expectArtworkColors(restored.locator('#mainCanvas'), samples, [
    [167, 97, 55], [167, 97, 55], [255, 251, 243], [255, 251, 243],
  ]);
  await expectHotspots(restored.locator('#hitLayer .hit'), topOneBottomThree);
});

test('the bakery example renders and applies the official top-one bottom-three desktop layout', async ({ page }) => {
  await desktopEditor(page);
  const frame = await openGenerator(page, bakery);
  const coversSwitcher = await page.locator('.teaching-mode-switcher').evaluate(element => {
    const box = element.getBoundingClientRect();
    return Boolean(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2)?.closest('.menu-generator-overlay'));
  });
  expect(coversSwitcher).toBe(true);
  await expect(frame.locator('#layoutButtons .layout-btn.selected')).toHaveAttribute('data-layout', 'large-4-top');
  await expect(frame.locator('#itemLabel')).toHaveValue(bakeryActions[0]);
  await expectHotspots(frame.locator('#hitLayer .hit'), topOneBottomThree);
  await expect(frame.locator('#drawArea, #area_x, #deleteItem')).toHaveCount(0);
  await frame.locator('#projectName').fill('整合測試選單');
  await frame.locator('#itemLabel').fill('預約測試');
  await frame.locator('#actionValue').fill('我要預約整合測試');
  await frame.locator('#chatBarText').fill('服務選單');
  await frame.locator('.item-tab').nth(1).click();
  await frame.locator('#itemLabel').fill('查看網站');
  await frame.locator('#actionType').selectOption('uri');
  await frame.locator('#actionValue').fill('https://example.com/menu-test');
  await applyGenerator(page, frame);

  const image = page.locator('.preview-menu img');
  await expectImageDimensions(image, 2500, 1686);
  const pixels = await image.evaluate(element => {
    const canvas = document.createElement('canvas');
    canvas.width = element.naturalWidth;
    canvas.height = element.naturalHeight;
    const context = canvas.getContext('2d');
    context.drawImage(element, 0, 0);
    return [[2300, 80], [100, 1610], [1000, 1610], [2400, 1610]]
      .map(([x, y]) => [...context.getImageData(x, y, 1, 1).data].slice(0, 3));
  });
  expect(pixels).toEqual([[167, 97, 55], [255, 251, 243], [255, 251, 243], [255, 251, 243]]);
  await expect(page.locator('.file-name')).toContainText('整合測試選單');
  await expect(page.locator('.chatbar strong')).toHaveText('服務選單');
  await expectHotspots(page.locator('.rich-menu-preview .hotspot'), topOneBottomThree);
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
  await expect(restored.locator('#layoutButtons .layout-btn.selected')).toHaveAttribute('data-layout', 'large-4-top');
  await expectHotspots(restored.locator('#hitLayer .hit'), topOneBottomThree);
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

test('the overall style reaches all six cells and individual button styles survive download and reopening', async ({ page }) => {
  await desktopEditor(page);
  const frame = await openGenerator(page, '森日・咖啡時光');
  const canvas = frame.locator('#mainCanvas');
  const samples = [[100, 90], [930, 90], [1770, 90], [100, 933], [930, 933], [1770, 933]];
  const original = await readArtworkColors(canvas, samples);
  await frame.locator('#style').selectOption('dark');
  const dark = await readArtworkColors(canvas, samples);
  for (const [index, color] of dark.entries()) {
    const channelChange = color.reduce((difference, value, channel) => difference + Math.abs(value - original[index][channel]), 0);
    expect(channelChange).toBeGreaterThan(30);
  }

  await frame.locator('#hitLayer .hit').nth(1).click();
  await expect(frame.locator('#itemLabel')).toHaveValue('線上訂位');
  const itemStyle = frame.getByRole('combobox', { name: '按鈕風格', exact: true });
  const itemBackground = frame.locator('#itemColor_panel');
  await expect(itemStyle).toHaveValue('');
  await itemStyle.selectOption('paper');
  const paper = await readArtworkColors(canvas, samples);
  expect(paper[1]).not.toEqual(dark[1]);
  expect(paper.filter((_, index) => index !== 1)).toEqual(dark.filter((_, index) => index !== 1));

  await itemBackground.fill('#346ea8');
  await expectArtworkColors(canvas, samples, dark.map((color, index) => index === 1 ? [52, 110, 168] : color));
  await frame.getByRole('button', { name: '還原風格配色', exact: true }).click();
  await expect(itemStyle).toHaveValue('paper');
  await expectArtworkColors(canvas, samples, paper);
  await itemBackground.fill('#346ea8');
  await frame.locator('#itemColor_ink').fill('#f3de88');
  await frame.locator('#itemColor_accent').fill('#d83f87');

  const tabs = frame.locator('#itemTabs .item-tab');
  await tabs.nth(4).click();
  await expect(frame.locator('#itemLabel')).toHaveValue('門市資訊');
  await expect(itemStyle).toHaveValue('');
  await itemBackground.fill('#ad2c4b');
  const recolored = [...dark];
  recolored[1] = [52, 110, 168];
  recolored[4] = [173, 44, 75];
  await expectArtworkColors(canvas, samples, recolored);

  await frame.locator('#exportBtn').click();
  await frame.locator('#exportFormat').selectOption('image/png');
  const downloadPromise = page.waitForEvent('download');
  await frame.locator('#downloadImage').click();
  const download = await downloadPromise;
  expect(await download.failure()).toBeNull();
  expect(download.suggestedFilename()).toMatch(/\.png$/);
  const bytes = await readFile(await download.path());
  expect([bytes.readUInt32BE(16), bytes.readUInt32BE(20)]).toEqual([2500, 1686]);
  expect(bytes.length).toBeLessThan(1000000);
  const downloadedColors = await page.evaluate(async ({ base64, positions }) => {
    const image = new Image();
    image.src = 'data:image/png;base64,' + base64;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    const context = canvas.getContext('2d');
    context.drawImage(image, 0, 0);
    return positions.map(([x, y]) => [...context.getImageData(x, y, 1, 1).data].slice(0, 3));
  }, { base64: bytes.toString('base64'), positions: samples });
  expect(downloadedColors).toEqual(await readArtworkColors(canvas, samples));
  await frame.locator('#closeExport').click();

  await applyGenerator(page, frame);
  const applied = page.locator('.preview-menu img');
  await expectImageDimensions(applied, 2500, 1686);
  await expectArtworkColors(applied, samples, recolored);
  await page.locator('.editor-toolbar').getByRole('button', { name: '儲存草稿', exact: true }).click();
  await expect(page.locator('.toast')).toHaveText('已儲存於本機瀏覽器');
  await page.reload();
  await page.getByRole('button', { name: '建立圖文選單', exact: true }).click();
  await page.getByRole('button', { name: '選單生成器', exact: true }).click();
  const restored = generatorFrame(page);
  await expect(restored.locator('#style')).toHaveValue('dark');
  await expectArtworkColors(restored.locator('#mainCanvas'), samples, recolored);
  await restored.locator('#itemTabs .item-tab').nth(1).click();
  await expect(restored.locator('#itemStyle')).toHaveValue('paper');
  await expect(restored.locator('#itemColor_panel')).toHaveValue('#346ea8');
  await expect(restored.locator('#itemColor_ink')).toHaveValue('#f3de88');
  await expect(restored.locator('#itemColor_accent')).toHaveValue('#d83f87');
});

test('button background scope switches between the selected cell and all six cells', async ({ page }) => {
  await desktopEditor(page);
  const frame = await openGenerator(page, '森日・咖啡時光');
  const canvas = frame.locator('#mainCanvas');
  const samples = [[100, 90], [930, 90], [1770, 90], [100, 933], [930, 933], [1770, 933]];
  const scope = frame.locator('#itemBackgroundScope');
  const background = frame.locator('#itemColor_panel');

  await frame.locator('#style').selectOption('dark');
  const original = await readArtworkColors(canvas, samples);
  const tabs = frame.locator('#itemTabs .item-tab');
  await tabs.nth(1).click();
  await expect(scope).toHaveValue('single');
  await background.fill('#346ea8');
  const localColors = [...original];
  localColors[1] = [52, 110, 168];
  await expectArtworkColors(canvas, samples, localColors);

  await tabs.nth(4).click();
  await frame.locator('#itemStyle').selectOption('paper');
  const paper = await readArtworkColors(canvas, samples);
  await scope.selectOption('all');
  await background.fill('#ad2c4b');
  const allColors = samples.map(() => [173, 44, 75]);
  await expectArtworkColors(canvas, samples, allColors);
  await expect(frame.locator('#itemStyle')).toHaveValue('paper');

  await scope.selectOption('single');
  await tabs.nth(3).click();
  await background.fill('#df8727');
  const finalColors = [...allColors];
  finalColors[3] = [223, 135, 39];
  await expectArtworkColors(canvas, samples, finalColors);

  await scope.selectOption('all');
  await expect(background).toHaveValue('#ad2c4b');
  await frame.locator('#applyAllPanelColor').click();
  await expectArtworkColors(canvas, samples, allColors);
  await scope.selectOption('single');
  await background.fill('#df8727');
  await expectArtworkColors(canvas, samples, finalColors);

  await applyGenerator(page, frame);
  const applied = page.locator('.preview-menu img');
  await expectImageDimensions(applied, 2500, 1686);
  await expectArtworkColors(applied, samples, finalColors);
  await page.locator('.editor-toolbar').getByRole('button', { name: '儲存草稿', exact: true }).click();
  await expect(page.locator('.toast')).toHaveText('已儲存於本機瀏覽器');
  await page.reload();
  await page.getByRole('button', { name: '建立圖文選單', exact: true }).click();
  await page.getByRole('button', { name: '選單生成器', exact: true }).click();
  const restored = generatorFrame(page);
  const reopenedCanvas = restored.locator('#mainCanvas');
  await expectArtworkColors(reopenedCanvas, samples, finalColors);
  await restored.locator('#itemBackgroundScope').selectOption('all');
  await restored.locator('#resetAllPanelColor').click();
  const withoutSharedColor = [...original];
  withoutSharedColor[3] = finalColors[3];
  withoutSharedColor[4] = paper[4];
  await expectArtworkColors(reopenedCanvas, samples, withoutSharedColor);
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
  await page.addInitScript(() => {
    localStorage.setItem('linetech.training.assets.v1', JSON.stringify({ coupons:[{
      id:'practice-coupon', name:'教學優惠券', type:'無條件', start:'2020-01-01', end:'2099-12-31',
      details:'適用於教學練習', image:'', publicListing:false, singleUse:true, code:'', condition:'',
      chance:'50', winnerLimit:'', referrals:'1', status:'saved'
    }] }));
  });
  await desktopEditor(page);
  const frame = await openGenerator(page);
  await expect(frame.locator('#actionValue')).toHaveValue('查看菜單');
  await applyGenerator(page, frame);
  const firstAction = page.locator('.action-card').first();
  await firstAction.getByLabel('類型', { exact:true }).selectOption('coupon');
  await firstAction.getByLabel('選擇優惠券', { exact:true }).selectOption('practice-coupon');

  await page.getByRole('button', { name: '選單生成器', exact: true }).click();
  const visualEdit = generatorFrame(page);
  await visualEdit.locator('#style').selectOption('wave');
  await applyGenerator(page, visualEdit);
  await expect(firstAction.getByLabel('類型', { exact:true })).toHaveValue('coupon');
  await expect(firstAction.getByLabel('選擇優惠券', { exact:true })).toHaveValue('practice-coupon');
  await page.locator('.rich-menu-preview .hotspot').first().click();
  await expect(page.locator('.desktop-coupon-preview')).toContainText('教學優惠券');
  await page.getByRole('button', { name:'關閉優惠券預覽', exact:true }).click();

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

test('applying the same official desktop layout preserves the generated image and actions', async ({ page }) => {
  await desktopEditor(page);
  const frame = await openGenerator(page, bakery);
  await applyGenerator(page, frame);
  const previousImage = await page.locator('.preview-menu img').getAttribute('src');
  await page.locator('.setting-row').first().getByRole('button', { name: '變更', exact: true }).click();
  await expect(page.locator('.template-modal')).toBeVisible();
  await expect(page.locator('.template-modal .template-card.selected')).toHaveText('大・上1下3');
  await page.locator('.template-modal').getByRole('button', { name: '套用', exact: true }).click();
  await expect(page.locator('.template-modal')).toHaveCount(0);
  await expect(page.locator('.preview-menu img')).toHaveAttribute('src', previousImage);
  await expectHotspots(page.locator('.rich-menu-preview .hotspot'), topOneBottomThree);
  await page.getByRole('button', { name: '選單生成器', exact: true }).click();
  await expect(generatorFrame(page).locator('#actionValue')).toHaveValue(bakeryActions[0]);
});

test('a legacy bakery draft is reapplied using official geometry without losing its actions', async ({ page }) => {
  await desktopEditor(page);
  await applyGenerator(page, await openGenerator(page, bakery));
  await page.locator('.editor-toolbar').getByRole('button', { name: '儲存草稿', exact: true }).click();
  await expect(page.locator('.toast')).toHaveText('已儲存於本機瀏覽器');
  await page.evaluate(() => {
    const key = 'linetech.richmenu.v01';
    const draft = JSON.parse(localStorage.getItem(key));
    const oldAreas = [
      { x: 0, y: 0, width: 1250, height: 1686 },
      ...[0, 562, 1124].map(y => ({ x: 1250, y, width: 1250, height: 562 })),
    ];
    draft.templateId = 'generated-large';
    draft.customTemplate = {
      id: 'generated-large',
      label: '生成器・4格',
      size: 'large',
      aspectRatio: 2500 / 1686,
      areas: oldAreas.map((area, index) => ({
        id: 'ABCD'[index],
        x: area.x / 2500,
        y: area.y / 1686,
        width: area.width / 2500,
        height: area.height / 1686,
      })),
    };
    Object.assign(draft.generatorDesign, { schemaVersion: 2, layout: 'hero', areas: oldAreas });
    delete draft.generatorDesign.templateId;
    localStorage.setItem(key, JSON.stringify(draft));
  });

  await page.reload();
  await page.getByRole('button', { name: '建立圖文選單', exact: true }).click();
  await expect(page.locator('.preview-menu img')).toHaveCount(0);
  await expect(page.getByText(/重新套用/)).toBeVisible();
  await page.getByRole('button', { name: '選單生成器', exact: true }).click();
  const migrated = generatorFrame(page);
  await expect(migrated.locator('#layoutButtons .layout-btn.selected')).toHaveAttribute('data-layout', 'large-4-top');
  await expect(migrated.locator('#toast')).toContainText('已將舊草稿調整為 LINE OA 官方版型');
  await applyGenerator(page, migrated);

  await expectImageDimensions(page.locator('.preview-menu img'), 2500, 1686);
  const hotspots = page.locator('.rich-menu-preview .hotspot');
  await expectHotspots(hotspots, topOneBottomThree);
  for (const index of bakeryActions.keys()) await hotspots.nth(index).click();
  await expect(page.locator('.user-bubble')).toHaveText(bakeryActions);
});

test('the layout picker offers seven large and five compact LINE OA presets', async ({ page }) => {
  await desktopEditor(page);
  const frame = await openGenerator(page);
  const layoutButtons = frame.locator('#layoutButtons .layout-btn:visible');
  await expect(layoutButtons).toHaveCount(7);
  expect(await layoutButtons.evaluateAll(buttons => buttons.map(button => button.dataset.layout).sort())).toEqual([
    'large-1', 'large-2-horizontal', 'large-2-vertical', 'large-3-side', 'large-4', 'large-4-top', 'large-6',
  ]);
  await frame.locator('#size').selectOption('small');
  await frame.locator('#doConfirm').click();
  await expect(layoutButtons).toHaveCount(5);
  expect(await layoutButtons.evaluateAll(buttons => buttons.map(button => button.dataset.layout).sort())).toEqual([
    'compact-1', 'compact-2', 'compact-3', 'compact-left', 'compact-right',
  ]);
});

test('mobile applies and restores the official three-cell compact layout with labels and actions', async ({ page }) => {
  await mobileEditor(page);
  const frame = await openGenerator(page, '暮光・餐酒小館');
  await frame.locator('#projectName').fill('手機生成草稿');
  await frame.locator('#itemLabel').fill('手機預約');
  await frame.locator('#actionValue').fill('手機預約測試');
  await frame.locator('#chatBarText').fill('手機服務');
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
  await expectHotspots(page.locator('.mobile-area-label'), compactThree);
  await page.getByRole('button', { name: '選單生成器', exact: true }).click();
  await expect(generatorFrame(page).locator('#projectName')).toHaveValue('手機生成草稿');
  await expect(generatorFrame(page).locator('#itemLabel')).toHaveValue('手機預約');
  await expect(generatorFrame(page).locator('#layoutButtons .layout-btn.selected')).toHaveAttribute('data-layout', 'compact-3');
  await page.getByRole('button', { name: '關閉選單生成器', exact: true }).click();
  await page.locator('.mobile-next-area button').click();
  await expect(actions.nth(1).locator('input').nth(1)).toHaveValue('電話預約');
});

test('a previously active mobile draft with legacy custom areas waits for an official layout', async ({ page }) => {
  await mobileEditor(page);
  await applyGenerator(page, await openGenerator(page, '暮光・餐酒小館'));
  await page.getByRole('button', { name: '儲存本機教學草稿', exact: true }).click();
  await expect(page.locator('.menu-tw-record')).toHaveCount(1);
  await page.evaluate(() => {
    const key = 'linetech.mobile.menu.records.v1';
    const [record] = JSON.parse(localStorage.getItem(key));
    const oldAreas = [
      { x: 0, y: 0, width: 1000, height: 843 },
      { x: 1000, y: 0, width: 500, height: 843 },
      { x: 1500, y: 0, width: 1000, height: 843 },
    ];
    record.templateId = 'generated-compact';
    record.customTemplate = {
      id: 'generated-compact',
      label: '生成器・3格',
      size: 'compact',
      aspectRatio: 2500 / 843,
      areas: oldAreas.map((area, index) => ({
        id: 'ABC'[index],
        x: area.x / 2500,
        y: area.y / 843,
        width: area.width / 2500,
        height: area.height / 843,
      })),
    };
    record.draft = false;
    const today = Date.now();
    const day = 24 * 60 * 60 * 1000;
    Object.assign(record.config, {
      title: '舊版餐酒小館',
      start: new Date(today - day).toISOString(),
      end: new Date(today + day).toISOString(),
    });
    Object.assign(record.generatorDesign, { schemaVersion: 2, layout: 'three', areas: oldAreas });
    localStorage.setItem(key, JSON.stringify([record]));
  });

  await page.reload();
  await page.locator('.mobile-home-grid > button').nth(9).click();
  await expect(page.locator('.menu-tw-current')).toContainText('未顯示選單');
  await page.getByRole('tab', { name: '待設定', exact: true }).click();
  const pending = page.locator('.menu-tw-record');
  await expect(pending).toContainText('舊版餐酒小館');
  await expect(pending).toContainText('請重新套用官方版型');
  await expect(pending.locator('img')).toHaveCount(0);
  await pending.click();
  await expect(page.locator('.mobile-selected-preview img')).toHaveCount(0);
  await expect(page.locator('.mobile-next-area button')).toBeDisabled();

  await page.getByRole('button', { name: '選單生成器', exact: true }).click();
  const migrated = generatorFrame(page);
  await expect(migrated.locator('#layoutButtons .layout-btn.selected')).toHaveAttribute('data-layout', 'compact-3');
  await applyGenerator(page, migrated);
  await expectImageDimensions(page.locator('.mobile-selected-preview img'), 2500, 843);
  await expectHotspots(page.locator('.mobile-area-label'), compactThree);
  await expect(page.locator('.mobile-next-area button')).toBeEnabled();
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

async function openTouchscreenGenerator(page) {
  await page.locator('.mobile-home-grid').getByRole('button', { name: '圖文選單', exact: true }).tap();
  await page.locator('.mobile-fixed-action').getByRole('button', { name: '建立', exact: true }).tap();
  await page.getByRole('button', { name: '選單生成器', exact: true }).tap();
  return generatorFrame(page);
}

async function expectPhoneGeneratorWidth(page, frame) {
  await expect(generatorDialog(page)).toBeInViewport({ ratio: 0.99 });
  await expect.poll(() => frame.locator('html').evaluate(element =>
    element.scrollWidth <= window.innerWidth + 1
  )).toBe(true);
}

async function expectWithinPhoneViewport(page, element) {
  await expect(element).toBeVisible();
  const box = await element.boundingBox();
  const viewport = page.viewportSize();
  expect(box.x).toBeGreaterThanOrEqual(-1);
  expect(box.y).toBeGreaterThanOrEqual(-1);
  expect(box.x + box.width).toBeLessThanOrEqual(viewport.width + 1);
  expect(box.y + box.height).toBeLessThanOrEqual(viewport.height + 1);
  return box;
}

async function expectPhoneGeneratorActions(page, frame) {
  const footer = frame.locator('.studio-actions');
  const apply = footer.getByRole('button', { name: '套用到教學模擬器', exact: true });
  const download = footer.getByRole('button', { name: '下載作品', exact: true });
  expect((await expectWithinPhoneViewport(page, apply)).height).toBeGreaterThanOrEqual(44);
  expect((await expectWithinPhoneViewport(page, download)).height).toBeGreaterThanOrEqual(44);
  await expect.poll(() => frame.locator('html').evaluate(() => window.scrollY)).toBe(0);
}

test.describe('generator touchscreen layout', () => {
  test.use({ isMobile: true, hasTouch: true, deviceScaleFactor: 2 });

  test('390px phone edits and previews a design with actions within reach', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    const frame = await openTouchscreenGenerator(page);
    const cards = frame.locator('.template-card');
    await expect(cards).toHaveCount(18);
    await expectPhoneGeneratorWidth(page, frame);
    await expect(cards.first()).toBeInViewport({ ratio: 0.5 });
    await cards.first().tap();

    const edit = frame.getByRole('button', { name: '編輯', exact: true });
    const preview = frame.getByRole('button', { name: '預覽', exact: true });
    const canvas = frame.locator('#mainCanvas');
    const label = frame.locator('#itemLabel');
    await expect(edit).toHaveAttribute('aria-pressed', 'true');
    await expect(canvas).toBeHidden();
    await expectPhoneGeneratorWidth(page, frame);
    await expectPhoneGeneratorActions(page, frame);

    const colors = [[49, 143, 114], [136, 72, 169]];
    const samples = [[100, 80], [2300, 80]];
    const file = await stripedBackground(page, 'mobile-background.png', 1686, colors);
    await frame.getByRole('button', { name: '背景圖片', exact: true }).tap();
    const upload = frame.getByRole('button', { name: '上傳背景圖片', exact: true });
    await expect(upload).toBeInViewport({ ratio: 0.99 });
    const chooser = page.waitForEvent('filechooser');
    await upload.tap();
    await (await chooser).setFiles(file);
    await frame.getByRole('button', { name: '按鈕內容', exact: true }).tap();
    await expect(label).toBeInViewport({ ratio: 0.99 });
    await label.tap();
    await label.fill('手機窄版編輯');
    await expect(label).toHaveValue('手機窄版編輯');
    await expectPhoneGeneratorActions(page, frame);

    await preview.tap();
    await expect(preview).toHaveAttribute('aria-pressed', 'true');
    await expect(label).toBeHidden();
    await expect(canvas).toBeInViewport({ ratio: 0.99 });
    await expectArtworkColors(canvas, samples, colors);
    await expectPhoneGeneratorWidth(page, frame);
    await expectPhoneGeneratorActions(page, frame);

    await frame.locator('#hitLayer .hit').nth(1).tap();
    await expect(edit).toHaveAttribute('aria-pressed', 'true');
    await expect(label).toBeInViewport({ ratio: 0.99 });
    await expect(label).toHaveValue('線上訂位');
    await expectPhoneGeneratorActions(page, frame);

    await frame.locator('#applyToSimulator').tap();
    await expect(generatorDialog(page)).toHaveCount(0);
    const artwork = page.locator('.mobile-selected-preview img');
    await expectImageDimensions(artwork, 2500, 1686);
    await expectArtworkColors(artwork, samples, colors);
    await expect(page.locator('.linetech-label-summary')).toContainText('手機窄版編輯');
  });

  test('320px phone downloads a LINE-size image and applies from preview', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 568 });
    await page.addInitScript(() => {
      if (window.parent === window) localStorage.setItem('linetech.teaching.mode', 'desktop');
    });
    await page.goto('/');
    await page.getByRole('button', { name: '手機版', exact: true }).tap();
    const frame = await openTouchscreenGenerator(page);
    await expectPhoneGeneratorWidth(page, frame);
    await frame.locator('.template-card').filter({ hasText: '暮光・餐酒小館' }).tap();
    await expectPhoneGeneratorWidth(page, frame);
    await expectPhoneGeneratorActions(page, frame);

    await frame.getByRole('button', { name: '預覽', exact: true }).tap();
    await expect(frame.locator('#mainCanvas')).toBeInViewport({ ratio: 0.99 });
    await expectPhoneGeneratorWidth(page, frame);
    await expectPhoneGeneratorActions(page, frame);

    await frame.locator('#exportBtn').tap();
    const downloadImage = frame.locator('#downloadImage');
    await expectWithinPhoneViewport(page, frame.locator('#modal'));
    await expect(downloadImage).toBeInViewport({ ratio: 0.99 });
    const downloadPromise = page.waitForEvent('download');
    await downloadImage.tap();
    const download = await downloadPromise;
    expect(await download.failure()).toBeNull();
    const bytes = await readFile(await download.path());
    expect(bytes.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a');
    expect([bytes.readUInt32BE(16), bytes.readUInt32BE(20)]).toEqual([2500, 843]);
    expect(bytes.length).toBeLessThan(1000000);
    await frame.locator('#closeExport').tap();
    await expectPhoneGeneratorActions(page, frame);

    await frame.locator('#applyToSimulator').tap();
    await expect(generatorDialog(page)).toHaveCount(0);
    await expectImageDimensions(page.locator('.mobile-selected-preview img'), 2500, 843);
  });
});

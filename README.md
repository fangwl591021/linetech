# linetech — LINE OA 教學模擬器

LINE Official Account Manager / App 的互動式教學模擬器。

## 核心原則

- 操作路徑、欄位名稱、設定順序盡量與 LINE 官方實際畫面一致，避免學員回到真正後台後混淆。
- 教學輔助 UI 與 LINE 模擬畫面分離，不把自訂功能混入官方介面。
- 第一版不登入、不接 D1、不呼叫真正 LINE API；資料以瀏覽器本機為主。

## 電腦版 Rich Menu Phase 1

1. LINE OA Manager 外框：上方導覽、左側選單、「聊天室相關 → 圖文選單」。
2. 圖文選單初始說明頁與「建立圖文選單」。
3. 基本設定：標題、開始/結束日期時間。
4. 內容設定：大/小版型選擇、背景圖片上傳、A~F 等熱區。
5. Action：優惠券、網址、文字、集點卡、不設定。
6. 選單列文字、預設顯示/隱藏。
7. 右側手機即時模擬：文字訊息、網址 WebView、優惠券/集點卡模擬回饋。
8. LocalStorage 儲存草稿。

## 手機版 Rich Menu Phase 1

依 2026 LINE Official Account App 實際畫面建立：

1. 手機 OA 主頁與功能九宮格。
2. 主頁點「圖文選單」進入介紹頁。
3. 點「建立」進入「內容設定（1/3）」。
4. 小 / 大版型選擇滿版浮層。
5. 選版型後顯示 A、B、C… 熱區預覽。
6. 模擬從手機上傳 JPG / JPEG / PNG。
7. 「選擇預設圖片」可開啟 Linetech 原創範本庫。
8. 未完成版型及圖片前，「下一步」保持 disabled。
9. 獨立教學輔助區顯示目前操作步驟。
10. 右下角可切換「電腦版 / 手機版」教學。

## Linetech 原創 Rich Menu 範本庫 V0.2

此區是 Linetech 自行擴充的教學功能，不是 LINE 官方內建圖庫。模板以自行產生的 SVG 圖像建立，不搬運 Canva 或其他第三方模板素材。

目前包含 6 套：

- 暖木咖啡｜餐飲｜大 6 格
- 柔光美學｜美容｜大 6 格
- 城市房產｜房地產｜大 4 格
- 商務顧問｜顧問｜大 4 格
- 好學教室｜教育｜小 3 格
- 好物選品｜零售｜小 3 格

### 可編輯範本流程

`選擇預設圖片 → Linetech 範本庫 → 選擇產業範本 → 編輯並套用`

目前可即時修改：

- 品牌名稱
- 主色
- 背景色
- 強調色
- A～F 各區塊選單文字（依版型數量）

編輯畫面會即時重新產生 Rich Menu 預覽；套用後同時帶入：

1. 自訂後的 Rich Menu 圖片
2. 對應的 LINE Rich Menu 熱區版型
3. 各區塊文字，供後續 Action 設定使用

這可避免「圖片格數」與「實際可點擊熱區」錯位。

## 選單生成器整合

Menu Atelier 選單生成器已直接整合進電腦版與手機版教學擴充區，可在模擬器中完成設計並套用。

- 電腦版：建立圖文選單 → 內容設定 → 教學擴充「選單生成器」。
- 手機版：圖文選單 → 建立 → 右側教學輔助區「選單生成器」。
- 選擇 [LINE OA 管理後台的 12 種版型](https://tw.linebiz.com/manual/line-official-account/oa-manager-richmenu/)，可編輯配色、文字、圖示與照片。點擊區隨版型固定。
- 按「套用到教學模擬器」，會同步帶入 2500 × 1686 px 或 2500 × 843 px 圖片、官方版型、文字／網址動作、選單列文字及預設展開設定。
- 儲存模擬器草稿後，重新整理仍保留設計；再次開啟生成器可繼續編輯。
- 可下載 1 MB 以內的 PNG／JPG。使用 LINE OA 管理後台時，選相同版型後上傳，再依 A～F 設定動作。LINE 動作 JSON 供使用 Messaging API 時另行下載。
- 舊版自訂熱區草稿可開啟生成器重新套用。舊「左 1、右 3」會移成「上 1、下 3」，保留按鈕內容。

生成器來自既有 Apps Script 專案的獨立 HTML，存放於 `public/menu-generator.html`，以同源訊息橋接接入共用視窗。照片與設計僅在瀏覽器處理；套用與測試不會呼叫 LINE API。取消視窗不會更動模擬器選單，生成器另有自己的本機自動草稿。

## 開發

```bash
npm install
npm run dev
```

## 建置

```bash
npm run build
```

## 驗證

```bash
npm ci
npx playwright install chromium
npm run build
npm test
```

## Cloudflare Workers 部署

```bash
npx wrangler login
npm run deploy
```

正式 Worker 名稱：`linetech`

## 架構

- `src/components/`：電腦版 Official Account Manager / Phone Simulator UI
- `src/mobile/MobileRichMenuSimulator.tsx`：手機版 Official Account App / Rich Menu 流程
- `src/mobile/presets.ts`：原創範本資料、色彩與 SVG 即時渲染器
- `src/mobile/PresetEditor.tsx`：可編輯範本工作區
- `src/domain/`：Rich Menu 資料模型與版型定義
- `src/App.tsx`：電腦版狀態與互動模擬
- `src/Root.tsx`：電腦版 / 手機版教學模式切換
- `public/menu-generator.html`：既有 Menu Atelier 編輯器及套用橋接
- `src/components/MenuGenerator.tsx`：共用生成器視窗
- `src/domain/menuGenerator.ts`：官方版型、圖片與動作驗證及舊草稿轉換
- `src/mobile.css`：手機版與教學輔助區樣式
- `src/mobile-library.css`：Linetech 原創範本庫與編輯器樣式

## 下一階段

- 手機版「內容設定（2/3）、（3/3）」與 Action 設定。
- 將範本文字直接帶入 A～F Action 編輯器作為提示名稱。
- 範本庫擴充到 30 套。
- 加入用途、格數、風格、色系篩選。
- 後續加入 Logo / 圖片替換與 AI Rich Menu 產生器。

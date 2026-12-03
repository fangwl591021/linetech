import type { Lesson } from './lessonTypes';

type AdminLessonId = 'dashboard' | 'businessProfile' | 'voom' | 'extensions' | 'shop' | 'oa-plus' |
  'settings' | 'notifications' | 'billing' | 'latest' | 'help';

export const adminLessons = {
  dashboard: {
    title: '主頁總覽',
    objective: '從主頁找到建立入口、基本設定捷徑和最近的練習紀錄。',
    steps: [
      '在電腦版點「主頁」，查看「建立新訊息」與「建立內容」。',
      '點「建立內容」查看可建立的素材，選擇「優惠券」開啟表單。',
      '回到「主頁」，展開「基本設定列表」中的「與好友用戶互動」，從捷徑開啟歡迎訊息。',
    ],
    mobileSteps: [
      '在手機版主頁查看各項功能捷徑，例如「群發訊息」、「優惠券」與「圖文選單」。',
      '點「優惠券」再點「建立」，找到優惠券領取條件。',
      '返回主頁，點「加入好友的歡迎訊息」，查看可新增的訊息格。',
    ],
    example: { title: '找到開店準備的兩個入口', fields: [
      ['優惠券', '建立折抵券時使用'],
      ['加入好友的歡迎訊息', '設定第一次加入好友時的問候'],
    ] },
    result: '兩條路徑分別開啟「建立優惠券」表單和「加入好友的歡迎訊息」設定頁。',
    manual: 'https://tw.linebiz.com/manual/line-official-account/oa-manager-basic/',
  },
  businessProfile: {
    title: '商業簡介',
    objective: '設定顧客能看到的商家資訊，並比較草稿與公開版本。',
    steps: [
      '開啟「商業簡介」，填寫「商業名稱」和「官方網站」。',
      '在「按鈕設定」勾選「官方網站」，回到商業簡介並點「預覽」。',
      '點顧客預覽中的「官方網站」確認網址，返回後按「公開」。',
    ],
    example: { title: '森日咖啡的商業簡介', fields: [
      ['商業名稱', '森日咖啡'], ['官方網站', 'https://example.com/cafe'], ['顧客端按鈕', '官方網站'],
    ] },
    result: '列表上的狀態變成「已發布」，預覽可切到「公開版本」查看剛設定的資訊。',
    manual: 'https://tw.linebiz.com/manual/line-official-account/oa-manager/',
  },
  voom: {
    title: 'LINE VOOM（歷史流程）',
    objective: '在模擬器練習舊版貼文流程。LINE VOOM 已於 2026 年 9 月 30 日在台灣結束服務。',
    steps: [
      '在電腦版點「LINE VOOM」，輸入「貼文內容」並選擇「顯示範圍」。',
      '按「儲存草稿」，在貼文列表找到草稿後按「編輯貼文」。',
      '按「發布練習貼文」，查看本機列表中的狀態變更。',
    ],
    example: { title: '週末預購貼文', fields: [
      ['貼文內容', '週末供應期間限定手沖，週五 18:00 前可在聊天室留言詢問。'], ['顯示範圍', '好友'],
    ] },
    result: '本機貼文列表顯示該筆練習貼文為「已發布 · 好友」。',
    manual: 'https://help.line.me/official_account_tw/web/categoryId/20008547/3/pc?lang=zh-Hant',
  },
  extensions: {
    title: '擴充功能',
    objective: '找到商業簡介與 LINE Touch 的入口，從適合的功能開始練習。',
    steps: [
      '開啟「擴充功能」，點「商業簡介相關服務」。',
      '查看商業簡介的基本資訊與預覽，再回到「擴充功能」。',
      '點「LINE Touch」，查看本機練習的啟用或動作設定。',
    ],
    example: { title: '店面接觸點的兩個入口', fields: [
      ['展示商家資訊', '商業簡介相關服務'], ['建立櫃檯感應動作', 'LINE Touch'],
    ] },
    result: '可從擴充功能清單進入商業簡介和 LINE Touch，各自使用原有的練習設定。',
    manual: 'https://tw.linebiz.com/manual/line-official-account/',
  },
  shop: {
    title: '開店幫手',
    objective: '在本機練習建立商品、設定庫存與查看上架狀態。',
    steps: [
      '若尚未啟用練習服務，從「開店幫手」點「前往 OA Plus」，完成啟用後回到開店幫手。',
      '輸入「練習出貨地」並按「儲存出貨設定」。',
      '輸入商品名稱、售價與庫存，將「商品狀態」設為「上架」，按「儲存商品」。',
    ],
    example: { title: '上架濾掛咖啡', fields: [
      ['練習出貨地', '臺北示範門市'], ['商品名稱', '濾掛咖啡（五入）'], ['售價（元）', '180'],
      ['庫存數量', '12'], ['商品狀態', '上架'],
    ] },
    result: '商品列表顯示「濾掛咖啡（五入）」已上架，價格為 NT$ 180，庫存為 12。',
    manual: 'https://tw.linebiz.com/faq/shop-apply/shop173/',
  },
  'oa-plus': {
    title: 'OA Plus',
    objective: '了解啟用練習服務後，如何進入開店設定。',
    steps: [
      '在電腦版點「OA Plus」，查看「服務啟用練習」的狀態。',
      '按「啟用 OA Plus 練習」，確認狀態更新。',
      '點「開啟開店幫手」，查看出貨設定與商品表單。',
    ],
    example: { title: '啟用本機開店練習', fields: [
      ['啟用按鈕', '啟用 OA Plus 練習'], ['下一步', '開啟開店幫手'],
    ] },
    result: '狀態更新為「練習帳號已啟用」，開店幫手可進一步儲存本機商品。',
    manual: 'https://tw.linebiz.com/faq/shop-apply/shop302/',
  },
  settings: {
    title: '設定',
    objective: '練習修改帳號名稱與狀態消息，並確認設定有儲存。',
    steps: [
      '進入「設定」→「帳號設定」。',
      '修改「帳號名稱」與「狀態消息」，按「儲存帳號設定」。',
      '返回後再次打開「帳號設定」，確認兩個欄位的資料。',
    ],
    example: { title: '更新練習帳號資訊', fields: [
      ['帳號名稱', '森日咖啡練習帳號'], ['狀態消息', '週二至週日 11:00–19:00'],
    ] },
    result: '畫面顯示「設定已儲存。」，重開頁面仍讀得到修改的名稱和狀態消息。',
    manual: 'https://tw.linebiz.com/manual/line-official-account/oa-manager/',
  },
  notifications: {
    title: '通知',
    objective: '練習分開設定聊天通知、系統通知和通知音。',
    steps: [
      '點電腦版右上方鈴鐺，進入「通知」的提醒設定。',
      '開啟「允許 LINE 官方帳號應用程式通知」，開啟「聊天通知」。',
      '點「通知音」選擇提示音，返回後再打開確認選擇已儲存。',
    ],
    mobileSteps: [
      '在手機版主頁點底部的鈴鐺，進入「提醒」。',
      '開啟「允許 LINE 官方帳號應用程式通知」，開啟「聊天通知」。',
      '點「通知音」選擇「短提示音」，返回再打開確認。',
    ],
    example: { title: '設定聊天提醒', fields: [
      ['允許應用程式通知', '開啟'], ['聊天通知', '開啟'], ['練習通知音', '短提示音'],
    ] },
    result: '畫面顯示「已儲存通知偏好。」，重開後仍顯示相同的提醒偏好。',
    manual: 'https://tw.linebiz.com/manual/line-official-account/oa-lac-notice/',
  },
  billing: {
    title: '帳務專區',
    objective: '查看練習帳號的訊息用量，演練切換方案和選擇練習付款方式。',
    steps: [
      '從電腦版「設定」進入「帳務專區」，在「總覽」查看本月練習訊息用量。',
      '切換到「推廣方案」，選擇一個練習方案，再回到「總覽」確認。',
      '開啟「付款方式」，從預設選項選擇練習方式。',
    ],
    mobileSteps: [
      '在手機版主頁點「帳務專區」，從「總覽」確認本月的練習訊息用量。',
      '切換到「推廣方案」選「中用量」，回到「總覽」確認。',
      '開啟「付款方式」，從預設選項選擇練習方式。',
    ],
    example: { title: '檢查方案與練習付款選項', fields: [
      ['練習方案', '中用量'], ['練習付款方式', 'LINE Pay（練習）'],
    ] },
    result: '總覽顯示「中用量」，付款方式頁保留「LINE Pay（練習）」的選擇。',
    manual: 'https://tw.linebiz.com/manual/line-official-account/20240903finace/',
  },
  latest: {
    title: '最新資訊',
    objective: '建立一則營業公告草稿，並預覽公告的顯示方式。',
    steps: [
      '在電腦版主頁的「最新資訊」區塊點「顯示更多」。',
      '點「建立」，輸入標題和內容，點「預覽」檢查。',
      '返回編輯後點「儲存」，在列表重新開啟草稿確認。',
    ],
    mobileSteps: [
      '在手機版主頁點「最新資訊」，再點「建立」。',
      '輸入標題和內容，點「預覽」檢查顯示方式。',
      '返回編輯後點「儲存」，在列表重新開啟草稿確認。',
    ],
    example: { title: '週六營業調整公告', fields: [
      ['標題', '本週六營業時間調整'], ['內容', '本週六營業時間改為 13:00–18:00，預訂商品請在當天 17:30 前取貨。'],
    ] },
    result: '「最新資訊」列表顯示草稿標題，重開後能看到完整的公告內容。',
  },
  help: {
    title: 'Help 說明中心',
    objective: '用關鍵字找到功能說明和對應的 LINE 官方手冊。',
    steps: [
      '開啟「Help」，在「搜尋說明」輸入要練習的功能。',
      '點清單中的搜尋結果，閱讀操作提示。',
      '點「查看 LINE 官方操作說明」，查看對應的官方手冊。',
    ],
    example: { title: '查詢圖文選單操作', fields: [
      ['搜尋說明', '圖文選單'], ['搜尋結果', '圖文選單'],
    ] },
    result: '開啟後可看到圖文選單的版型、圖片、熱區與使用期間提示，以及官方操作說明連結。',
    manual: 'https://tw.linebiz.com/manual/line-official-account/oa-maanger-manual-list/',
  },
} satisfies Record<AdminLessonId, Lesson>;

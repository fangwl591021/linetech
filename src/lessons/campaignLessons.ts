import type { Lesson } from './lessonTypes';

export const campaignLessons = {
  coupon: {
    title: '優惠券',
    objective: '建立一張當天可使用的折抵券，測試顧客領券與核銷。',
    steps: [
      '開啟「優惠券」，點「建立優惠券」（手機版為「建立」），選擇「無條件」。',
      '填寫名稱、有效期間和使用說明。選擇「折扣」與「元折抵」，輸入金額。',
      '點「儲存」，返回清單找到剛建立的券，再點「預覽」。',
      '在顧客畫面依序點「領取優惠券」和「模擬核銷」。',
    ],
    example: {
      title: '門市咖啡折抵券',
      fields: [
        ['優惠券名稱', '門市咖啡折抵券'],
        ['領取條件', '無條件'],
        ['有效期間', '今天 00:00 起，七天後 23:59 結束'],
        ['折抵金額', '50 元'],
        ['使用說明', '結帳前出示此券，每人限用一次。'],
      ],
    },
    result: '顧客預覽顯示折抵 50 元。完成核銷後，券面顯示「已核銷」。',
    manual: 'https://tw.linebiz.com/manual/line-official-account/oa-manager-coupon/',
  },
  stampcard: {
    title: '集點卡',
    objective: '建立五點兌換方案，並將已儲存的優惠券設為滿點禮。',
    steps: [
      '先完成「優惠券」教學，建立一張有效的門市咖啡折抵券。',
      '開啟「集點卡」，點「建立集點卡」，選擇卡片顏色、集滿點數和有效期限。',
      '在「滿點禮優惠」選擇門市咖啡折抵券，再點「儲存並公開集點卡」。',
      '要測試發點，可到圖文選單將一格設定為「集點卡」，在顧客模擬點該格並發放五點。',
    ],
    example: {
      title: '五杯咖啡集點活動',
      fields: [
        ['卡片顏色', '綠色'],
        ['集滿點數', '5 點'],
        ['滿點禮優惠', '門市咖啡折抵券'],
        ['有效期限', '最後一次使用後 6 個月'],
      ],
    },
    result: '清單顯示已公開的集點卡。顧客模擬集滿五點後可領取滿點禮。',
    manual: 'https://tw.linebiz.com/manual/line-official-account/oa-manager-stampcard/',
  },
  survey: {
    title: '問卷調查',
    objective: '建立單選問卷，確認顧客能選擇答案並送出。',
    steps: [
      '在電腦版開啟「問卷調查」，點「建立問卷調查」。',
      '填寫名稱與開放日期，再填單選問題及兩個不同的選項。',
      '點「儲存並啟用問卷」，從清單開啟「查看問卷」。',
      '在預覽選一個答案，點「送出答案」。',
    ],
    example: {
      title: '週末門市體驗問卷',
      fields: [
        ['問卷名稱', '週末門市體驗問卷'],
        ['開始日期／結束日期', '今天／七天後'],
        ['單選問題', '你想參加哪一場咖啡體驗？'],
        ['選項 1', '平日下午'],
        ['選項 2', '週末上午'],
      ],
    },
    result: '預覽顯示「已送出練習答案」。只有從已送達的顧客訊息填答，才會累計在本機的練習答案。',
    manual: 'https://tw.linebiz.com/manual/line-official-account/oa-manager-survey/',
  },
  lineTouch: {
    title: 'LINE Touch',
    objective: '把一個動作綁定到練習 NFC 標籤，再用模擬感應確認結果。',
    steps: [
      '開啟「LINE Touch」，閱讀使用條款後開始使用。',
      '選「動作設定」→「建立動作」，填寫名稱、選擇動作類型，再點「儲存動作」。',
      '返回後進入「NFC 標籤」，輸入標籤名稱、選擇「綁定動作」，再登錄練習標籤。',
      '點「模擬感應 服務台」，查看感應結果。',
    ],
    example: {
      title: '櫃台感應牌',
      fields: [
        ['動作名稱', '櫃台品牌介紹'],
        ['動作類型', '顯示基本檔案'],
        ['標籤名稱', '服務台'],
        ['綁定動作', '櫃台品牌介紹'],
      ],
    },
    result: '感應結果顯示「顯示基本檔案」。這個流程使用本機練習標籤。',
    manual: 'https://tw.linebiz.com/manual/line-touch/line-touch-action-settings-pc/',
  },
  audience: {
    title: '受眾',
    objective: '用內建的聊天標籤資料建立受眾，供後續漸進式訊息練習使用。',
    steps: [
      '在電腦版開啟「受眾」，點「建立受眾」。',
      '輸入名稱，將「受眾類型」設定為「聊天標籤受眾」。',
      '選擇「練習資料來源」的「門市會員」，再點「儲存受眾」。',
    ],
    example: {
      title: '門市回訪常客',
      fields: [
        ['受眾名稱', '門市回訪常客'],
        ['受眾類型', '聊天標籤受眾'],
        ['練習資料來源', '門市會員'],
      ],
    },
    result: '清單出現「門市回訪常客」，顯示可用，包含 18 位練習對象。',
    manual: 'https://tw.linebiz.com/manual/line-official-account/oa-mange-daududience/',
  },
  'line-tag': {
    title: '追蹤（LINE Tag）',
    objective: '用兩筆模擬事件比較網址符合與不符合轉換規則的差別。',
    steps: [
      '在電腦版開啟「追蹤（LINE Tag）」，點「建立轉換」。',
      '填寫名稱、類型與網址條件，點「儲存轉換」，接著勾選「啟用本機追蹤」。',
      '將事件類型設為「轉換」，依序輸入兩個範例網址，每次都按「記錄測試事件」。',
    ],
    example: {
      title: '完成預約轉換',
      fields: [
        ['轉換名稱', '完成預約'],
        ['轉換類型', '轉換'],
        ['網址包含', '/booking/success'],
        ['符合網址', 'https://example.com/booking/success'],
        ['不符合網址', 'https://example.com/booking/start'],
      ],
    },
    result: '本機事件紀錄依序顯示符合 1 條規則和 0 條規則。',
    manual: 'https://tw.linebiz.com/manual/line-official-account/oa-manager-linetag/',
  },
  addfriend: {
    title: '增加好友人數',
    objective: '設計一張櫃台宣傳海報，並從顧客預覽練習加入好友。',
    steps: [
      '開啟「增加好友人數」，選擇「建立海報」。',
      '在教學區填寫海報標語，確認行動條碼出現在預覽。',
      '點「儲存教學海報」下載圖片，再點「模擬加入好友」查看顧客流程。',
    ],
    example: {
      title: '門市櫃台招募海報',
      fields: [
        ['工具', '建立海報'],
        ['海報標語', '加入好友，掌握本週手沖豆單'],
      ],
    },
    result: '可下載含行動條碼的教學海報，顧客畫面顯示「已模擬加入好友」。',
    manual: 'https://tw.linebiz.com/manual/line-official-account/oa-manager-addfriend/',
  },
  analytics: {
    title: '分析',
    objective: '從聊天與優惠券頁籤讀出本機練習的活動數。',
    steps: [
      '先用「聊天」教學傳送一則訊息。也可以用「優惠券」教學儲存一張有效的券。',
      '開啟「分析」，切到「聊天」，查看「已傳送聊天訊息」。',
      '切到「優惠券」，比較「已建立優惠券」和「可使用優惠券」。',
    ],
    example: {
      title: '門市活動檢查',
      fields: [
        ['聊天頁籤', '已傳送聊天訊息'],
        ['優惠券頁籤', '已建立優惠券、可使用優惠券'],
        ['比較方式', '記下操作前後的數字'],
      ],
    },
    result: '一次本機聊天回覆使已傳送則數增加 1，尚在效期內的已儲存券會計入可使用數。',
    manual: 'https://tw.linebiz.com/manual/line-official-account/oa-manager-analysis/',
  },
  chat: {
    title: '聊天',
    objective: '從對話內容找到顧客，回覆後加上方便再次搜尋的標籤。',
    steps: [
      '開啟「聊天」，在「搜尋聊天」輸入「營業」，選擇練習聯絡人王小明。',
      '在「輸入訊息」填寫回覆，點「傳送訊息」。',
      '點「管理」，填入聊天標籤並點「新增標籤」，回到列表後以標籤搜尋。',
    ],
    example: {
      title: '回覆營業時間',
      fields: [
        ['搜尋聊天', '營業'],
        ['輸入訊息', '您好，今天營業到晚上九點。'],
        ['新增聊天標籤', '營業時間'],
      ],
    },
    result: '練習聊天室顯示已傳送的回覆，搜尋「營業時間」可找到該對話。',
    manual: 'https://tw.linebiz.com/manual/line-official-account/oa-manager-chatting/',
  },
} satisfies Record<'coupon' | 'stampcard' | 'survey' | 'lineTouch' | 'audience' | 'line-tag' | 'addfriend' | 'analytics' | 'chat', Lesson>;

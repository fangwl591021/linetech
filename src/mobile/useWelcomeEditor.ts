import { useState } from 'react';
import { describeReplyMessage, replyMessagesValid } from './replyMessageTypes';
import { readTraining, readWelcomeMessages, updateTraining, useTraining } from './trainingState';

export function useWelcomeEditor() {
  const { welcomeEnabled } = useTraining();
  const [messages, setMessages] = useState(() => readWelcomeMessages(readTraining()));
  const [feedback, setFeedback] = useState<{ text: string; error?: boolean } | null>(null);
  const valid = replyMessagesValid(messages);

  function save() {
    if (!valid) return;
    const saved = updateTraining({ welcomeMessages: messages, welcome: messages.map(describeReplyMessage) });
    setFeedback(saved ? { text: '歡迎訊息已儲存於本機。' } : { text: '儲存失敗，請確認瀏覽器儲存空間。', error: true });
  }

  function changeEnabled(enabled: boolean) {
    const saved = updateTraining({ welcomeEnabled: enabled });
    setFeedback(saved ? { text: enabled ? '已啟用歡迎訊息。' : '已停用歡迎訊息。' } : { text: '無法儲存回應設定。', error: true });
  }

  return { messages, setMessages, welcomeEnabled, changeEnabled, valid, feedback, save };
}

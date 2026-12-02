export const replyMessageTypes = [
  '文字', '照片', '圖文訊息', '多頁訊息', '影片', '優惠券', '進階影片訊息', '貼圖', '語音訊息',
] as const;

export const welcomeMessageTypes = [...replyMessageTypes, '問卷調查'] as const;
export const replyMessageLimit = 5;
export type ReplyMessageType = typeof welcomeMessageTypes[number];

export interface TypedReplyMessage {
  id: string;
  type: ReplyMessageType;
  value: string;
  name?: string;
}

export function newReplyMessage(type: ReplyMessageType, value = ''): TypedReplyMessage {
  return { id: crypto.randomUUID(), type, value };
}

export function toTypedReplyMessage(text: string): TypedReplyMessage {
  return newReplyMessage('文字', text);
}

export function describeReplyMessage(message: TypedReplyMessage) {
  if (message.type === '文字' || message.type === '貼圖') return message.value;
  return message.name || message.type;
}

export function replyMessagesValid(messages: TypedReplyMessage[]) {
  return messages.length > 0 && messages.length <= replyMessageLimit &&
    messages.every(message => Boolean(message.value.trim()));
}

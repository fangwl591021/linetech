import type { ReactNode } from 'react';
import { ReplyMessageContent } from './AutoReplyMessages';
import type { AssetData } from './trainingAssets';
import { readWelcomeMessages, useTraining } from './trainingState';

export function FriendWelcomePreview({ assets, children }: { assets: AssetData; children?: ReactNode }) {
  const training = useTraining();
  const messages = training.welcomeEnabled ? readWelcomeMessages(training) : [];

  return <div className="friend-welcome-preview">
    {!training.welcomeEnabled ? <p>歡迎訊息目前停用</p>
      : messages.length === 0 ? <p>尚未儲存歡迎訊息</p>
      : messages.map(message => <div className="broadcast-preview-chip" key={message.id}>
        <ReplyMessageContent message={message} assets={assets} />
      </div>)}
    {children}
  </div>;
}

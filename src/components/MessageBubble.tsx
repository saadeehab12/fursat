import React from 'react';

type MessageBubbleProps = {
  text: string;
};

export function MessageBubble({ text }: MessageBubbleProps) {
  return (
    <div className="message-bubble" aria-label="WhatsApp message preview">
      {text}
    </div>
  );
}

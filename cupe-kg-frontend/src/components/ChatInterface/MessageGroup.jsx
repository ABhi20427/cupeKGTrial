import React from 'react';
import './MessageGroup.css';

const formatTimestamp = (timestamp) => {
  const diffInMinutes = Math.floor((Date.now() - new Date(timestamp)) / 60000);
  if (diffInMinutes < 1) return 'Just now';
  if (diffInMinutes < 60) return `${diffInMinutes}m ago`;
  if (diffInMinutes < 1440) return `${Math.floor(diffInMinutes / 60)}h ago`;
  return new Date(timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
};

// **bold**, *italic* and _italic_ inside one line. Built as React elements, never as HTML.
const INLINE = /(\*\*[^*]+\*\*|\*[^*\s][^*]*\*|_[^_\s][^_]*_)/g;

export const renderInline = (line, keyPrefix) =>
  line.split(INLINE).filter(Boolean).map((part, i) => {
    const key = `${keyPrefix}-${i}`;
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return <strong key={key}>{part.slice(2, -2)}</strong>;
    }
    if ((part.startsWith('*') && part.endsWith('*')) || (part.startsWith('_') && part.endsWith('_'))) {
      if (part.length > 2) return <em key={key}>{part.slice(1, -1)}</em>;
    }
    return <React.Fragment key={key}>{part}</React.Fragment>;
  });

/** Bot replies use a little markdown: paragraphs, "• " / "- " bullet lines and inline emphasis. */
export const FormattedText = ({ text }) => {
  const blocks = [];
  let list = null;
  (text || '').split('\n').forEach((raw, i) => {
    const line = raw.trimEnd();
    const bullet = line.match(/^\s*(?:•|-|\*)\s+(.*)$/);
    if (bullet) {
      if (!list) {
        list = [];
        blocks.push({ type: 'list', items: list, key: `l${i}` });
      }
      list.push({ text: bullet[1], key: `i${i}` });
      return;
    }
    list = null;
    if (line.trim()) blocks.push({ type: 'p', text: line, key: `p${i}` });
  });

  return blocks.map((block) =>
    block.type === 'list' ? (
      <ul key={block.key}>
        {block.items.map((item) => <li key={item.key}>{renderInline(item.text, item.key)}</li>)}
      </ul>
    ) : (
      <p key={block.key}>{renderInline(block.text, block.key)}</p>
    )
  );
};

const MessageGroup = ({ messages, onSuggestionClick }) => (
  <div className="message-group">
    {messages.map((message) => (
      <div key={message.id} className={`message ${message.type}-message`}>
        <div className="message-content">
          {message.type === 'bot' ? <FormattedText text={message.text} /> : <p>{message.text}</p>}
        </div>
        <div className="message-timestamp">
          {formatTimestamp(message.timestamp)}
          {message.type === 'user' && message.status !== 'delivered' && (
            <span className="message-status"> · sending</span>
          )}
        </div>

        {message.type === 'bot' && message.suggestions?.length > 0 && (
          <div className="message-suggestions">
            {message.suggestions.map((suggestion, i) => (
              <button
                key={i}
                className="suggestion-button"
                onClick={() => onSuggestionClick(suggestion)}
              >
                {suggestion}
              </button>
            ))}
          </div>
        )}
      </div>
    ))}
  </div>
);

export default MessageGroup;

import React from 'react';
import './MessageGroup.css';

const formatTimestamp = (timestamp) => {
  const diffInMinutes = Math.floor((Date.now() - new Date(timestamp)) / 60000);
  if (diffInMinutes < 1) return 'Just now';
  if (diffInMinutes < 60) return `${diffInMinutes}m ago`;
  if (diffInMinutes < 1440) return `${Math.floor(diffInMinutes / 60)}h ago`;
  return new Date(timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
};

const MessageGroup = ({ messages, onSuggestionClick }) => (
  <div className="message-group">
    {messages.map((message) => (
      <div key={message.id} className={`message ${message.type}-message`}>
        <div className="message-content">
          <p>{message.text}</p>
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

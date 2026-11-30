import React, { useState } from 'react';
import { Message } from '../types/whatsapp';
import { Check, CheckCheck, FileText, Play, Pause, ArrowDownToLine, Image as ImageIcon } from 'lucide-react';

interface MessageBubbleProps {
  message: Message;
  showSenderName?: boolean;
}

const WAVEFORM_HEIGHT_CLASSES = [
  'h-2',
  'h-3.5',
  'h-1.5',
  'h-4',
  'h-3',
  'h-2.5',
  'h-4',
  'h-3',
  'h-3.5',
  'h-2',
  'h-4',
  'h-2.5',
  'h-3.5',
  'h-2',
  'h-3',
  'h-4',
];

export const MessageBubble: React.FC<MessageBubbleProps> = ({ message, showSenderName }) => {
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);
  const [attachmentImgError, setAttachmentImgError] = useState(false);

  if (message.messageType === 'system') {
    return (
      <div className="flex justify-center my-3 px-4">
        <div className="bg-amber-50 border border-amber-200/80 text-amber-900 text-xs px-3.5 py-1.5 rounded-lg max-w-md text-center">
          <span>{message.content}</span>
        </div>
      </div>
    );
  }

  const isMe = message.isFromMe;
  const timeFormatted = new Date(message.timestamp).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });

  const isAutoSent =
    Boolean(message.isAutoReply) ||
    message.source === 'keyword_auto_reply' ||
    message.source === 'fallback_auto_reply' ||
    message.source === 'ai_auto_reply';

  const showSeparateSenderPhone =
    Boolean(message.senderPhone) &&
    message.senderName.replace(/\s+/g, '') !== message.senderPhone?.replace(/\s+/g, '');

  return (
    <div className={`flex w-full my-1.5 px-4 ${isMe ? 'justify-end' : 'justify-start'}`}>
      <div
        className={`relative max-w-[85%] md:max-w-[68%] rounded-2xl px-3.5 py-2.5 shadow-2xs ${
          isMe
            ? 'bg-[#d9fdd3] text-slate-900 rounded-tr-xs border border-emerald-200/70'
            : 'bg-white text-slate-900 border border-slate-200/70 rounded-tl-xs'
        }`}
      >
        {/* Group Sender Name + Actual Sender Phone Number */}
        {showSenderName && !isMe && (
          <div className="flex items-baseline gap-2 mb-1 text-xs">
            <span className="font-semibold text-[#008069] truncate">{message.senderName}</span>
            {showSeparateSenderPhone && (
              <span className="text-[11px] font-mono tabular-nums text-slate-500 shrink-0">
                {message.senderPhone}
              </span>
            )}
          </div>
        )}

        {/* Quoted Message Preview */}
        {message.quotedMessage && (
          <div className="p-2 mb-2 rounded-lg text-xs bg-black/5 border border-black/10">
            <p className="font-semibold text-[11px] text-[#008069]">{message.quotedMessage.senderName}</p>
            <p className="truncate text-[11px] text-slate-600">{message.quotedMessage.text}</p>
          </div>
        )}

        {/* Message Attachments */}
        {message.attachment && (
          <div className="mb-2">
            {message.attachment.type === 'image' && (
              <div className="rounded-lg overflow-hidden border border-black/10 bg-slate-50">
                {message.attachment.url && !attachmentImgError ? (
                  <img
                    src={message.attachment.url}
                    alt={message.attachment.fileName || 'Shared image'}
                    referrerPolicy="no-referrer"
                    onError={() => setAttachmentImgError(true)}
                    className="w-full max-h-64 object-cover block"
                    loading="lazy"
                  />
                ) : (
                  <div className="w-56 h-32 flex flex-col items-center justify-center gap-1.5 bg-slate-100 text-slate-500 p-4">
                    <ImageIcon className="w-6 h-6 text-slate-400" />
                    <span className="text-[11px] font-medium truncate max-w-full">
                      {message.attachment.fileName || 'Shared Photo'}
                    </span>
                  </div>
                )}
                {message.attachment.fileName && (
                  <div className="px-2.5 py-1 text-[11px] flex justify-between items-center text-slate-600 bg-black/5">
                    <span className="truncate">{message.attachment.fileName}</span>
                    {message.attachment.fileSize && (
                      <span className="font-mono tabular-nums shrink-0 ml-2">{message.attachment.fileSize}</span>
                    )}
                  </div>
                )}
              </div>
            )}

            {message.attachment.type === 'audio' && (
              <div className="flex items-center gap-3 p-2.5 rounded-xl bg-black/5">
                <button
                  type="button"
                  onClick={() => setIsPlayingAudio(!isPlayingAudio)}
                  className="w-9 h-9 rounded-full bg-[#00a884] hover:bg-[#008069] text-white flex items-center justify-center transition-colors cursor-pointer shrink-0"
                  aria-label={isPlayingAudio ? 'Pause voice note' : 'Play voice note'}
                >
                  {isPlayingAudio ? (
                    <Pause className="w-4 h-4 fill-current" />
                  ) : (
                    <Play className="w-4 h-4 fill-current ml-0.5" />
                  )}
                </button>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1 h-5">
                    {WAVEFORM_HEIGHT_CLASSES.map((hClass, i) => (
                      <div
                        key={i}
                        className={`w-1 rounded-full ${hClass} ${
                          isPlayingAudio ? 'bg-[#008069]' : 'bg-slate-400'
                        }`}
                      />
                    ))}
                  </div>
                  <div className="flex justify-between items-center mt-1 text-[10px] text-slate-500 font-mono tabular-nums">
                    <span>{isPlayingAudio ? 'Playing' : 'Voice Note'}</span>
                    <span>{message.attachment.duration || '0:35'}</span>
                  </div>
                </div>
              </div>
            )}

            {message.attachment.type === 'document' && (
              <div className="flex items-center gap-3 p-2.5 rounded-xl border border-black/10 bg-white/70">
                <div className="w-9 h-9 rounded-lg flex items-center justify-center bg-slate-100 text-slate-700 shrink-0">
                  <FileText className="w-4 h-4" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-medium truncate text-slate-900">
                    {message.attachment.fileName || 'Document'}
                  </p>
                  {message.attachment.fileSize && (
                    <p className="text-[10px] text-slate-500 font-mono tabular-nums">
                      {message.attachment.fileSize}
                    </p>
                  )}
                </div>
                {message.attachment.url && (
                  <a
                    href={message.attachment.url}
                    download={message.attachment.fileName || 'document'}
                    className="p-1.5 rounded-full hover:bg-black/10 text-slate-600 cursor-pointer"
                    title="Download Document"
                  >
                    <ArrowDownToLine className="w-4 h-4" />
                  </a>
                )}
              </div>
            )}
          </div>
        )}

        {/* Text Content */}
        {message.content && (
          <p className="text-[13.5px] whitespace-pre-wrap break-words leading-relaxed text-slate-900">
            {message.content}
          </p>
        )}

        {/* Unboxed Metadata Footer */}
        <div className="flex items-center justify-end gap-1.5 mt-1 text-[10px] text-slate-500 select-none">
          {isAutoSent && (
            <>
              <span className="text-[#008069] font-medium">
                {message.isFallbackReply || message.source === 'fallback_auto_reply'
                  ? 'Fallback Reply'
                  : message.matchedKeyword
                  ? `Keyword "${message.matchedKeyword}"`
                  : 'Auto-Reply'}
              </span>
              <span aria-hidden="true">·</span>
            </>
          )}

          {message.source === 'imported_export' && (
            <>
              <span>Imported</span>
              <span aria-hidden="true">·</span>
            </>
          )}

          <span className="font-mono tabular-nums">{timeFormatted}</span>

          {isMe && (
            <span>
              {message.status === 'sent' && <Check className="w-3.5 h-3.5 text-slate-500" />}
              {message.status === 'delivered' && <CheckCheck className="w-3.5 h-3.5 text-slate-500" />}
              {message.status === 'read' && <CheckCheck className="w-3.5 h-3.5 text-sky-500" />}
            </span>
          )}
        </div>
      </div>
    </div>
  );
};

import React, { useState, useEffect, useRef } from 'react';
import {
  Send,
  Paperclip,
  RefreshCw,
  Image as ImageIcon,
  FileText,
  Archive,
  Copy,
  Check,
  QrCode,
  Zap,
  SlidersHorizontal,
} from 'lucide-react';
import { Conversation, Message } from '../types/whatsapp';
import { MessageBubble } from './MessageBubble';
import { ContactAvatar } from './ContactAvatar';
import { safeFetchJson } from '../utils/api';

interface ChatWindowProps {
  conversation: Conversation | null;
  isConnected: boolean;
  globalAutoReplyEnabled: boolean;
  autoReplyToAllChats: boolean;
  onOpenQR: () => void;
  onOpenExportModal: () => void;
  onOpenKeywordSettings: () => void;
  onToggleChatAI: (chatId: string) => void;
}

export const ChatWindow: React.FC<ChatWindowProps> = ({
  conversation,
  isConnected,
  globalAutoReplyEnabled,
  autoReplyToAllChats,
  onOpenQR,
  onOpenExportModal,
  onOpenKeywordSettings,
  onToggleChatAI,
}) => {
  const [messages, setMessages] = useState<Message[]>([]);
  const [page, setPage] = useState<number>(1);
  const [hasMore, setHasMore] = useState<boolean>(false);
  const [remainingCount, setRemainingCount] = useState<number>(0);
  const [isLoadingMessages, setIsLoadingMessages] = useState<boolean>(false);
  const [isLoadingMore, setIsLoadingMore] = useState<boolean>(false);
  const [inputText, setInputText] = useState<string>('');
  const [isMatchingReply, setIsMatchingReply] = useState<boolean>(false);
  const [showAttachMenu, setShowAttachMenu] = useState<boolean>(false);
  const [copiedPhone, setCopiedPhone] = useState<boolean>(false);
  const [matchNotice, setMatchNotice] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const docInputRef = useRef<HTMLInputElement>(null);
  const loadedChatIdRef = useRef<string | null>(null);
  const prevMsgCountRef = useRef<number>(0);

  const fetchMessages = async (
    chatId: string,
    pageNum = 1,
    appendOlder = false,
    silent = false
  ) => {
    try {
      if (pageNum === 1 && !silent) setIsLoadingMessages(true);
      else if (pageNum > 1) setIsLoadingMore(true);

      const { data } = await safeFetchJson(
        `/api/conversations/${encodeURIComponent(chatId)}/messages?page=${pageNum}&limit=25`
      );

      if (data?.messages) {
        if (appendOlder) {
          setMessages((prev) => {
            const existingIds = new Set(prev.map((m) => m.id));
            const newOlder = data.messages.filter((m: Message) => !existingIds.has(m.id));
            return [...newOlder, ...prev];
          });
        } else {
          setMessages(data.messages);
        }
        setHasMore(Boolean(data.hasMore));
        setRemainingCount(data.remainingCount || 0);
        setPage(data.page || pageNum);
      }
    } finally {
      if (!silent) setIsLoadingMessages(false);
      setIsLoadingMore(false);
    }
  };

  useEffect(() => {
    if (!conversation?.id) {
      loadedChatIdRef.current = null;
      return;
    }

    const isSwitchingChat = loadedChatIdRef.current !== conversation.id;
    loadedChatIdRef.current = conversation.id;

    fetchMessages(conversation.id, 1, false, !isSwitchingChat);

    if ((conversation.unreadCount || 0) > 0) {
      safeFetchJson(`/api/conversations/${encodeURIComponent(conversation.id)}/read`, {
        method: 'POST',
      });
    }

    if (isSwitchingChat) {
      setMatchNotice(null);
      prevMsgCountRef.current = 0;
    }
  }, [conversation?.id, conversation?.lastMessage?.timestamp, conversation?.unreadCount]);

  useEffect(() => {
    if (!isLoadingMore && messages.length !== prevMsgCountRef.current) {
      prevMsgCountRef.current = messages.length;
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages.length, isLoadingMore]);

  const handleLoadOlder = () => {
    if (!conversation || !hasMore || isLoadingMore) return;
    fetchMessages(conversation.id, page + 1, true);
  };

  const handleSendMessage = async (customContent?: string, type = 'text', attachment?: any) => {
    const textToSend = customContent !== undefined ? customContent : inputText;
    if (!textToSend.trim() && !attachment) return;
    if (!conversation) return;

    const { data } = await safeFetchJson('/api/messages/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chatId: conversation.id,
        content: textToSend,
        messageType: type,
        attachment,
      }),
    });

    if (data?.success && data.message) {
      setMessages((prev) =>
        prev.some((message) => message.id === data.message.id) ? prev : [...prev, data.message]
      );
      if (customContent === undefined) setInputText('');
      setShowAttachMenu(false);
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>, fileCategory: 'image' | 'document') => {
    const file = e.target.files?.[0];
    if (!file || !conversation) return;
    e.target.value = '';
    setShowAttachMenu(false);

    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = reader.result as string;
      const sizeKb = Math.max(1, Math.round(file.size / 1024));
      const formattedSize = sizeKb >= 1024 ? `${(sizeKb / 1024).toFixed(1)} MB` : `${sizeKb} KB`;
      handleSendMessage(inputText.trim(), fileCategory, {
        type: fileCategory,
        url: dataUrl,
        dataBase64: dataUrl,
        fileName: file.name,
        fileSize: formattedSize,
        mimeType: file.type,
      });
      setInputText('');
    };
    reader.readAsDataURL(file);
  };

  const handleMatchKeywordReply = async () => {
    if (!conversation) return;
    setIsMatchingReply(true);
    setMatchNotice(null);
    try {
      const { data } = await safeFetchJson('/api/ai/reply', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ chatId: conversation.id }),
      });

      if (data?.success && data.replyText) {
        setInputText(data.replyText);
        if (data.matchType === 'keyword' && data.matchedKeyword) {
          setMatchNotice(`Matched keyword "${data.matchedKeyword}"`);
        } else if (data.matchType === 'fallback') {
          setMatchNotice('Filled configured fallback reply');
        }
      } else {
        setMatchNotice('No matching keyword or active fallback rule found');
      }
      setTimeout(() => setMatchNotice(null), 3500);
    } finally {
      setIsMatchingReply(false);
    }
  };

  const handleCopyPhone = () => {
    if (!conversation?.phoneNumber) return;
    navigator.clipboard.writeText(conversation.phoneNumber);
    setCopiedPhone(true);
    setTimeout(() => setCopiedPhone(false), 2000);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  const formatHeaderDate = (timestamp: number) => {
    const date = new Date(timestamp);
    const now = new Date();
    if (date.toDateString() === now.toDateString()) return 'Today';
    const yesterday = new Date(now);
    yesterday.setDate(now.getDate() - 1);
    if (date.toDateString() === yesterday.toDateString()) return 'Yesterday';
    return date.toLocaleDateString([], {
      weekday: 'long',
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  };

  if (!conversation) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center bg-[#f0f2f5] p-8 text-center select-none border-b-4 border-[#00a884]">
        <div className="w-16 h-16 rounded-2xl bg-white shadow-2xs text-[#008069] flex items-center justify-center mb-5 border border-slate-200">
          <QrCode className="w-8 h-8" />
        </div>
        <h2 className="text-xl font-bold text-slate-900">WhatsApp Web &amp; Keyword Auto-Reply</h2>
        <p className="text-xs text-slate-600 max-w-md mt-2 leading-relaxed">
          {isConnected
            ? 'Select a conversation on the left to view live profile pictures, verified phone numbers, and chat messages, or configure your keyword and fallback replies.'
            : 'Link your WhatsApp account via QR scan or phone pairing code to synchronize chats, contact numbers, profile pictures, and automatic keyword replies.'}
        </p>

        <div className="flex flex-wrap items-center justify-center gap-3 mt-6">
          {!isConnected && (
            <button
              type="button"
              onClick={onOpenQR}
              className="px-5 py-2.5 bg-[#00a884] hover:bg-[#008069] text-white font-semibold rounded-lg text-xs flex items-center gap-2 transition-colors cursor-pointer"
            >
              <QrCode className="w-4 h-4" />
              <span>Connect WhatsApp</span>
            </button>
          )}
          <button
            type="button"
            onClick={onOpenKeywordSettings}
            className="px-4 py-2.5 bg-white hover:bg-slate-50 border border-slate-300 text-slate-800 font-semibold rounded-lg text-xs flex items-center gap-2 transition-colors cursor-pointer"
          >
            <SlidersHorizontal className="w-4 h-4 text-[#008069]" />
            <span>Set Keyword &amp; Fallback Replies</span>
          </button>
        </div>
      </div>
    );
  }

  const isChatAutoReplyActive =
    conversation.aiAutoReplyEnabled || (autoReplyToAllChats && !conversation.isGroup);

  return (
    <main className="flex-1 flex flex-col h-full bg-[#efeae2] relative overflow-hidden select-text">
      {/* Chat Header with Real Profile Picture & Verified Actual Phone Number */}
      <header className="bg-white border-b border-slate-200 px-4 py-2.5 flex items-center justify-between gap-4 select-none z-10 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <ContactAvatar
            jid={conversation.id}
            name={conversation.name}
            phoneNumber={conversation.phoneNumber}
            avatarUrl={conversation.avatarUrl}
            isGroup={conversation.isGroup}
            isConnected={isConnected}
            size="md"
            onlineStatus={conversation.onlineStatus}
          />

          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-bold text-slate-900 truncate">
                {conversation.name}
              </h2>
              {conversation.pushName &&
                conversation.pushName !== conversation.name &&
                !conversation.isGroup && (
                  <span className="text-xs text-slate-400 truncate hidden sm:inline">
                    (~{conversation.pushName})
                  </span>
                )}
            </div>

            {/* Subtitle: Actual Phone Number + Copy Button + Presence */}
            <div className="flex items-center gap-2 text-xs text-slate-500 mt-0.5">
              {conversation.isGroup ? (
                <span className="truncate">
                  Group · {conversation.participants?.length || 2} participants
                </span>
              ) : conversation.phoneNumber ? (
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="font-mono tabular-nums font-medium text-slate-700 whitespace-nowrap">
                    {conversation.phoneNumber}
                  </span>
                  <button
                    type="button"
                    onClick={handleCopyPhone}
                    className="p-0.5 text-slate-400 hover:text-slate-700 rounded transition-colors cursor-pointer"
                    title="Copy phone number"
                  >
                    {copiedPhone ? (
                      <Check className="w-3 h-3 text-emerald-600" />
                    ) : (
                      <Copy className="w-3 h-3" />
                    )}
                  </button>
                  {conversation.onlineStatus && conversation.onlineStatus !== 'offline' && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="text-[#008069] font-medium whitespace-nowrap">
                        {conversation.onlineStatus}
                      </span>
                    </>
                  )}
                </div>
              ) : (
                <span>Resolving WhatsApp phone number...</span>
              )}
            </div>
          </div>
        </div>

        {/* Chat Header Actions */}
        <div className="flex items-center gap-2 shrink-0">
          {!autoReplyToAllChats || conversation.isGroup ? (
            <button
              type="button"
              onClick={() => onToggleChatAI(conversation.id)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer border ${
                conversation.aiAutoReplyEnabled
                  ? 'bg-emerald-50 text-[#008069] border-emerald-300'
                  : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
              }`}
              title="Toggle keyword auto-reply for this chat"
            >
              <Zap className="w-3.5 h-3.5" />
              <span>Chat Reply: {conversation.aiAutoReplyEnabled ? 'On' : 'Off'}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenKeywordSettings}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer border ${
                globalAutoReplyEnabled && isChatAutoReplyActive
                  ? 'bg-emerald-50 text-[#008069] border-emerald-300'
                  : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
              }`}
              title="Configure keyword rules and fallback reply"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>{globalAutoReplyEnabled ? 'Keyword Rules Active' : 'Keyword Rules Paused'}</span>
            </button>
          )}
        </div>
      </header>

      {/* Messages Scroll Area */}
      <div className="flex-1 overflow-y-auto p-2 sm:p-4 space-y-1 relative bg-[radial-gradient(#0f172a0d_1px,transparent_1px)] bg-[size:18px_18px]">
        {hasMore && (
          <div className="flex justify-center my-2">
            <button
              type="button"
              onClick={handleLoadOlder}
              disabled={isLoadingMore}
              className="px-4 py-1.5 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-lg border border-slate-200 flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              {isLoadingMore ? (
                <>
                  <RefreshCw className="w-3.5 h-3.5 animate-spin text-[#008069]" />
                  <span>Loading older messages...</span>
                </>
              ) : (
                <>
                  <Archive className="w-3.5 h-3.5 text-slate-500" />
                  <span>Load older messages ({remainingCount})</span>
                </>
              )}
            </button>
          </div>
        )}

        {isLoadingMessages ? (
          <div className="flex flex-col items-center justify-center h-48 text-slate-500 gap-2">
            <RefreshCw className="w-5 h-5 animate-spin text-[#008069]" />
            <span className="text-xs">Loading conversation...</span>
          </div>
        ) : messages.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-48 text-slate-500 text-xs gap-2">
            <span>No messages in this conversation yet.</span>
            {!conversation.isHistoryComplete && (
              <button
                type="button"
                onClick={onOpenExportModal}
                className="text-[#008069] font-semibold hover:underline cursor-pointer"
              >
                Import WhatsApp .txt export for older history
              </button>
            )}
          </div>
        ) : (
          messages.map((msg, idx) => {
            const prevMsg = messages[idx - 1];
            const isDifferentDay =
              !prevMsg ||
              new Date(msg.timestamp).toDateString() !==
                new Date(prevMsg.timestamp).toDateString();

            return (
              <React.Fragment key={msg.id || idx}>
                {isDifferentDay && (
                  <div className="flex justify-center my-3 select-none">
                    <span className="bg-white/90 text-slate-600 border border-slate-200/80 text-[11px] font-medium px-3 py-1 rounded-md">
                      {formatHeaderDate(msg.timestamp)}
                    </span>
                  </div>
                )}
                <MessageBubble
                  message={msg}
                  showSenderName={conversation.isGroup}
                />
              </React.Fragment>
            );
          })
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Real File Attachment Menu */}
      <input
        ref={imageInputRef}
        type="file"
        accept="image/*"
        onChange={(e) => handleFileUpload(e, 'image')}
        className="hidden"
      />
      <input
        ref={docInputRef}
        type="file"
        accept=".pdf,.doc,.docx,.txt,.csv,.xlsx,.zip"
        onChange={(e) => handleFileUpload(e, 'document')}
        className="hidden"
      />

      {showAttachMenu && (
        <div className="absolute bottom-16 left-4 z-20 bg-white border border-slate-200 rounded-xl shadow-lg p-1.5 w-52 flex flex-col gap-0.5 select-none">
          <button
            type="button"
            onClick={() => imageInputRef.current?.click()}
            className="flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer text-left"
          >
            <ImageIcon className="w-4 h-4 text-[#008069]" />
            <span>Upload Image</span>
          </button>
          <button
            type="button"
            onClick={() => docInputRef.current?.click()}
            className="flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer text-left"
          >
            <FileText className="w-4 h-4 text-slate-600" />
            <span>Upload Document</span>
          </button>
        </div>
      )}

      {/* Match Notice Banner */}
      {matchNotice && (
        <div className="bg-emerald-50 border-t border-emerald-200 px-4 py-1.5 text-xs text-emerald-900 flex items-center justify-between select-none">
          <span>{matchNotice}</span>
        </div>
      )}

      {/* Message Composer */}
      <footer className="bg-white border-t border-slate-200 px-3 py-2.5 select-none z-10 shrink-0">
        <div className="flex items-end gap-2">
          <button
            type="button"
            onClick={() => setShowAttachMenu(!showAttachMenu)}
            className={`p-2 rounded-lg transition-colors cursor-pointer shrink-0 ${
              showAttachMenu
                ? 'bg-emerald-50 text-[#008069]'
                : 'text-slate-500 hover:text-slate-800 hover:bg-slate-100'
            }`}
            title="Attach image or document"
          >
            <Paperclip className="w-5 h-5" />
          </button>

          <button
            type="button"
            onClick={handleMatchKeywordReply}
            disabled={isMatchingReply}
            className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            title="Fill reply box using matched keyword rule or fallback"
          >
            <Zap className="w-3.5 h-3.5 text-[#008069]" />
            <span className="hidden sm:inline">Match Keyword</span>
          </button>

          <div className="flex-1 bg-slate-100 rounded-xl px-3.5 py-2 border border-transparent focus-within:border-[#008069] focus-within:bg-white transition-colors flex items-center">
            <textarea
              rows={1}
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Type a message..."
              className="w-full text-xs text-slate-900 placeholder-slate-400 bg-transparent focus:outline-hidden resize-none max-h-28 font-sans"
            />
          </div>

          <button
            type="button"
            onClick={() => handleSendMessage()}
            disabled={!inputText.trim()}
            className="px-3.5 py-2 rounded-lg bg-[#00a884] hover:bg-[#008069] disabled:bg-slate-200 disabled:text-slate-400 text-white transition-colors cursor-pointer shrink-0 flex items-center gap-1.5 text-xs font-semibold"
            title="Send message"
          >
            <Send className="w-4 h-4" />
            <span className="hidden sm:inline">Send</span>
          </button>
        </div>
      </footer>
    </main>
  );
};

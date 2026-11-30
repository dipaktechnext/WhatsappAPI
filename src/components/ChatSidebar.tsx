import React, { useState } from 'react';
import { Search, Check, CheckCheck, QrCode, Upload } from 'lucide-react';
import { Conversation } from '../types/whatsapp';
import { ContactAvatar } from './ContactAvatar';

interface ChatSidebarProps {
  conversations: Conversation[];
  activeChatId: string | null;
  isConnected: boolean;
  globalAutoReplyEnabled: boolean;
  autoReplyToAllChats: boolean;
  onSelectChat: (chatId: string) => void;
  onOpenQR: () => void;
  onOpenExport: () => void;
}

export const ChatSidebar: React.FC<ChatSidebarProps> = ({
  conversations,
  activeChatId,
  isConnected,
  globalAutoReplyEnabled,
  autoReplyToAllChats,
  onSelectChat,
  onOpenQR,
  onOpenExport,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState<'all' | 'unread' | 'direct' | 'groups'>('all');

  const filteredConversations = conversations.filter((conv) => {
    const q = searchQuery.trim().toLowerCase();
    const qDigits = q.replace(/\D/g, '');
    const phoneDigits = (conv.phoneNumber || '').replace(/\D/g, '');

    const matchesSearch =
      !q ||
      conv.name.toLowerCase().includes(q) ||
      (conv.pushName && conv.pushName.toLowerCase().includes(q)) ||
      (conv.phoneNumber && conv.phoneNumber.toLowerCase().includes(q)) ||
      (qDigits.length >= 3 && phoneDigits.includes(qDigits)) ||
      (conv.lastMessage && conv.lastMessage.content.toLowerCase().includes(q));

    if (!matchesSearch) return false;

    if (activeFilter === 'unread') return conv.unreadCount > 0;
    if (activeFilter === 'direct') return !conv.isGroup;
    if (activeFilter === 'groups') return conv.isGroup;

    return true;
  });

  const formatLastMessageTime = (timestamp?: number) => {
    if (!timestamp) return '';
    const date = new Date(timestamp);
    const now = new Date();
    if (date.toDateString() === now.toDateString()) {
      return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    }
    const yesterday = new Date(now);
    yesterday.setDate(now.getDate() - 1);
    if (date.toDateString() === yesterday.toDateString()) {
      return 'Yesterday';
    }
    return date.toLocaleDateString([], { month: 'short', day: 'numeric' });
  };

  return (
    <aside className="w-full md:w-80 lg:w-96 bg-white border-r border-slate-200 flex flex-col h-full select-none shrink-0">
      {/* Search & Segmented Filter Controls */}
      <div className="p-3.5 border-b border-slate-200 space-y-2.5 bg-white">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search name, +phone number, or chat..."
            className="w-full pl-9 pr-3 py-2 bg-slate-100 focus:bg-white text-xs rounded-lg border border-transparent focus:border-[#008069] focus:outline-hidden text-slate-900 placeholder-slate-400 transition-colors"
          />
        </div>

        <div className="grid grid-cols-4 gap-1 p-1 bg-slate-100 rounded-lg text-xs">
          {(
            [
              { id: 'all', label: `All (${conversations.length})` },
              { id: 'unread', label: 'Unread' },
              { id: 'direct', label: 'Direct' },
              { id: 'groups', label: 'Groups' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveFilter(tab.id)}
              className={`px-2 py-1.5 rounded-md font-medium transition-colors whitespace-nowrap truncate cursor-pointer ${
                activeFilter === tab.id
                  ? 'bg-white text-slate-900 shadow-2xs font-semibold'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Conversations List */}
      <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
        {conversations.length === 0 ? (
          <div className="p-6 text-center text-slate-500 text-xs flex flex-col items-center justify-center h-80 space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-[#008069] flex items-center justify-center border border-emerald-100">
              <QrCode className="w-6 h-6" />
            </div>
            <div className="space-y-1">
              <p className="font-semibold text-slate-900 text-sm">
                {isConnected ? 'Synchronizing chats...' : 'No WhatsApp Account Linked'}
              </p>
              <p className="text-xs text-slate-500 max-w-xs leading-relaxed">
                {isConnected
                  ? 'Your device is linked. Incoming and recent WhatsApp conversations will appear here automatically.'
                  : 'Link your WhatsApp account via QR code or pairing code to view chats, profile photos, and phone numbers.'}
              </p>
            </div>
            {!isConnected && (
              <div className="flex flex-col gap-2 w-full max-w-xs pt-2">
                <button
                  type="button"
                  onClick={onOpenQR}
                  className="w-full py-2 px-4 bg-[#00a884] hover:bg-[#008069] text-white font-semibold rounded-lg text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <QrCode className="w-4 h-4" />
                  <span>Connect WhatsApp</span>
                </button>
                <button
                  type="button"
                  onClick={onOpenExport}
                  className="w-full py-2 px-4 bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium rounded-lg text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5 text-slate-600" />
                  <span>Import Chat Export (.txt)</span>
                </button>
              </div>
            )}
          </div>
        ) : filteredConversations.length === 0 ? (
          <div className="p-8 text-center text-slate-400 text-xs">
            No conversations match your search.
          </div>
        ) : (
          filteredConversations.map((conv) => {
            const isActive = conv.id === activeChatId;
            const showSeparatePhone =
              !conv.isGroup &&
              Boolean(conv.phoneNumber) &&
              conv.name.replace(/\s+/g, '') !== conv.phoneNumber?.replace(/\s+/g, '');

            const isAutoActiveForChat =
              globalAutoReplyEnabled &&
              (conv.aiAutoReplyEnabled || (autoReplyToAllChats && !conv.isGroup));

            return (
              <div
                key={conv.id}
                onClick={() => onSelectChat(conv.id)}
                className={`flex items-start gap-3 px-3.5 py-3 transition-colors cursor-pointer ${
                  isActive ? 'bg-emerald-50/80' : 'hover:bg-slate-50'
                }`}
              >
                {/* Real Profile Picture with Initials/Icon Fallback */}
                <ContactAvatar
                  jid={conv.id}
                  name={conv.name}
                  phoneNumber={conv.phoneNumber}
                  avatarUrl={conv.avatarUrl}
                  isGroup={conv.isGroup}
                  isConnected={isConnected}
                  size="lg"
                  onlineStatus={conv.onlineStatus}
                />

                {/* Chat Name, Actual Phone Number & Last Message */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-baseline justify-between gap-2">
                    <h3
                      className={`text-sm truncate ${
                        conv.unreadCount > 0 ? 'font-bold text-slate-950' : 'font-semibold text-slate-900'
                      }`}
                    >
                      {conv.name}
                    </h3>
                    <span
                      className={`text-[11px] font-mono tabular-nums shrink-0 ${
                        conv.unreadCount > 0 ? 'text-[#008069] font-semibold' : 'text-slate-400'
                      }`}
                    >
                      {formatLastMessageTime(conv.lastMessage?.timestamp)}
                    </span>
                  </div>

                  {/* Actual Phone Number + Clean Unboxed Metadata */}
                  <div className="flex items-center gap-1.5 text-[11px] text-slate-500 mt-0.5 truncate">
                    {showSeparatePhone ? (
                      <span className="font-mono tabular-nums text-slate-600 font-medium">
                        {conv.phoneNumber}
                      </span>
                    ) : conv.isGroup ? (
                      <span>Group chat</span>
                    ) : conv.phoneNumber ? (
                      <span className="text-slate-500">
                        {conv.pushName && conv.pushName !== conv.name ? `~${conv.pushName}` : 'Direct chat'}
                      </span>
                    ) : (
                      <span>Syncing number...</span>
                    )}

                    {isAutoActiveForChat && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-[#008069] font-medium">Auto-Reply On</span>
                      </>
                    )}
                  </div>

                  {/* Last Message Preview */}
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-500 mt-1">
                    <p className="truncate flex items-center gap-1 flex-1">
                      {conv.lastMessage?.isFromMe && (
                        <span className="shrink-0">
                          {conv.lastMessage.status === 'read' ? (
                            <CheckCheck className="w-3.5 h-3.5 text-sky-500 inline" />
                          ) : conv.lastMessage.status === 'delivered' ? (
                            <CheckCheck className="w-3.5 h-3.5 text-slate-400 inline" />
                          ) : (
                            <Check className="w-3.5 h-3.5 text-slate-400 inline" />
                          )}
                        </span>
                      )}
                      <span className="truncate">{conv.lastMessage?.content || 'No messages yet'}</span>
                    </p>

                    {conv.unreadCount > 0 && (
                      <span className="px-1.5 min-w-5 h-5 rounded-full bg-[#00a884] text-white font-mono tabular-nums font-bold text-[10px] flex items-center justify-center shrink-0">
                        {conv.unreadCount}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </aside>
  );
};

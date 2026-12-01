import React from 'react';
import { QrCode, RefreshCw, LogOut, Upload, SlidersHorizontal, Code2, MessageSquare } from 'lucide-react';
import { AccountSession, AIAutoReplyConfig } from '../types/whatsapp';
import { ContactAvatar } from './ContactAvatar';

interface HeaderProps {
  account: AccountSession | null;
  aiConfig: AIAutoReplyConfig;
  isSyncingManual: boolean;
  onOpenQR: () => void;
  onTriggerSync: () => void;
  onOpenExport: () => void;
  onOpenAISettings: () => void;
  onToggleAIAutoReply: () => void;
  onDisconnect: () => void;
  activeTab: 'chats' | 'api';
  onOpenChats: () => void;
  onOpenApi: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  account,
  aiConfig,
  isSyncingManual,
  onOpenQR,
  onTriggerSync,
  onOpenExport,
  onOpenAISettings,
  onToggleAIAutoReply,
  onDisconnect,
  activeTab,
  onOpenChats,
  onOpenApi,
}) => {
  const isConnected = Boolean(account?.isConnected);
  const activeRulesCount = Array.isArray(aiConfig.keywordRules)
    ? aiConfig.keywordRules.filter((r) => r.enabled).length
    : 0;

  return (
    <header className="bg-slate-900 border-b border-slate-800 text-white px-5 py-2.5 flex items-center justify-between gap-8 select-none shrink-0">
      {/* Zone 1: Brand Wordmark */}
      <span className="text-sm font-bold tracking-tight text-white whitespace-nowrap shrink-0">
        WhatsApp Sync Hub
      </span>

      {/* Zone 2: Concise Single-Line Workspace Links */}
      <nav className="hidden md:flex items-center gap-6 text-xs font-medium text-slate-300">
        <button
          type="button"
          onClick={onOpenChats}
          className={`flex items-center gap-1.5 whitespace-nowrap transition-colors hover:text-white ${
            activeTab === 'chats' ? 'text-white' : ''
          }`}
        >
          <MessageSquare className="w-3.5 h-3.5" />
          <span>Chats</span>
        </button>
        <button
          type="button"
          onClick={onOpenApi}
          className={`flex items-center gap-1.5 whitespace-nowrap transition-colors hover:text-white ${
            activeTab === 'api' ? 'text-emerald-300' : ''
          }`}
        >
          <Code2 className="w-3.5 h-3.5 text-emerald-400" />
          <span>API Access</span>
        </button>
        <button
          type="button"
          onClick={onOpenAISettings}
          className="hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1.5"
        >
          <SlidersHorizontal className="w-3.5 h-3.5 text-emerald-400" />
          <span>
            Keyword &amp; Fallback ({activeRulesCount})
          </span>
        </button>

        <button
          type="button"
          onClick={onToggleAIAutoReply}
          className={`hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            aiConfig.enabled ? 'text-emerald-400 font-semibold' : 'text-slate-400 hover:text-white'
          }`}
        >
          Auto-Reply: {aiConfig.enabled ? 'On' : 'Off'}
        </button>

        <button
          type="button"
          onClick={onOpenExport}
          className="hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1.5"
        >
          <Upload className="w-3.5 h-3.5 text-slate-400" />
          <span>Import Chat</span>
        </button>

        {isConnected && (
          <button
            type="button"
            onClick={onTriggerSync}
            disabled={isSyncingManual}
            className="hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1.5 disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-slate-400 ${isSyncingManual ? 'animate-spin' : ''}`} />
            <span>Sync Profiles</span>
          </button>
        )}
      </nav>

      {/* Zone 3: Connected Account Info + Primary Action */}
      <div className="flex items-center gap-3 shrink-0">
        <div className="flex md:hidden items-center gap-1">
          <button
            type="button"
            onClick={onOpenChats}
            className={`p-2 rounded-lg transition-colors ${activeTab === 'chats' ? 'bg-slate-700 text-white' : 'text-slate-300 hover:bg-slate-800'}`}
            aria-label="Chats"
            title="Chats"
          >
            <MessageSquare className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onOpenApi}
            className={`p-2 rounded-lg transition-colors ${activeTab === 'api' ? 'bg-slate-700 text-emerald-300' : 'text-slate-300 hover:bg-slate-800'}`}
            aria-label="API Access"
            title="API Access"
          >
            <Code2 className="w-4 h-4" />
          </button>
        </div>
        <button
          type="button"
          onClick={onOpenAISettings}
          className="md:hidden px-3 py-1.5 text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-emerald-300 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          Keywords ({activeRulesCount})
        </button>

        {isConnected ? (
          <div className="flex items-center gap-3">
            <div className="hidden sm:flex items-center gap-2.5 pr-1">
              <ContactAvatar
                jid="me"
                name={account?.displayName}
                phoneNumber={account?.phoneNumber}
                avatarUrl={account?.profilePic}
                isConnected={isConnected}
                size="sm"
              />
              <div className="text-right leading-tight">
                <p className="text-xs font-semibold text-white truncate max-w-[140px]">
                  {account?.displayName || 'Connected'}
                </p>
                {account?.phoneNumber && (
                  <p className="text-[11px] font-mono tabular-nums text-emerald-400 whitespace-nowrap">
                    {account.phoneNumber}
                  </p>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={onOpenQR}
              className="px-3 py-1.5 text-xs font-semibold bg-emerald-700 hover:bg-emerald-600 text-white rounded-lg flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              title="Switch to another tenant session"
            >
              <QrCode className="w-3.5 h-3.5" />
              <span>Switch Session</span>
            </button>

            <button
              type="button"
              onClick={onDisconnect}
              className="px-3.5 py-1.5 text-xs font-semibold bg-slate-800 hover:bg-red-950/80 text-slate-200 hover:text-red-200 border border-slate-700 hover:border-red-800 rounded-lg flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              title="Disconnect WhatsApp session"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Disconnect</span>
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={onOpenQR}
            className="px-4 py-2 text-xs font-semibold bg-[#00a884] hover:bg-[#008069] text-white rounded-lg flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <QrCode className="w-4 h-4" />
            <span>Connect WhatsApp</span>
          </button>
        )}
      </div>
    </header>
  );
};

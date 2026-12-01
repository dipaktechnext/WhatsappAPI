import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Header } from './components/Header';
import { ChatSidebar } from './components/ChatSidebar';
import { ChatWindow } from './components/ChatWindow';
import { QRConnectionModal } from './components/QRConnectionModal';
import { ChatExportModal } from './components/ChatExportModal';
import { AISettingsModal } from './components/AISettingsModal';
import { ApiAccessPage } from './components/ApiAccessPage';
import { AccountSession, AIAutoReplyConfig, Conversation } from './types/whatsapp';
import { INITIAL_AI_CONFIG } from './utils/defaultData';
import { getTenantApiSession, safeFetchJson } from './utils/api';

export default function App() {
  const [account, setAccount] = useState<AccountSession | null>(null);
  const [aiConfig, setAiConfig] = useState<AIAutoReplyConfig>(INITIAL_AI_CONFIG);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeChatId, setActiveChatId] = useState<string | null>(null);
  const [isSyncingManual, setIsSyncingManual] = useState<boolean>(false);
  const [activeTab, setActiveTab] = useState<'chats' | 'api'>('chats');
  const [hasTenantSession, setHasTenantSession] = useState(() => Boolean(getTenantApiSession()));
  const isConnected = Boolean(hasTenantSession && account?.isConnected);

  // Modal states
  const [isQRModalOpen, setIsQRModalOpen] = useState(false);
  const [isExportModalOpen, setIsExportModalOpen] = useState(false);
  const [isAISettingsModalOpen, setIsAISettingsModalOpen] = useState(false);
  const loadedTenantSessionRef = useRef<string | null>(null);
  const initialLoadPromiseRef = useRef<Promise<void> | null>(null);

  const refreshAppData = useCallback(async () => {
    const sessionAtStart = getTenantApiSession();
    if (!sessionAtStart) {
      loadedTenantSessionRef.current = null;
      setHasTenantSession(false);
      setAccount(null);
      setAiConfig(INITIAL_AI_CONFIG);
      setConversations([]);
      setActiveChatId(null);
      return;
    }
    const sessionKey = JSON.stringify([sessionAtStart.tenantId, sessionAtStart.apiToken]);
    if (loadedTenantSessionRef.current !== sessionKey) {
      loadedTenantSessionRef.current = sessionKey;
      setAccount(null);
      setAiConfig(INITIAL_AI_CONFIG);
      setConversations([]);
      setActiveChatId(null);
    }

    const [statusResult, convResult] = await Promise.all([
      safeFetchJson('/api/status', undefined, sessionAtStart),
      safeFetchJson('/api/conversations', undefined, sessionAtStart),
    ]);
    const sessionAtEnd = getTenantApiSession();
    if (
      sessionAtStart?.tenantId !== sessionAtEnd?.tenantId ||
      sessionAtStart?.apiToken !== sessionAtEnd?.apiToken
    ) {
      return;
    }
    setHasTenantSession(Boolean(sessionAtEnd));

    const statusData = statusResult.data;
    const convData = convResult.data;

    if (statusData) {
      if (statusData.account) setAccount(statusData.account);
      if (statusData.aiConfig) setAiConfig(statusData.aiConfig);
    }

    if (convData?.conversations) {
      const list: Conversation[] = convData.conversations;
      setConversations(list);
      setActiveChatId((prevId) => {
        if (prevId && list.some((c) => c.id === prevId || c.lidJid === prevId || c.pnJid === prevId)) {
          const matched = list.find((c) => c.id === prevId || c.lidJid === prevId || c.pnJid === prevId);
          return matched ? matched.id : prevId;
        }
        return list.length > 0 ? list[0].id : null;
      });
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    if (!initialLoadPromiseRef.current) {
      initialLoadPromiseRef.current = (async () => {
        const navigation = window.performance.getEntriesByType('navigation')[0] as
          | PerformanceNavigationTiming
          | undefined;
        const tenantSession = getTenantApiSession();
        if (tenantSession && navigation?.type === 'reload') {
          const cleanup = await safeFetchJson<{ error?: string }>('/api/auth/cleanup-pending', {
            method: 'POST',
          }, tenantSession);
          if (!cleanup.ok && cleanup.status !== 401) {
            console.error(
              'Could not clear the pending WhatsApp session after page reload:',
              cleanup.data?.error || `HTTP ${cleanup.status}`
            );
          }
        }
      })();
    }

    initialLoadPromiseRef.current.then(() => {
      if (!cancelled) return refreshAppData();
    });
    return () => {
      cancelled = true;
    };
  }, [refreshAppData]);

  useEffect(() => {
    setIsQRModalOpen(!isConnected);
  }, [isConnected]);

  // Poll only while chats are visible and connected, without overlapping requests.
  useEffect(() => {
    if (!isConnected || activeTab !== 'chats') return;

    let timer: number | null = null;
    let stopped = false;
    let isRequestInFlight = false;

    const poll = async () => {
      if (stopped) return;
      if (document.visibilityState === 'visible' && !isRequestInFlight) {
        isRequestInFlight = true;
        try {
          await refreshAppData();
        } finally {
          isRequestInFlight = false;
        }
      }
      if (!stopped) {
        timer = window.setTimeout(poll, 5000);
      }
    };

    timer = window.setTimeout(poll, 5000);
    return () => {
      stopped = true;
      if (timer !== null) window.clearTimeout(timer);
    };
  }, [refreshAppData, isConnected, activeTab]);

  const handleToggleGlobalAI = async () => {
    const updated = !aiConfig.enabled;
    const { data } = await safeFetchJson('/api/ai/settings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ enabled: updated }),
    });
    if (data?.aiConfig) setAiConfig(data.aiConfig);
  };

  const handleToggleChatAI = async (chatId: string) => {
    const { data } = await safeFetchJson(`/api/conversations/${encodeURIComponent(chatId)}/toggle-ai`, {
      method: 'POST',
    });
    if (data?.success) {
      setConversations((prev) =>
        prev.map((c) =>
          c.id === chatId ? { ...c, aiAutoReplyEnabled: data.aiAutoReplyEnabled } : c
        )
      );
    }
  };

  const handleDisconnect = async () => {
    await safeFetchJson('/api/auth/disconnect', { method: 'POST' });
    setActiveChatId(null);
    await refreshAppData();
    setIsQRModalOpen(true);
  };

  const handleTriggerSync = async () => {
    setIsSyncingManual(true);
    try {
      const { data } = await safeFetchJson('/api/sync/start', { method: 'POST' });
      if (data?.success) {
        if (data.account) setAccount(data.account);
        await refreshAppData();
      }
    } finally {
      setIsSyncingManual(false);
    }
  };

  const handleUpdateAIConfig = async (newConfig: Partial<AIAutoReplyConfig>) => {
    const { data } = await safeFetchJson('/api/ai/settings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(newConfig),
    });
    if (data?.aiConfig) {
      setAiConfig(data.aiConfig);
    }
  };

  const activeConversation =
    conversations.find(
      (c) => c.id === activeChatId || c.pnJid === activeChatId || c.lidJid === activeChatId
    ) || null;

  return (
    <div className="flex flex-col h-screen w-screen overflow-hidden bg-slate-50 font-sans">
      {isConnected ? (
        <>
          <Header
            account={account}
            aiConfig={aiConfig}
            isSyncingManual={isSyncingManual}
            onOpenQR={() => setIsQRModalOpen(true)}
            onTriggerSync={handleTriggerSync}
            onOpenExport={() => setIsExportModalOpen(true)}
            onOpenAISettings={() => setIsAISettingsModalOpen(true)}
            onToggleAIAutoReply={handleToggleGlobalAI}
            onDisconnect={handleDisconnect}
            activeTab={activeTab}
            onOpenChats={() => setActiveTab('chats')}
            onOpenApi={() => setActiveTab('api')}
          />

          {activeTab === 'api' ? (
            <ApiAccessPage conversations={conversations} />
          ) : (
            <div className="flex-1 flex overflow-hidden">
              <ChatSidebar
                conversations={conversations}
                activeChatId={activeConversation?.id || activeChatId}
                isConnected={isConnected}
                globalAutoReplyEnabled={aiConfig.enabled}
                autoReplyToAllChats={aiConfig.autoReplyToAllChats}
                onSelectChat={(id) => setActiveChatId(id)}
                onOpenQR={() => setIsQRModalOpen(true)}
                onOpenExport={() => setIsExportModalOpen(true)}
              />

              <ChatWindow
                conversation={activeConversation}
                isConnected={isConnected}
                globalAutoReplyEnabled={aiConfig.enabled}
                autoReplyToAllChats={aiConfig.autoReplyToAllChats}
                onOpenQR={() => setIsQRModalOpen(true)}
                onOpenExportModal={() => setIsExportModalOpen(true)}
                onOpenKeywordSettings={() => setIsAISettingsModalOpen(true)}
                onToggleChatAI={handleToggleChatAI}
              />
            </div>
          )}

          <ChatExportModal
            isOpen={isExportModalOpen}
            onClose={() => setIsExportModalOpen(false)}
            conversations={conversations}
            onImportComplete={refreshAppData}
          />

          <AISettingsModal
            isOpen={isAISettingsModalOpen}
            onClose={() => setIsAISettingsModalOpen(false)}
            config={aiConfig}
            onUpdateConfig={handleUpdateAIConfig}
          />
        </>
      ) : (
        <div className="flex-1 flex items-center justify-center p-6 text-center">
          <div className="max-w-md">
            <h1 className="text-xl font-bold text-slate-900">Connect a WhatsApp session to continue</h1>
            <p className="mt-2 text-sm text-slate-600">
              Enter a tenant ID and its API token to connect. Chats, API access, and other pages remain unavailable until the session is connected.
            </p>
          </div>
        </div>
      )}

      <QRConnectionModal
        isOpen={!isConnected || isQRModalOpen}
        onClose={() => {
          if (isConnected) setIsQRModalOpen(false);
        }}
        onSessionChange={refreshAppData}
        onPairSuccess={refreshAppData}
      />
    </div>
  );
}

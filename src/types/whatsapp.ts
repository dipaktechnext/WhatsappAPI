export type MessageType =
  | 'text'
  | 'image'
  | 'audio'
  | 'document'
  | 'location'
  | 'contact'
  | 'system'
  | 'option_select';

export type MessageSource = 'live_sync' | 'imported_export' | 'manual_outgoing' | 'keyword_auto_reply' | 'fallback_auto_reply' | 'ai_auto_reply';

export type DeliveryStatus = 'sending' | 'sent' | 'delivered' | 'read';

export type KeywordMatchMode = 'keyword' | 'exact' | 'contains';

export interface KeywordRule {
  id: string;
  keywords: string[];
  reply: string;
  matchMode: KeywordMatchMode;
  enabled: boolean;
}

export interface MessageAttachment {
  type: 'image' | 'audio' | 'document';
  url?: string;
  dataBase64?: string;
  fileName?: string;
  fileSize?: string;
  mimeType?: string;
  duration?: string;
}

export interface QuotedMessage {
  id: string;
  senderName: string;
  text: string;
}

export interface Message {
  id: string;
  chatId: string;
  senderId: string;
  senderName: string;
  senderPhone?: string;
  isFromMe: boolean;
  content: string;
  timestamp: number;
  messageType: MessageType;
  source: MessageSource;
  status: DeliveryStatus;
  attachment?: MessageAttachment;
  quotedMessage?: QuotedMessage;
  isAutoReply?: boolean;
  matchedKeyword?: string | null;
  isFallbackReply?: boolean;
  dedupHash?: string;
}

export interface Participant {
  id: string;
  name: string;
  phoneNumber?: string;
  avatarUrl?: string;
  isAdmin?: boolean;
}

export interface Conversation {
  id: string;
  pnJid?: string;
  lidJid?: string;
  name: string;
  pushName?: string;
  phoneNumber?: string;
  isGroup: boolean;
  avatarUrl: string;
  lastMessage?: {
    content: string;
    timestamp: number;
    senderName: string;
    isFromMe: boolean;
    status: DeliveryStatus;
  };
  unreadCount: number;
  participants?: Participant[];
  createdAt: number;
  syncSource: 'live_multidevice' | 'imported_archive' | 'hybrid';
  lastSyncedAt?: number;
  isHistoryComplete: boolean;
  oldestMessageTimestamp?: number;
  aiAutoReplyEnabled: boolean;
  description?: string;
  onlineStatus?: 'online' | 'typing...' | 'last seen recently' | 'offline';
}

export interface Contact {
  id: string;
  pnJid?: string;
  lidJid?: string;
  name: string;
  pushName?: string;
  phoneNumber?: string;
  avatarUrl: string;
  statusText?: string;
  isWhatsAppUser: boolean;
}

export interface AccountSession {
  id: string;
  lidJid?: string;
  phoneNumber: string;
  displayName: string;
  profilePic: string;
  deviceInfo: string;
  isConnected: boolean;
  connectionState: 'disconnected' | 'connecting' | 'connected' | 'syncing' | 'reconnecting';
  lastSyncTimestamp: number | null;
  totalMessagesCount: number;
  deduplicatedCount: number;
  syncErrors: string[];
}

export interface SyncProgressState {
  isSyncing: boolean;
  progressPercent: number;
  currentPhase: string;
  processedItems: number;
  totalItems: number;
  error?: string | null;
  lastSuccessTimestamp?: number | null;
}

export interface OptionMenuOption {
  id: string;
  label: string;
  value: string;
  childLabels?: string[];
}

export interface OptionMenuConfig {
  enabled: boolean;
  title: string;
  options: OptionMenuOption[];
}

export interface AIAutoReplyConfig {
  enabled: boolean;
  keywordRules: KeywordRule[];
  fallbackEnabled: boolean;
  fallbackMessage: string;
  fallbackCooldownMinutes: number;
  typingDelaySeconds: number;
  autoReplyToGroups: boolean;
  autoReplyToAllChats: boolean;
  lastReplyGeneratedAt?: number;
  optionMenuConfig?: OptionMenuConfig;
}

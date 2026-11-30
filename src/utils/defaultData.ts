import { AccountSession, Contact, Conversation, Message, AIAutoReplyConfig, KeywordRule } from '../types/whatsapp';

export const INITIAL_ACCOUNT: AccountSession = {
  id: '',
  phoneNumber: '',
  displayName: '',
  profilePic: '',
  deviceInfo: '',
  isConnected: false,
  connectionState: 'disconnected',
  lastSyncTimestamp: null,
  totalMessagesCount: 0,
  deduplicatedCount: 0,
  syncErrors: [],
};

export const INITIAL_CONTACTS: Contact[] = [];

export const STARTER_KEYWORD_RULES: KeywordRule[] = [
  {
    id: 'rule_greeting',
    keywords: ['hi', 'hello', 'hey', 'hii', 'namaste'],
    reply: 'Hello {name}! Thank you for reaching out. How can we assist you today?',
    matchMode: 'keyword',
    enabled: true,
  },
  {
    id: 'rule_price',
    keywords: ['price', 'rate', 'cost', 'charges', 'plan'],
    reply: 'Please share which product or service you are looking for, and we will send you the exact pricing right away.',
    matchMode: 'keyword',
    enabled: true,
  },
  {
    id: 'rule_timing',
    keywords: ['time', 'timing', 'hours', 'open'],
    reply: 'Our working hours are 10:00 AM to 8:00 PM (Monday to Saturday).',
    matchMode: 'keyword',
    enabled: true,
  },
];

export const INITIAL_AI_CONFIG: AIAutoReplyConfig = {
  enabled: false,
  keywordRules: [],
  fallbackEnabled: false,
  fallbackMessage: 'Thank you for your message! Our team is currently away and will reply to you shortly.',
  fallbackCooldownMinutes: 0,
  typingDelaySeconds: 1,
  autoReplyToGroups: false,
  autoReplyToAllChats: true,
  optionMenuConfig: {
    enabled: true,
    title: 'Which service do you need?',
    options: [
      { id: 'sales', label: 'Sales', value: 'sales', childLabels: ['Sales 1', 'Sales 2', 'Cancel'] },
      { id: 'support', label: 'Support', value: 'support', childLabels: ['Support 1', 'Support 2', 'Cancel'] },
      { id: 'cancel', label: 'Cancel', value: 'cancel' },
    ],
  },
};

export const INITIAL_CONVERSATIONS: Conversation[] = [];

export function generateInitialMessages(): Record<string, Message[]> {
  return {};
}

export const SAMPLE_CHAT_EXPORT_IOS = `[10/18/26, 09:14:10 AM] Sarah Jenkins: Good morning! Looking forward to today's review.
[10/18/26, 09:16:22 AM] You: Morning Sarah. I have the benchmarks ready.
[10/18/26, 09:18:45 AM] Sarah Jenkins: Awesome. Can you send over the numbers before 11 AM?
[10/18/26, 09:20:00 AM] You: Yes, sending the export summary now.
[10/18/26, 09:25:30 AM] Sarah Jenkins: Perfect! That fulfills our verification requirements.`;

export const SAMPLE_CHAT_EXPORT_ANDROID = `18/10/2026, 14:05 - Messages and calls are end-to-end encrypted. No one outside of this chat, not even WhatsApp, can read or listen to them.
18/10/2026, 14:06 - Client: Hi, confirming our scheduled check-in regarding the API SLA.
18/10/2026, 14:12 - You: Confirmed. The system is active with zero duplicate records.
18/10/2026, 14:15 - Client: Excellent, looking forward to it.`;

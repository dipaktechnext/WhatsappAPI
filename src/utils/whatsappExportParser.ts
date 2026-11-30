import { Message, MessageType } from '../types/whatsapp';

/**
 * Parses raw text from a WhatsApp Chat Export (.txt file)
 * Supports both iOS and Android export formats, handles multi-line messages,
 * system messages, media attachments omitted notifications, and generates deduplication hashes.
 */

// Generate a simple deterministic hash for deduplication
export function generateDedupHash(chatId: string, senderName: string, timestamp: number, content: string): string {
  const normalized = `${chatId}|${senderName.trim().toLowerCase()}|${timestamp}|${content.trim().substring(0, 100)}`;
  let hash = 0;
  for (let i = 0; i < normalized.length; i++) {
    const char = normalized.charCodeAt(i);
    hash = (hash << 5) - hash + char;
    hash |= 0; // Convert to 32bit integer
  }
  return `hash_${Math.abs(hash).toString(36)}`;
}

interface ParsedExportResult {
  chatName: string;
  isGroup: boolean;
  participants: Set<string>;
  messages: Message[];
  totalParsed: number;
  dateRange: { start: number; end: number } | null;
}

function normalizeMessageType(rawType?: string): MessageType {
  const value = String(rawType || '').trim().toLowerCase();

  if (value === 'option_select' || value === 'option-select' || value === 'option') {
    return 'option_select';
  }

  switch (value) {
    case 'image':
      return 'image';
    case 'audio':
      return 'audio';
    case 'document':
      return 'document';
    case 'location':
      return 'location';
    case 'contact':
      return 'contact';
    case 'system':
      return 'system';
    default:
      return 'text';
  }
}

export function parseWhatsAppExport(
  rawText: string,
  chatId: string,
  mySenderName = 'You'
): ParsedExportResult {
  const lines = rawText.split(/\r?\n/);
  const messages: Message[] = [];
  const participants = new Set<string>();
  let currentMessage: Partial<Message> | null = null;

  // Regex patterns
  // iOS format: [10/24/26, 09:15:22 AM] John Doe: Message
  // or [24/10/2026, 09:15:22] John Doe: Message
  const iosRegex = /^\[(\d{1,2}[\/.-]\d{1,2}[\/.-]\d{2,4}),\s*(\d{1,2}:\d{2}(?::\d{2})?(?:\s*[APap][Mm])?)\]\s*([^:]+?):\s*(.*)$/;
  const iosSystemRegex = /^\[(\d{1,2}[\/.-]\d{1,2}[\/.-]\d{2,4}),\s*(\d{1,2}:\d{2}(?::\d{2})?(?:\s*[APap][Mm])?)\]\s*(.*)$/;

  // Android format: 10/24/26, 09:15 - John Doe: Message
  // or 24/10/2026, 09:15 - John Doe: Message
  const androidRegex = /^(\d{1,2}[\/.-]\d{1,2}[\/.-]\d{2,4}),\s*(\d{1,2}:\d{2}(?::\d{2})?(?:\s*[APap][Mm])?)\s*-\s*([^:]+?):\s*(.*)$/;
  const androidSystemRegex = /^(\d{1,2}[\/.-]\d{1,2}[\/.-]\d{2,4}),\s*(\d{1,2}:\d{2}(?::\d{2})?(?:\s*[APap][Mm])?)\s*-\s*(.*)$/;

  function parseDateTime(dateStr: string, timeStr: string): number {
    try {
      const parts = dateStr.split(/[\/.-]/);
      let day: number, month: number, year: number;
      
      // Heuristic: if first part > 12, it's definitely DD/MM/YYYY
      const p0 = parseInt(parts[0], 10);
      const p1 = parseInt(parts[1], 10);
      let p2 = parseInt(parts[2], 10);
      if (p2 < 100) p2 += 2000;

      if (p0 > 12) {
        day = p0;
        month = p1 - 1;
        year = p2;
      } else {
        // Default to MM/DD/YYYY or DD/MM depending on validity
        month = p0 - 1;
        day = p1;
        year = p2;
      }

      // Time parsing
      let hours = 0;
      let minutes = 0;
      let seconds = 0;
      const isPm = /pm/i.test(timeStr);
      const isAm = /am/i.test(timeStr);
      const cleanTime = timeStr.replace(/[APap][Mm]/g, '').trim();
      const timeParts = cleanTime.split(':');

      hours = parseInt(timeParts[0], 10);
      minutes = parseInt(timeParts[1] || '0', 10);
      seconds = parseInt(timeParts[2] || '0', 10);

      if (isPm && hours < 12) hours += 12;
      if (isAm && hours === 12) hours = 0;

      const dateObj = new Date(year, month, day, hours, minutes, seconds);
      const time = dateObj.getTime();
      return isNaN(time) ? Date.now() : time;
    } catch {
      return Date.now();
    }
  }

  function commitMessage() {
    if (currentMessage && currentMessage.content !== undefined) {
      const dedupHash = generateDedupHash(
        chatId,
        currentMessage.senderName || 'system',
        currentMessage.timestamp || Date.now(),
        currentMessage.content
      );

      messages.push({
        id: `exp_${dedupHash}_${messages.length}`,
        chatId,
        senderId: currentMessage.isFromMe ? 'me' : `sender_${encodeURIComponent(currentMessage.senderName || 'unknown')}`,
        senderName: currentMessage.senderName || 'Unknown',
        isFromMe: !!currentMessage.isFromMe,
        content: currentMessage.content.trim(),
        timestamp: currentMessage.timestamp || Date.now(),
        messageType: normalizeMessageType(currentMessage.messageType),
        source: 'imported_export',
        status: 'read',
        attachment: currentMessage.attachment,
        dedupHash,
      });
      currentMessage = null;
    }
  }

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (!line.trim()) continue;

    // Check iOS message
    let match = line.match(iosRegex);
    let isIos = true;
    if (!match) {
      match = line.match(androidRegex);
      isIos = false;
    }

    if (match) {
      commitMessage();
      const [, datePart, timePart, senderPart, contentPart] = match;
      const timestamp = parseDateTime(datePart, timePart);
      const sender = senderPart.trim();
      const isMe = sender.toLowerCase() === mySenderName.toLowerCase() || sender.toLowerCase() === 'you';

      if (!isMe) {
        participants.add(sender);
      }

      // Check media attachment
      let messageType: MessageType = normalizeMessageType('text');
      let attachment;
      if (contentPart.includes('<Media omitted>') || contentPart.includes('<attached:')) {
        messageType = 'image';
        attachment = {
          type: 'image' as const,
          fileName: 'Shared_Attachment.jpg',
          fileSize: '1.2 MB',
        };
      } else if (contentPart.includes('audio omitted') || contentPart.includes('.opus') || contentPart.includes('.m4a')) {
        messageType = 'audio';
        attachment = {
          type: 'audio' as const,
          duration: '0:35',
          fileName: 'Voice_Note.opus',
        };
      } else if (contentPart.includes('.pdf') || contentPart.includes('document omitted')) {
        messageType = 'document';
        attachment = {
          type: 'document' as const,
          fileName: 'Document_Export.pdf',
          fileSize: '450 KB',
        };
      } else if (/option(?:\s*select|\s*selected|\s*choice)/i.test(contentPart)) {
        messageType = 'option_select';
      }

      currentMessage = {
        senderName: isMe ? 'You' : sender,
        isFromMe: isMe,
        timestamp,
        content: contentPart,
        messageType,
        attachment,
      };
      continue;
    }

    // Check system notice line (iOS or Android)
    const sysMatch = line.match(isIos ? iosSystemRegex : androidSystemRegex);
    if (sysMatch && !line.includes(': ')) {
      commitMessage();
      const [, datePart, timePart, sysContent] = sysMatch;
      const timestamp = parseDateTime(datePart, timePart);
      currentMessage = {
        senderName: 'System',
        isFromMe: false,
        timestamp,
        content: sysContent,
        messageType: 'system',
      };
      continue;
    }

    // Otherwise, it's a multi-line continuation of the existing message
    if (currentMessage) {
      currentMessage.content = (currentMessage.content || '') + '\n' + line;
    }
  }

  commitMessage();

  // Sort chronologically
  messages.sort((a, b) => a.timestamp - b.timestamp);

  const start = messages.length > 0 ? messages[0].timestamp : null;
  const end = messages.length > 0 ? messages[messages.length - 1].timestamp : null;

  return {
    chatName: participants.size === 1 ? Array.from(participants)[0] : `Exported Chat (${participants.size} participants)`,
    isGroup: participants.size > 1,
    participants,
    messages,
    totalParsed: messages.length,
    dateRange: start && end ? { start, end } : null,
  };
}

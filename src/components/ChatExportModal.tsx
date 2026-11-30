import React, { useState } from 'react';
import { X, Upload, FileText, CheckCircle2, ArrowRight, Database } from 'lucide-react';
import { parseWhatsAppExport } from '../utils/whatsappExportParser';
import { SAMPLE_CHAT_EXPORT_IOS, SAMPLE_CHAT_EXPORT_ANDROID } from '../utils/defaultData';
import { Conversation } from '../types/whatsapp';
import { safeFetchJson } from '../utils/api';

interface ChatExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  conversations: Conversation[];
  onImportComplete: () => Promise<void>;
}

export const ChatExportModal: React.FC<ChatExportModalProps> = ({
  isOpen,
  onClose,
  conversations,
  onImportComplete,
}) => {
  const [rawText, setRawText] = useState<string>('');
  const [targetChatId, setTargetChatId] = useState<string>('__new__');
  const [isImporting, setIsImporting] = useState<boolean>(false);
  const [importResult, setImportResult] = useState<{
    addedCount: number;
    dedupCount: number;
    chatName: string;
  } | null>(null);

  if (!isOpen) return null;

  const effectiveChatId =
    targetChatId === '__new__' ? `chat_import_${Date.now()}` : targetChatId;

  const parsedPreview = rawText.trim()
    ? parseWhatsAppExport(rawText, effectiveChatId, 'You')
    : null;

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result as string;
      if (content) {
        setRawText(content);
        setImportResult(null);
      }
    };
    reader.readAsText(file);
  };

  const handleLoadPreset = (type: 'ios' | 'android') => {
    const preset = type === 'ios' ? SAMPLE_CHAT_EXPORT_IOS : SAMPLE_CHAT_EXPORT_ANDROID;
    setRawText(preset);
    setTargetChatId('__new__');
    setImportResult(null);
  };

  const handleExecuteImport = async () => {
    if (!parsedPreview || parsedPreview.messages.length === 0) return;

    const finalChatId =
      targetChatId === '__new__'
        ? `chat_${parsedPreview.chatName.toLowerCase().replace(/[^a-z0-9]/g, '_')}`
        : targetChatId;

    setIsImporting(true);
    try {
      const { data } = await safeFetchJson('/api/messages/import-export', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chatId: finalChatId,
          messages: parsedPreview.messages,
          chatName: parsedPreview.chatName,
          isGroup: parsedPreview.isGroup,
        }),
      });

      if (data?.success) {
        setImportResult({
          addedCount: data.addedCount,
          dedupCount: data.dedupCount,
          chatName: data.conversation?.name || 'Conversation',
        });
        await onImportComplete();
      }
    } finally {
      setIsImporting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
      <div className="relative w-full max-w-2xl bg-white rounded-2xl shadow-xl border border-slate-200 overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 bg-slate-900 text-white">
          <div className="flex items-center gap-2.5">
            <Upload className="w-5 h-5 text-emerald-400" />
            <div>
              <h2 className="text-base font-bold leading-tight">Import WhatsApp Chat Export</h2>
              <p className="text-xs text-slate-400">
                Ingest full historical .txt chat exports with automatic deduplication
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-white p-1.5 rounded-lg hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 overflow-y-auto space-y-5 text-sm">
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 text-xs text-slate-700">
            <p className="font-semibold text-slate-900">How to export from WhatsApp:</p>
            <p className="mt-0.5 leading-relaxed">
              Open any chat on your phone &gt; Tap Contact/Group name &gt; <strong>Export Chat</strong> &gt; Select{' '}
              <em>Without Media</em> to generate the standard <code>.txt</code> transcript.
            </p>
          </div>

          <div>
            <label className="text-xs font-semibold text-slate-700 block mb-2">
              Sample Exports (1-Click Test)
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => handleLoadPreset('ios')}
                className="p-3 text-left border border-slate-200 hover:border-[#008069] bg-slate-50 hover:bg-emerald-50/40 rounded-xl transition-colors cursor-pointer flex items-center justify-between"
              >
                <div>
                  <p className="text-xs font-semibold text-slate-900">iOS Export Sample</p>
                  <p className="text-[11px] text-slate-500">[MM/DD/YY, HH:MM:SS] Name: ...</p>
                </div>
                <ArrowRight className="w-4 h-4 text-[#008069]" />
              </button>

              <button
                type="button"
                onClick={() => handleLoadPreset('android')}
                className="p-3 text-left border border-slate-200 hover:border-[#008069] bg-slate-50 hover:bg-emerald-50/40 rounded-xl transition-colors cursor-pointer flex items-center justify-between"
              >
                <div>
                  <p className="text-xs font-semibold text-slate-900">Android Export Sample</p>
                  <p className="text-[11px] text-slate-500">DD/MM/YYYY, HH:MM - Name: ...</p>
                </div>
                <ArrowRight className="w-4 h-4 text-[#008069]" />
              </button>
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-slate-700">
                Upload .txt File or Paste Transcript
              </label>
              <label className="text-xs font-semibold text-[#008069] hover:underline cursor-pointer flex items-center gap-1">
                <FileText className="w-3.5 h-3.5" />
                <span>Browse .txt file</span>
                <input
                  type="file"
                  accept=".txt"
                  onChange={handleFileUpload}
                  className="hidden"
                />
              </label>
            </div>

            <textarea
              rows={5}
              value={rawText}
              onChange={(e) => {
                setRawText(e.target.value);
                setImportResult(null);
              }}
              placeholder="Paste WhatsApp chat export transcript here..."
              className="w-full font-mono text-xs p-3 rounded-xl border border-slate-300 focus:outline-hidden focus:border-[#008069] resize-none text-slate-900"
            />
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 bg-slate-50 rounded-xl border border-slate-200 text-xs">
            <label className="font-semibold text-slate-700">Target Conversation:</label>
            <select
              value={targetChatId}
              onChange={(e) => setTargetChatId(e.target.value)}
              className="bg-white border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs text-slate-900 font-medium"
            >
              <option value="__new__">Create New Imported Conversation</option>
              {conversations.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} {c.phoneNumber ? `(${c.phoneNumber})` : ''}
                </option>
              ))}
            </select>
          </div>

          {parsedPreview && (
            <div className="p-3.5 bg-slate-900 text-white rounded-xl space-y-1.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-emerald-400 flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4" />
                  Valid Export Parsed
                </span>
                <span className="font-mono tabular-nums text-slate-300">
                  {parsedPreview.totalParsed} messages
                </span>
              </div>
              <p className="text-[11px] text-slate-300">
                Participants: <span className="text-white">{Array.from(parsedPreview.participants).join(', ') || 'Direct Chat'}</span>
              </p>
            </div>
          )}

          {importResult && (
            <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-xl flex items-start gap-2.5 text-emerald-950 text-xs">
              <CheckCircle2 className="w-4 h-4 text-[#008069] shrink-0 mt-0.5" />
              <p>
                Imported <strong>{importResult.addedCount} new messages</strong> into{' '}
                <strong>{importResult.chatName}</strong> ({importResult.dedupCount} duplicates skipped).
              </p>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-6 py-4 border-t border-slate-200 bg-slate-50">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 bg-slate-200 hover:bg-slate-300 text-slate-700 text-xs font-semibold rounded-lg transition-colors cursor-pointer"
          >
            Close
          </button>

          <button
            type="button"
            onClick={handleExecuteImport}
            disabled={!parsedPreview || parsedPreview.messages.length === 0 || isImporting}
            className="px-5 py-2 bg-[#008069] hover:bg-[#00705c] disabled:bg-slate-300 text-white text-xs font-semibold rounded-lg flex items-center gap-2 transition-colors cursor-pointer"
          >
            <Database className="w-3.5 h-3.5" />
            <span>{isImporting ? 'Importing...' : 'Import Messages'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};

import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  Check,
  Zap,
  Plus,
  Trash2,
  Pencil,
  Send,
  Upload,
  Download,
  MessageSquare,
  SlidersHorizontal,
} from 'lucide-react';
import {
  AIAutoReplyConfig,
  KeywordMatchMode,
  KeywordRule,
  OptionMenuConfig,
  OptionMenuOption,
} from '../types/whatsapp';
import { STARTER_KEYWORD_RULES } from '../utils/defaultData';
import { safeFetchJson } from '../utils/api';

interface AISettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  config: AIAutoReplyConfig;
  onUpdateConfig: (newConfig: Partial<AIAutoReplyConfig>) => Promise<void>;
}

interface TestResult {
  input: string;
  shouldReply: boolean;
  matchType: 'keyword' | 'fallback' | 'none';
  matchedKeyword: string | null;
  replyText: string | null;
}

export const AISettingsModal: React.FC<AISettingsModalProps> = ({
  isOpen,
  onClose,
  config,
  onUpdateConfig,
}) => {
  const [activeTab, setActiveTab] = useState<'rules' | 'test' | 'menu'>('rules');

  // Master & Fallback settings
  const [enabled, setEnabled] = useState<boolean>(config.enabled);
  const [keywordRules, setKeywordRules] = useState<KeywordRule[]>(config.keywordRules || []);
  const [fallbackEnabled, setFallbackEnabled] = useState<boolean>(Boolean(config.fallbackEnabled));
  const [fallbackMessage, setFallbackMessage] = useState<string>(config.fallbackMessage || '');
  const [fallbackCooldownMinutes, setFallbackCooldownMinutes] = useState<number>(
    config.fallbackCooldownMinutes ?? 0
  );
  const [typingDelaySeconds, setTypingDelaySeconds] = useState<number>(
    config.typingDelaySeconds ?? 1
  );
  const [autoReplyToAllChats, setAutoReplyToAllChats] = useState<boolean>(
    config.autoReplyToAllChats !== undefined ? config.autoReplyToAllChats : true
  );
  const [autoReplyToGroups, setAutoReplyToGroups] = useState<boolean>(
    Boolean(config.autoReplyToGroups)
  );

  // Rule Editor Form state
  const [editingRuleId, setEditingRuleId] = useState<string | null>(null);
  const [keywordsInput, setKeywordsInput] = useState<string>('');
  const [replyInput, setReplyInput] = useState<string>('');
  const [matchModeInput, setMatchModeInput] = useState<KeywordMatchMode>('keyword');
  const [formError, setFormError] = useState<string | null>(null);
  const [optionMenuTitle, setOptionMenuTitle] = useState<string>(
    config.optionMenuConfig?.title || 'Which service do you need?'
  );
  const [optionMenuOptions, setOptionMenuOptions] = useState<OptionMenuOption[]>(
    config.optionMenuConfig?.options?.length
      ? config.optionMenuConfig.options
      : [
          { id: 'sales', label: 'Sales', value: 'sales', childLabels: ['Sales 1', 'Sales 2', 'Cancel'] },
          { id: 'support', label: 'Support', value: 'support', childLabels: ['Support 1', 'Support 2', 'Cancel'] },
          { id: 'cancel', label: 'Cancel', value: 'cancel' },
        ]
  );

  // Save & Test state
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [savedSuccess, setSavedSuccess] = useState<boolean>(false);
  const [testInput, setTestInput] = useState<string>('');
  const [testResult, setTestResult] = useState<TestResult | null>(null);
  const [isTesting, setIsTesting] = useState<boolean>(false);

  const wasOpenRef = useRef(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Sync props into local state ONLY when modal opens
  useEffect(() => {
    if (isOpen && !wasOpenRef.current) {
      setEnabled(Boolean(config.enabled));
      setKeywordRules(Array.isArray(config.keywordRules) ? config.keywordRules : []);
      setFallbackEnabled(Boolean(config.fallbackEnabled));
      setFallbackMessage(
        config.fallbackMessage ||
          'Thank you for your message! Our team will get back to you shortly.'
      );
      setFallbackCooldownMinutes(config.fallbackCooldownMinutes ?? 0);
      setTypingDelaySeconds(config.typingDelaySeconds ?? 1);
      setAutoReplyToAllChats(
        config.autoReplyToAllChats !== undefined ? config.autoReplyToAllChats : true
      );
      setAutoReplyToGroups(Boolean(config.autoReplyToGroups));
      setEditingRuleId(null);
      setKeywordsInput('');
      setReplyInput('');
      setMatchModeInput('keyword');
      setFormError(null);
      setTestResult(null);
      setOptionMenuTitle(config.optionMenuConfig?.title || 'Which service do you need?');
      setOptionMenuOptions(
        config.optionMenuConfig?.options?.length
          ? config.optionMenuConfig.options
          : [
              { id: 'sales', label: 'Sales', value: 'sales', childLabels: ['Sales 1', 'Sales 2', 'Cancel'] },
              { id: 'support', label: 'Support', value: 'support', childLabels: ['Support 1', 'Support 2', 'Cancel'] },
              { id: 'cancel', label: 'Cancel', value: 'cancel' },
            ]
      );
    }
    wasOpenRef.current = isOpen;
  }, [isOpen, config]);

  if (!isOpen) return null;

  const parseKeywordsList = (raw: string): string[] =>
    raw
      .split(/[|,]/)
      .map((k) => k.trim())
      .filter(Boolean);

  const handleAddOrUpdateRule = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedKeywords = parseKeywordsList(keywordsInput);
    const trimmedReply = replyInput.trim();

    if (parsedKeywords.length === 0) {
      setFormError('Enter at least one keyword (e.g. hi, hello, price).');
      return;
    }
    if (!trimmedReply) {
      setFormError('Enter the auto-reply message for these keywords.');
      return;
    }

    setFormError(null);

    if (editingRuleId) {
      setKeywordRules((prev) =>
        prev.map((r) =>
          r.id === editingRuleId
            ? {
                ...r,
                keywords: parsedKeywords,
                reply: trimmedReply,
                matchMode: matchModeInput,
              }
            : r
        )
      );
      setEditingRuleId(null);
    } else {
      const newRule: KeywordRule = {
        id: `rule_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        keywords: parsedKeywords,
        reply: trimmedReply,
        matchMode: matchModeInput,
        enabled: true,
      };
      setKeywordRules((prev) => [newRule, ...prev]);
      setEnabled(true);
    }

    setKeywordsInput('');
    setReplyInput('');
    setMatchModeInput('keyword');
  };

  const handleStartEditRule = (rule: KeywordRule) => {
    setEditingRuleId(rule.id);
    setKeywordsInput(rule.keywords.join(', '));
    setReplyInput(rule.reply);
    setMatchModeInput(rule.matchMode || 'keyword');
    setFormError(null);
  };

  const handleCancelEdit = () => {
    setEditingRuleId(null);
    setKeywordsInput('');
    setReplyInput('');
    setMatchModeInput('keyword');
    setFormError(null);
  };

  const handleToggleRuleEnabled = (id: string) => {
    setKeywordRules((prev) =>
      prev.map((r) => (r.id === id ? { ...r, enabled: !r.enabled } : r))
    );
  };

  const handleDeleteRule = (id: string) => {
    setKeywordRules((prev) => prev.filter((r) => r.id !== id));
    if (editingRuleId === id) {
      handleCancelEdit();
    }
  };

  const handleLoadStarterExamples = () => {
    setKeywordRules(STARTER_KEYWORD_RULES);
    setFallbackEnabled(true);
    if (!fallbackMessage.trim()) {
      setFallbackMessage(
        'Thank you for your message! Our team will review it and reply shortly.'
      );
    }
    setEnabled(true);
  };

  const handleExportJson = () => {
    const payload = {
      keywordRules,
      fallbackEnabled,
      fallbackMessage,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'whatsapp_keyword_rules.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const parsed = JSON.parse(String(ev.target?.result || ''));
        const rawList = Array.isArray(parsed)
          ? parsed
          : Array.isArray(parsed?.keywordRules)
          ? parsed.keywordRules
          : Array.isArray(parsed?.qa)
          ? parsed.qa
          : [];

        const imported: KeywordRule[] = [];
        for (const item of rawList) {
          const rawKw = item.keywords ?? item.keyword ?? item.question ?? item.trigger;
          const rawRep = item.reply ?? item.answer ?? item.response;
          const kws = Array.isArray(rawKw)
            ? rawKw.map((x: any) => String(x).trim()).filter(Boolean)
            : typeof rawKw === 'string'
            ? parseKeywordsList(rawKw)
            : [];
          if (kws.length > 0 && rawRep) {
            imported.push({
              id: `rule_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
              keywords: kws,
              reply: String(rawRep).trim(),
              matchMode: ['keyword', 'exact', 'contains'].includes(item.matchMode)
                ? item.matchMode
                : 'keyword',
              enabled: item.enabled !== false,
            });
          }
        }

        if (imported.length > 0) {
          setKeywordRules(imported);
          setEnabled(true);
        }
        if (typeof parsed?.fallbackMessage === 'string') {
          setFallbackMessage(parsed.fallbackMessage);
        }
        if (parsed?.fallbackEnabled !== undefined) {
          setFallbackEnabled(Boolean(parsed.fallbackEnabled));
        }
      } catch {
        setFormError('Invalid JSON file. Please upload a valid keyword rules JSON.');
      }
    };
    reader.readAsText(file);
  };

  const handleMenuOptionChange = (
    id: string,
    field: 'label' | 'value' | 'childLabels',
    value: string
  ) => {
    setOptionMenuOptions((prev) =>
      prev.map((opt) => {
        if (opt.id !== id) return opt;
        if (field === 'childLabels') {
          return { ...opt, childLabels: value.split(',').map((item) => item.trim()).filter(Boolean) };
        }
        return { ...opt, [field]: value };
      })
    );
  };

  const handleAddMenuOption = () => {
    setOptionMenuOptions((prev) => [
      ...prev,
      {
        id: `menu_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        label: 'New Option',
        value: 'new_option',
        childLabels: [],
      },
    ]);
  };

  const handleRemoveMenuOption = (id: string) => {
    setOptionMenuOptions((prev) => prev.filter((opt) => opt.id !== id));
  };

  const buildOptionMenuConfig = (): OptionMenuConfig => ({
    enabled: true,
    title: optionMenuTitle.trim() || 'Which service do you need?',
    options: optionMenuOptions
      .map((opt) => ({
        id: opt.id,
        label: opt.label.trim() || opt.value.trim() || 'Option',
        value: (opt.value || opt.label || 'option').trim() || 'option',
        childLabels: Array.isArray(opt.childLabels)
          ? opt.childLabels.map((child) => child.trim()).filter(Boolean)
          : [],
      }))
      .filter((opt) => opt.label),
  });

  const handleRunTest = async (sampleText?: string) => {
    const textToTest = (sampleText !== undefined ? sampleText : testInput).trim();
    if (!textToTest || isTesting) return;
    if (sampleText !== undefined) setTestInput(sampleText);

    setIsTesting(true);
    try {
      const { ok, data } = await safeFetchJson('/api/ai/test-agent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: textToTest,
          draftConfig: {
            enabled: true,
            keywordRules,
            fallbackEnabled,
            fallbackMessage,
          },
        }),
      });

      if (ok && data?.success) {
        setTestResult({
          input: textToTest,
          shouldReply: Boolean(data.shouldReply),
          matchType: data.matchType || 'none',
          matchedKeyword: data.matchedKeyword || null,
          replyText: data.replyText || null,
        });
      }
    } finally {
      setIsTesting(false);
    }
  };

  const handleSaveAll = async () => {
    // Also commit any unsaved rule currently typed into the form if both fields are filled
    let rulesToSave = keywordRules;
    const pendingKws = parseKeywordsList(keywordsInput);
    const pendingReply = replyInput.trim();
    if (pendingKws.length > 0 && pendingReply) {
      if (editingRuleId) {
        rulesToSave = keywordRules.map((r) =>
          r.id === editingRuleId
            ? { ...r, keywords: pendingKws, reply: pendingReply, matchMode: matchModeInput }
            : r
        );
        setEditingRuleId(null);
      } else {
        rulesToSave = [
          {
            id: `rule_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            keywords: pendingKws,
            reply: pendingReply,
            matchMode: matchModeInput,
            enabled: true,
          },
          ...keywordRules,
        ];
      }
      setKeywordRules(rulesToSave);
      setKeywordsInput('');
      setReplyInput('');
    }

    setIsSaving(true);
    await onUpdateConfig({
      enabled,
      keywordRules: rulesToSave,
      fallbackEnabled,
      fallbackMessage: fallbackMessage.trim(),
      fallbackCooldownMinutes,
      typingDelaySeconds,
      autoReplyToAllChats,
      autoReplyToGroups,
      optionMenuConfig: buildOptionMenuConfig(),
    });
    setIsSaving(false);
    setSavedSuccess(true);
    setTimeout(() => setSavedSuccess(false), 2200);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
      <div className="relative w-full max-w-3xl bg-white rounded-2xl shadow-xl border border-slate-200 overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 bg-[#008069] text-white shrink-0">
          <div>
            <h2 className="text-base font-bold leading-tight">
              Keyword Auto-Reply &amp; Fallback Setup
            </h2>
            <p className="text-xs text-emerald-100 mt-0.5">
              Set automatic replies for matching keywords and a fallback message when nothing matches
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-emerald-100 hover:text-white p-1.5 rounded-lg hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Master Switch Bar */}
        <div className="px-6 py-3 bg-emerald-50/80 border-b border-emerald-200 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-2.5">
            <Zap className={`w-4 h-4 ${enabled ? 'text-[#008069]' : 'text-slate-400'}`} />
            <div>
              <p className="text-xs sm:text-sm font-bold text-slate-900">
                WhatsApp Auto-Responder: {enabled ? 'Active' : 'Paused'}
              </p>
              <p className="text-[11px] text-slate-600">
                {keywordRules.filter((r) => r.enabled).length} active keyword{' '}
                {keywordRules.filter((r) => r.enabled).length === 1 ? 'rule' : 'rules'} · Fallback:{' '}
                {fallbackEnabled ? 'On' : 'Off'}
              </p>
            </div>
          </div>

          <label className="relative inline-flex items-center cursor-pointer shrink-0">
            <input
              type="checkbox"
              checked={enabled}
              onChange={(e) => setEnabled(e.target.checked)}
              className="sr-only peer"
            />
            <div className="w-11 h-6 bg-slate-300 rounded-full peer peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-[#008069]" />
          </label>
        </div>

        {/* Tabs + JSON Import/Export Actions */}
        <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-6 pt-2 text-xs font-semibold shrink-0">
          <div className="flex items-center gap-5">
            <button
              type="button"
              onClick={() => setActiveTab('rules')}
              className={`pb-2.5 flex items-center gap-1.5 border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
                activeTab === 'rules'
                  ? 'border-[#008069] text-[#008069]'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>Keyword Rules &amp; Fallback</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('menu')}
              className={`pb-2.5 flex items-center gap-1.5 border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
                activeTab === 'menu'
                  ? 'border-[#008069] text-[#008069]'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Option Menu</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('test')}
              className={`pb-2.5 flex items-center gap-1.5 border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
                activeTab === 'test'
                  ? 'border-[#008069] text-[#008069]'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              <MessageSquare className="w-3.5 h-3.5" />
              <span>Test Reply</span>
            </button>
          </div>

          <div className="flex items-center gap-2 pb-2">
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              onChange={handleImportJson}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="px-2.5 py-1 text-[11px] font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-200/70 rounded-md flex items-center gap-1 transition-colors whitespace-nowrap cursor-pointer"
              title="Import keyword rules from JSON"
            >
              <Upload className="w-3 h-3" />
              <span>Import JSON</span>
            </button>
            {keywordRules.length > 0 && (
              <button
                type="button"
                onClick={handleExportJson}
                className="px-2.5 py-1 text-[11px] font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-200/70 rounded-md flex items-center gap-1 transition-colors whitespace-nowrap cursor-pointer"
                title="Download rules as JSON backup"
              >
                <Download className="w-3 h-3" />
                <span>Export</span>
              </button>
            )}
          </div>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto flex-1 space-y-6 text-sm">
          {activeTab === 'rules' ? (
            <>
              {/* 1. Keyword Rule Builder */}
              <section className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">1. Keyword Replies</h3>
                    <p className="text-xs text-slate-500">
                      When an incoming message matches a keyword, its configured reply is sent automatically.
                    </p>
                  </div>
                  {keywordRules.length === 0 && (
                    <button
                      type="button"
                      onClick={handleLoadStarterExamples}
                      className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Load Starter Examples
                    </button>
                  )}
                </div>

                <form
                  onSubmit={handleAddOrUpdateRule}
                  className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-3"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="sm:col-span-2">
                      <label className="text-xs font-semibold text-slate-700 block mb-1">
                        Keywords (comma separated)
                      </label>
                      <input
                        type="text"
                        value={keywordsInput}
                        onChange={(e) => setKeywordsInput(e.target.value)}
                        placeholder="e.g. hi, hello, price, rate"
                        className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs text-slate-900 focus:outline-hidden focus:border-[#008069]"
                      />
                    </div>

                    <div>
                      <label className="text-xs font-semibold text-slate-700 block mb-1">
                        Match Mode
                      </label>
                      <select
                        value={matchModeInput}
                        onChange={(e) => setMatchModeInput(e.target.value as KeywordMatchMode)}
                        className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs text-slate-900 focus:outline-hidden focus:border-[#008069]"
                      >
                        <option value="keyword">Word / Phrase (Default)</option>
                        <option value="exact">Exact Message Match</option>
                        <option value="contains">Contains Anywhere</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-slate-700 block mb-1">
                      Auto-Reply Message (optional <code>{'{name}'}</code> inserts sender name)
                    </label>
                    <textarea
                      rows={2}
                      value={replyInput}
                      onChange={(e) => setReplyInput(e.target.value)}
                      placeholder="Type the automatic reply to send when these keywords match..."
                      className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs text-slate-900 focus:outline-hidden focus:border-[#008069] resize-y"
                    />
                  </div>

                  {formError && <p className="text-xs text-red-600 font-medium">{formError}</p>}

                  <div className="flex items-center justify-end gap-2">
                    {editingRuleId && (
                      <button
                        type="button"
                        onClick={handleCancelEdit}
                        className="px-3 py-1.5 bg-slate-200 hover:bg-slate-300 text-slate-700 text-xs font-semibold rounded-lg transition-colors cursor-pointer"
                      >
                        Cancel Edit
                      </button>
                    )}
                    <button
                      type="submit"
                      className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-lg flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>{editingRuleId ? 'Update Keyword Rule' : 'Add Keyword Rule'}</span>
                    </button>
                  </div>
                </form>

                {/* Saved Keyword Rules Table/List */}
                {keywordRules.length > 0 ? (
                  <div className="border border-slate-200 rounded-xl divide-y divide-slate-200 overflow-hidden bg-white">
                    {keywordRules.map((rule) => (
                      <div
                        key={rule.id}
                        className={`p-3.5 flex items-start justify-between gap-4 transition-colors ${
                          rule.enabled ? 'bg-white' : 'bg-slate-50 opacity-65'
                        }`}
                      >
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            <span className="font-mono font-semibold text-[#008069]">
                              {rule.keywords.join(', ')}
                            </span>
                            <span className="text-slate-300" aria-hidden="true">
                              ·
                            </span>
                            <span className="text-[11px] text-slate-500">
                              {rule.matchMode === 'exact'
                                ? 'Exact match'
                                : rule.matchMode === 'contains'
                                ? 'Contains substring'
                                : 'Word / phrase'}
                            </span>
                          </div>
                          <p className="text-xs text-slate-700 whitespace-pre-wrap break-words leading-relaxed">
                            {rule.reply}
                          </p>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <input
                            type="checkbox"
                            checked={rule.enabled}
                            onChange={() => handleToggleRuleEnabled(rule.id)}
                            className="w-4 h-4 accent-[#008069] cursor-pointer"
                            title={rule.enabled ? 'Disable rule' : 'Enable rule'}
                          />
                          <button
                            type="button"
                            onClick={() => handleStartEditRule(rule)}
                            className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors cursor-pointer"
                            title="Edit keyword rule"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteRule(rule.id)}
                            className="p-1.5 text-slate-500 hover:text-red-600 hover:bg-red-50 rounded-md transition-colors cursor-pointer"
                            title="Delete keyword rule"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="p-4 border border-dashed border-slate-300 rounded-xl text-center text-xs text-slate-500">
                    No keyword rules added yet. Add keywords above (for example: <code>hi, hello</code> or{' '}
                    <code>price</code>) and their reply text.
                  </div>
                )}
              </section>

              <hr className="border-slate-200" />

              {/* 2. Fallback Reply Setup */}
              <section className="space-y-3">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">
                      2. Fallback Reply (When No Keyword Matches)
                    </h3>
                    <p className="text-xs text-slate-500">
                      Sent automatically when a customer sends a message that does not match any keyword rule above.
                    </p>
                  </div>

                  <label className="relative inline-flex items-center cursor-pointer shrink-0">
                    <input
                      type="checkbox"
                      checked={fallbackEnabled}
                      onChange={(e) => setFallbackEnabled(e.target.checked)}
                      className="sr-only peer"
                    />
                    <div className="w-10 h-5.5 bg-slate-300 rounded-full peer peer-checked:after:translate-x-4.5 after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-4.5 after:w-4.5 after:transition-all peer-checked:bg-[#008069]" />
                  </label>
                </div>

                <div className="space-y-3">
                  <textarea
                    rows={2}
                    value={fallbackMessage}
                    onChange={(e) => setFallbackMessage(e.target.value)}
                    disabled={!fallbackEnabled}
                    placeholder="Enter your default fallback reply when no keyword matches..."
                    className="w-full px-3.5 py-2.5 bg-white disabled:bg-slate-100 disabled:text-slate-400 border border-slate-300 rounded-xl text-xs text-slate-900 focus:outline-hidden focus:border-[#008069] resize-y"
                  />

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <div>
                      <label className="font-semibold text-slate-700 block mb-1">
                        Fallback Frequency per Chat
                      </label>
                      <select
                        value={fallbackCooldownMinutes}
                        onChange={(e) => setFallbackCooldownMinutes(Number(e.target.value))}
                        disabled={!fallbackEnabled}
                        className="w-full px-3 py-2 bg-white disabled:bg-slate-100 border border-slate-300 rounded-lg text-xs text-slate-900"
                      >
                        <option value={0}>Every unmatched message</option>
                        <option value={15}>Once every 15 minutes per chat</option>
                        <option value={60}>Once every 1 hour per chat</option>
                        <option value={1440}>Once every 24 hours per chat</option>
                      </select>
                    </div>

                    <div>
                      <label className="font-semibold text-slate-700 flex justify-between mb-1">
                        <span>Natural Typing Delay</span>
                        <span className="font-mono tabular-nums text-[#008069]">
                          {typingDelaySeconds}s
                        </span>
                      </label>
                      <input
                        type="range"
                        min={1}
                        max={5}
                        value={typingDelaySeconds}
                        onChange={(e) => setTypingDelaySeconds(Number(e.target.value))}
                        className="w-full accent-[#008069] mt-1.5"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1 text-xs">
                    <label className="flex items-center justify-between p-3 border border-slate-200 rounded-xl cursor-pointer">
                      <div>
                        <p className="font-semibold text-slate-800">All 1-on-1 Chats</p>
                        <p className="text-[11px] text-slate-500">Auto-reply to every direct chat</p>
                      </div>
                      <input
                        type="checkbox"
                        checked={autoReplyToAllChats}
                        onChange={(e) => setAutoReplyToAllChats(e.target.checked)}
                        className="w-4 h-4 accent-[#008069]"
                      />
                    </label>

                    <label className="flex items-center justify-between p-3 border border-slate-200 rounded-xl cursor-pointer">
                      <div>
                        <p className="font-semibold text-slate-800">Group Chats</p>
                        <p className="text-[11px] text-slate-500">Auto-reply inside WhatsApp groups</p>
                      </div>
                      <input
                        type="checkbox"
                        checked={autoReplyToGroups}
                        onChange={(e) => setAutoReplyToGroups(e.target.checked)}
                        className="w-4 h-4 accent-[#008069]"
                      />
                    </label>
                  </div>
                </div>
              </section>
            </>
          ) : activeTab === 'menu' ? (
            <section className="space-y-4">
              <div>
                <h3 className="text-sm font-bold text-slate-900">3. Tap-Only Service Menu</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Configure a quick option menu for common service selections. When the user taps an option, the app sends the selected label instead of the raw number.
                </p>
              </div>

              <div className="space-y-3 p-4 border border-slate-200 rounded-xl bg-slate-50">
                <div>
                  <label className="text-xs font-semibold text-slate-700 block mb-1">
                    Menu Title
                  </label>
                  <input
                    type="text"
                    value={optionMenuTitle}
                    onChange={(e) => setOptionMenuTitle(e.target.value)}
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs text-slate-900 focus:outline-hidden focus:border-[#008069]"
                  />
                </div>

                <div className="space-y-3">
                  {optionMenuOptions.map((opt) => (
                    <div key={opt.id} className="p-3 border border-slate-200 rounded-xl bg-white space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                          Option
                        </span>
                        {optionMenuOptions.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleRemoveMenuOption(opt.id)}
                            className="text-red-600 hover:text-red-700 text-[11px] font-medium cursor-pointer"
                          >
                            Remove
                          </button>
                        )}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="text-[11px] font-semibold text-slate-700 block mb-1">Label</label>
                          <input
                            type="text"
                            value={opt.label}
                            onChange={(e) => handleMenuOptionChange(opt.id, 'label', e.target.value)}
                            className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs text-slate-900 focus:outline-hidden focus:border-[#008069]"
                          />
                        </div>
                        <div>
                          <label className="text-[11px] font-semibold text-slate-700 block mb-1">Value</label>
                          <input
                            type="text"
                            value={opt.value}
                            onChange={(e) => handleMenuOptionChange(opt.id, 'value', e.target.value)}
                            className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs text-slate-900 focus:outline-hidden focus:border-[#008069]"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="text-[11px] font-semibold text-slate-700 block mb-1">
                          Sub-options (comma separated, optional)
                        </label>
                        <input
                          type="text"
                          value={(opt.childLabels || []).join(', ')}
                          onChange={(e) => handleMenuOptionChange(opt.id, 'childLabels', e.target.value)}
                          placeholder="Sales 1, Sales 2, Cancel"
                          className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs text-slate-900 focus:outline-hidden focus:border-[#008069]"
                        />
                      </div>
                    </div>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={handleAddMenuOption}
                  className="px-3 py-2 bg-white border border-slate-300 hover:bg-slate-100 text-slate-700 rounded-lg text-xs font-semibold transition-colors cursor-pointer"
                >
                  Add option
                </button>
              </div>
            </section>
          ) : (
            /* Live Rule & Fallback Tester */
            <div className="space-y-4">
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Test Keyword &amp; Fallback Matching
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Enter any sample customer message below to verify which keyword rule triggers or if the fallback reply is sent.
                </p>
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={testInput}
                  onChange={(e) => setTestInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleRunTest();
                    }
                  }}
                  placeholder="Type a test message (e.g. hi, price, random text)..."
                  className="flex-1 px-3.5 py-2.5 bg-slate-50 focus:bg-white border border-slate-300 focus:border-[#008069] rounded-xl text-xs text-slate-900 focus:outline-hidden"
                />
                <button
                  type="button"
                  onClick={() => handleRunTest()}
                  disabled={!testInput.trim() || isTesting}
                  className="px-4 py-2.5 bg-[#008069] hover:bg-[#00705c] disabled:bg-slate-200 disabled:text-slate-400 text-white rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Test</span>
                </button>
              </div>

              {keywordRules.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="text-slate-500">Quick test:</span>
                  {keywordRules
                    .slice(0, 4)
                    .map((r) => r.keywords[0])
                    .filter(Boolean)
                    .concat(['unmatched test message'])
                    .map((sample) => (
                      <button
                        key={sample}
                        type="button"
                        onClick={() => handleRunTest(sample)}
                        className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-md text-[11px] font-medium cursor-pointer transition-colors"
                      >
                        "{sample}"
                      </button>
                    ))}
                </div>
              )}

              {testResult && (
                <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-700">
                      Customer sent: <span className="font-mono text-slate-900">"{testResult.input}"</span>
                    </span>
                    <span
                      className={`font-semibold ${
                        testResult.matchType === 'keyword'
                          ? 'text-[#008069]'
                          : testResult.matchType === 'fallback'
                          ? 'text-amber-700'
                          : 'text-slate-500'
                      }`}
                    >
                      {testResult.matchType === 'keyword'
                        ? `Matched Keyword: "${testResult.matchedKeyword}"`
                        : testResult.matchType === 'fallback'
                        ? 'No Keyword Match · Triggered Fallback'
                        : 'No Keyword Match · Fallback Off (No Reply)'}
                    </span>
                  </div>

                  {testResult.shouldReply && testResult.replyText ? (
                    <div className="p-3 bg-[#d9fdd3] border border-emerald-200 rounded-xl text-xs text-slate-900 whitespace-pre-wrap">
                      {testResult.replyText}
                    </div>
                  ) : (
                    <p className="text-xs text-slate-500">
                      Bot stays silent because no keyword matched and Fallback Reply is turned off.
                    </p>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-6 py-4 border-t border-slate-200 bg-slate-50 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 bg-slate-200 hover:bg-slate-300 text-slate-700 text-xs font-semibold rounded-lg transition-colors cursor-pointer"
          >
            Close
          </button>

          <button
            type="button"
            onClick={handleSaveAll}
            disabled={isSaving}
            className="px-5 py-2 bg-[#008069] hover:bg-[#00705c] disabled:bg-slate-300 text-white text-xs font-semibold rounded-lg flex items-center gap-2 transition-colors cursor-pointer"
          >
            {savedSuccess ? (
              <>
                <Check className="w-4 h-4" />
                <span>Saved Rules &amp; Fallback</span>
              </>
            ) : (
              <span>{isSaving ? 'Saving...' : 'Save Keyword & Fallback Settings'}</span>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};

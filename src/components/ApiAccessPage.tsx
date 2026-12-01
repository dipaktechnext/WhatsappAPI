import React, { useEffect, useState } from 'react';
import {
  Check,
  Code2,
  Copy,
  FileText,
  Image as ImageIcon,
  KeyRound,
  MapPin,
  Music,
  Send,
  Trash2,
  UserRound,
  Video,
} from 'lucide-react';
import { safeFetchJson, resolveApiUrl } from '../utils/api';
import { Conversation } from '../types/whatsapp';

interface ApiTokenInfo {
  id: string;
  name: string;
  ownerId: string;
  createdAt: number;
  lastUsedAt: number | null;
}

type ApiMessageType = 'text' | 'image' | 'audio' | 'video' | 'document' | 'location' | 'contact';

const messageTypes: { id: ApiMessageType; label: string; icon: React.ReactNode }[] = [
  { id: 'text', label: 'Text', icon: <Code2 className="w-4 h-4" /> },
  { id: 'image', label: 'Image', icon: <ImageIcon className="w-4 h-4" /> },
  { id: 'audio', label: 'Audio', icon: <Music className="w-4 h-4" /> },
  { id: 'video', label: 'Video', icon: <Video className="w-4 h-4" /> },
  { id: 'document', label: 'Document', icon: <FileText className="w-4 h-4" /> },
  { id: 'location', label: 'Location', icon: <MapPin className="w-4 h-4" /> },
  { id: 'contact', label: 'Contact', icon: <UserRound className="w-4 h-4" /> },
];

const inputClass =
  'w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100';

interface ApiAccessPageProps {
  conversations: Conversation[];
}

export const ApiAccessPage: React.FC<ApiAccessPageProps> = ({ conversations }) => {
  const [tokens, setTokens] = useState<ApiTokenInfo[]>([]);
  const [tokenName, setTokenName] = useState('');
  const [tenantIdInput, setTenantIdInput] = useState('');
  const [apiTokenInput, setApiTokenInput] = useState('');
  const [revealedToken, setRevealedToken] = useState('');
  const [testerToken, setTesterToken] = useState('');
  const [testerTenantId, setTesterTenantId] = useState('');
  const [tokenError, setTokenError] = useState('');
  const [isLoadingTokens, setIsLoadingTokens] = useState(true);
  const [isCreatingToken, setIsCreatingToken] = useState(false);
  const [copied, setCopied] = useState(false);

  const [recipient, setRecipient] = useState('');
  const [messageType, setMessageType] = useState<ApiMessageType>('text');
  const [messageText, setMessageText] = useState('');
  const [attachment, setAttachment] = useState<Record<string, string> | null>(null);
  const [latitude, setLatitude] = useState('');
  const [longitude, setLongitude] = useState('');
  const [locationName, setLocationName] = useState('');
  const [locationAddress, setLocationAddress] = useState('');
  const [contactName, setContactName] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [testResult, setTestResult] = useState('');
  const [testStatus, setTestStatus] = useState<number | null>(null);
  const [isSendingTest, setIsSendingTest] = useState(false);
  const isCustomTokenValid =
    apiTokenInput.toLowerCase() !== tenantIdInput.trim().toLowerCase() &&
    (/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(apiTokenInput) ||
      /^wsh_[0-9a-f]{64}$/i.test(apiTokenInput) ||
      (apiTokenInput.length >= 64 &&
        apiTokenInput.length <= 256 &&
        /^[A-Za-z0-9_-]+$/.test(apiTokenInput) &&
        new Set(apiTokenInput).size >= 20));
  const normalizedTenantId = tenantIdInput.trim();
  const tenantIdError = normalizedTenantId
    ? !/^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/.test(normalizedTenantId)
      ? 'Use 1-64 letters, numbers, dots, underscores, or hyphens.'
      : normalizedTenantId.toLowerCase() === 'local'
      ? '"local" is reserved.'
      : tokens.some((token) => token.ownerId === normalizedTenantId)
      ? 'This tenant ID is already in use.'
      : ''
    : '';

  useEffect(() => {
    const loadTokens = async () => {
      setIsLoadingTokens(true);
      const { ok, status, data } = await safeFetchJson<{ tokens?: ApiTokenInfo[]; error?: string }>(
        '/api/api-tokens'
      );
      if (ok && Array.isArray(data?.tokens)) {
        setTokens(data.tokens);
        setTokenError('');
      } else {
        setTokenError(data?.error || (status === 0 ? 'Could not reach the server.' : 'Could not load API tokens.'));
      }
      setIsLoadingTokens(false);
    };
    loadTokens();
  }, []);

  const createToken = async (event: React.FormEvent) => {
    event.preventDefault();
    setTokenError('');
    setIsCreatingToken(true);
    const { ok, data } = await safeFetchJson<{
      token?: string;
      tokenInfo?: ApiTokenInfo;
      error?: string;
    }>('/api/tenant/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: tokenName,
        tenantId: tenantIdInput.trim(),
        apiToken: apiTokenInput,
      }),
    });
    setIsCreatingToken(false);
    if (!ok || !data?.token || !data.tokenInfo) {
      setTokenError(data?.error || 'Could not create API token.');
      return;
    }
    setTokens((current) => [data.tokenInfo!, ...current]);
    setRevealedToken(data.token);
    setTesterToken(data.token);
    setTesterTenantId(data.tokenInfo.ownerId);
    setTokenName('');
    setTenantIdInput('');
    setApiTokenInput('');
  };

  const generateApiToken = () => {
    const bytes = crypto.getRandomValues(new Uint8Array(48));
    let binary = '';
    bytes.forEach((byte) => {
      binary += String.fromCharCode(byte);
    });
    setApiTokenInput(btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, ''));
  };

  const revokeToken = async (tokenId: string) => {
    setTokenError('');
    const { ok, data } = await safeFetchJson<{ error?: string }>(
      `/api/api-tokens/${encodeURIComponent(tokenId)}`,
      { method: 'DELETE' }
    );
    if (!ok) {
      setTokenError(data?.error || 'Could not revoke API token.');
      return;
    }
    setTokens((current) => current.filter((token) => token.id !== tokenId));
  };

  const copyToken = async () => {
    await navigator.clipboard.writeText(revealedToken);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  const handleAttachment = (file?: File) => {
    setAttachment(null);
    if (!file) return;
    if (file.size > 14 * 1024 * 1024) {
      setTestResult(JSON.stringify({ error: 'Attachments must be 14 MB or smaller.' }, null, 2));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== 'string') {
        setTestResult(JSON.stringify({ error: 'Could not read the selected file.' }, null, 2));
        return;
      }
      setAttachment({
        type: messageType,
        fileName: file.name,
        mimeType: file.type || 'application/octet-stream',
        dataBase64: reader.result,
      });
    };
    reader.onerror = () => setTestResult(JSON.stringify({ error: 'Could not read the selected file.' }, null, 2));
    reader.readAsDataURL(file);
  };

  const sendTestMessage = async (event: React.FormEvent) => {
    event.preventDefault();
    setIsSendingTest(true);
    setTestResult('');
    setTestStatus(null);
    const payload: Record<string, unknown> = {
      to: recipient.trim(),
      messageType,
      content: messageText,
    };
    if (['image', 'audio', 'video', 'document'].includes(messageType) && attachment) {
      payload.attachment = attachment;
    }
    if (messageType === 'location') {
      payload.location = {
        latitude: Number(latitude),
        longitude: Number(longitude),
        name: locationName,
        address: locationAddress,
      };
    }
    if (messageType === 'contact') {
      payload.contact = { name: contactName, phone: contactPhone };
    }

    try {
      const response = await fetch(resolveApiUrl('/api/v1/messages/send'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${testerToken.trim()}`,
          ...(testerTenantId.trim() ? { 'X-Tenant-ID': testerTenantId.trim() } : {}),
        },
        body: JSON.stringify(payload),
      });
      const responseText = await response.text();
      let formattedResponse = responseText;
      try {
        formattedResponse = JSON.stringify(JSON.parse(responseText), null, 2);
      } catch {
        formattedResponse = responseText || '(empty response)';
      }
      setTestStatus(response.status);
      setTestResult(formattedResponse);
    } catch (error) {
      setTestResult(
        JSON.stringify(
          { error: error instanceof Error ? error.message : 'Network request failed.' },
          null,
          2
        )
      );
    } finally {
      setIsSendingTest(false);
    }
  };

  const requiresAttachment = ['image', 'audio', 'video', 'document'].includes(messageType);
  const canSend =
    Boolean(testerToken.trim()) &&
    Boolean(recipient.trim()) &&
    (!requiresAttachment || Boolean(attachment)) &&
    (messageType !== 'text' || Boolean(messageText.trim())) &&
    (messageType !== 'location' || (latitude.trim() !== '' && longitude.trim() !== '')) &&
    (messageType !== 'contact' || (Boolean(contactName.trim()) && Boolean(contactPhone.trim())));

  const apiExample = `curl -X POST "${resolveApiUrl('/api/v1/messages/send')}" \\
  -H "Authorization: Bearer YOUR_API_TOKEN" \\
  -H "X-Tenant-ID: YOUR_TENANT_ID" \\
  -H "Content-Type: application/json" \\
  -d '{
    "to": "919876543210",
    "messageType": "text",
    "content": "Hello from the API"
  }'`;

  return (
    <main className="flex-1 overflow-y-auto bg-slate-50 p-4 sm:p-6 lg:p-8">
      <div className="mx-auto max-w-6xl space-y-6">
        <section className="rounded-2xl bg-slate-900 p-6 text-white sm:p-8">
          <div className="flex items-start gap-4">
            <div className="rounded-xl bg-emerald-400/15 p-3 text-emerald-300">
              <Code2 className="h-6 w-6" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-emerald-300">Developer tools</p>
              <h1 className="mt-1 text-2xl font-bold sm:text-3xl">API Access</h1>
              <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-300">
                Create a bearer token, send WhatsApp messages from your app, and test requests here.
                API tokens are only shown once when created.
              </p>
            </div>
          </div>
          <div className="mt-5 flex flex-wrap gap-2 text-xs">
            <span className="rounded-full bg-white/10 px-3 py-1.5">POST /api/v1/messages/send</span>
            <span className="rounded-full bg-white/10 px-3 py-1.5">Authorization: Bearer token</span>
            <span className="rounded-full bg-white/10 px-3 py-1.5">X-Tenant-ID: ownerId</span>
            <span className="rounded-full bg-white/10 px-3 py-1.5">Text · media · location · contact</span>
          </div>
        </section>

        <div className="grid gap-6 lg:grid-cols-[0.85fr_1.15fr]">
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <div className="flex items-center gap-2">
              <KeyRound className="h-5 w-5 text-emerald-700" />
              <h2 className="text-lg font-bold text-slate-900">API tokens</h2>
            </div>
            <p className="mt-1 text-sm text-slate-500">Create a key for each tenant session. Revoke a key any time.</p>

            <form onSubmit={createToken} className="mt-5 flex flex-col gap-2">
              <input
                value={tokenName}
                onChange={(event) => setTokenName(event.target.value)}
                required
                maxLength={80}
                placeholder="Token name, e.g. Website integration"
                className={inputClass}
                aria-label="Token name"
              />
              <input
                value={tenantIdInput}
                onChange={(event) => setTenantIdInput(event.target.value)}
                required
                maxLength={64}
                pattern="[A-Za-z0-9][A-Za-z0-9._-]{0,63}"
                placeholder="Tenant ID, e.g. customer-123"
                className={inputClass}
                aria-label="Tenant ID"
              />
              <p className="text-xs leading-5 text-slate-500">
                Choose a unique ID using letters, numbers, dots, underscores, or hyphens. The ID "local" is reserved.
              </p>
              {tenantIdError && (
                <p role="alert" className="text-xs text-red-700">{tenantIdError}</p>
              )}
              <div className="flex gap-2">
                <input
                  type="password"
                  value={apiTokenInput}
                  onChange={(event) => setApiTokenInput(event.target.value)}
                  required
                  maxLength={256}
                  placeholder="Custom API token (UUIDv4 or 64+ characters)"
                  className={`${inputClass} min-w-0 font-mono`}
                  aria-label="Custom API token"
                />
                <button
                  type="button"
                  onClick={generateApiToken}
                  className="shrink-0 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  title="Generate a strong random token"
                >
                  Generate
                </button>
              </div>
              <p className="text-xs leading-5 text-slate-500">
                Use a UUIDv4, an existing wsh_ token, or 64+ URL-safe characters with 20 or more distinct characters. The token must differ from the tenant ID; it is stored only as a hash.
              </p>
              <button
                type="submit"
                disabled={!tokenName.trim() || !normalizedTenantId || Boolean(tenantIdError) || !isCustomTokenValid || isCreatingToken}
                className="rounded-lg bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isCreatingToken ? 'Creating…' : 'Create token'}
              </button>
            </form>

            {tokenError && (
              <p role="alert" className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
                {tokenError}
              </p>
            )}

            {revealedToken && (
              <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4">
                <p className="text-sm font-semibold text-amber-900">Copy this token now</p>
                <p className="mt-1 text-xs leading-5 text-amber-800">It is stored as a hash and cannot be viewed again.</p>
                <div className="mt-3 flex gap-2">
                  <input readOnly value={revealedToken} className={`${inputClass} font-mono text-xs`} />
                  <button
                    type="button"
                    onClick={copyToken}
                    className="flex shrink-0 items-center gap-1.5 rounded-lg border border-amber-300 bg-white px-3 text-sm font-semibold text-amber-900 hover:bg-amber-100"
                  >
                    {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                    {copied ? 'Copied' : 'Copy'}
                  </button>
                </div>
                <p className="mt-3 text-xs font-semibold text-amber-900">Tenant ID</p>
                <input readOnly value={testerTenantId} className={`${inputClass} mt-1 font-mono text-xs`} />
              </div>
            )}

            <div className="mt-5 divide-y divide-slate-100">
              {isLoadingTokens ? (
                <p className="py-4 text-sm text-slate-500">Loading tokens…</p>
              ) : tokens.length === 0 ? (
                <p className="py-4 text-sm text-slate-500">No API tokens created yet.</p>
              ) : (
                tokens.map((token) => (
                  <div key={token.id} className="flex items-center justify-between gap-3 py-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-slate-900">{token.name}</p>
                      <p className="mt-0.5 text-xs text-slate-500">
                        Created {new Date(token.createdAt).toLocaleString()}
                        {token.lastUsedAt ? ` · Used ${new Date(token.lastUsedAt).toLocaleString()}` : ' · Not used'}
                      </p>
                      <p className="mt-1 break-all font-mono text-[11px] text-slate-400">Tenant ID: {token.ownerId}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => revokeToken(token.id)}
                      title={`Revoke ${token.name}`}
                      aria-label={`Revoke ${token.name}`}
                      className="rounded-lg p-2 text-slate-400 transition hover:bg-red-50 hover:text-red-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))
              )}
            </div>
            <p className="mt-3 rounded-lg bg-slate-50 p-3 text-xs leading-5 text-slate-500">
              For safety, token creation, listing, and revocation are limited to requests from this computer.
              Keep your token private and send it only over HTTPS.
            </p>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <div className="flex items-center gap-2">
              <Send className="h-5 w-5 text-emerald-700" />
              <h2 className="text-lg font-bold text-slate-900">Test an API message</h2>
            </div>
            <p className="mt-1 text-sm text-slate-500">This sends a real WhatsApp message using the selected API token.</p>

            <form onSubmit={sendTestMessage} className="mt-5 space-y-4">
              <div>
                <label htmlFor="api-test-token" className="mb-1.5 block text-xs font-semibold text-slate-700">Bearer token</label>
                <input
                  id="api-test-token"
                  value={testerToken}
                  onChange={(event) => setTesterToken(event.target.value)}
                  placeholder="Paste or create an API token"
                  className={`${inputClass} font-mono`}
                />
              </div>

              <div>
                <label htmlFor="api-test-tenant" className="mb-1.5 block text-xs font-semibold text-slate-700">Tenant ID</label>
                <input
                  id="api-test-tenant"
                  value={testerTenantId}
                  onChange={(event) => setTesterTenantId(event.target.value)}
                  placeholder="Tenant ID returned when creating the token"
                  className={`${inputClass} font-mono`}
                />
              </div>

              <div>
                <label htmlFor="api-test-to" className="mb-1.5 block text-xs font-semibold text-slate-700">Recipient phone or chat JID</label>
                <input
                  id="api-test-to"
                  list="api-test-recipients"
                  value={recipient}
                  onChange={(event) => setRecipient(event.target.value)}
                  placeholder="919876543210"
                  className={inputClass}
                />
                <datalist id="api-test-recipients">
                  {conversations.map((conversation) => (
                    <option
                      key={conversation.id}
                      value={conversation.phoneNumber || conversation.id}
                      label={`${conversation.name}${conversation.isGroup ? ' (group)' : ''}`}
                    />
                  ))}
                </datalist>
              </div>

              <div>
                <span className="mb-1.5 block text-xs font-semibold text-slate-700">Message type</span>
                <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-7">
                  {messageTypes.map((type) => (
                    <button
                      key={type.id}
                      type="button"
                      onClick={() => {
                        setMessageType(type.id);
                        setAttachment(null);
                      }}
                      className={`flex flex-col items-center gap-1 rounded-lg border px-1.5 py-2 text-[11px] font-medium transition ${
                        messageType === type.id
                          ? 'border-emerald-600 bg-emerald-50 text-emerald-800'
                          : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      {type.icon}
                      {type.label}
                    </button>
                  ))}
                </div>
              </div>

              {requiresAttachment && (
                <div>
                  <label htmlFor="api-test-file" className="mb-1.5 block text-xs font-semibold text-slate-700">File</label>
                  <input
                    id="api-test-file"
                    type="file"
                    onChange={(event) => handleAttachment(event.target.files?.[0])}
                    className="block w-full rounded-lg border border-slate-200 bg-white text-sm text-slate-600 file:mr-3 file:border-0 file:bg-slate-100 file:px-3 file:py-2.5 file:text-xs file:font-semibold"
                  />
                  {attachment && <p className="mt-1 text-xs text-emerald-700">Ready: {attachment.fileName}</p>}
                  <p className="mt-1 text-xs text-slate-500">Maximum file size: 14 MB.</p>
                </div>
              )}

              {messageType === 'location' && (
                <div className="grid gap-3 sm:grid-cols-2">
                  <input value={latitude} onChange={(event) => setLatitude(event.target.value)} placeholder="Latitude" type="number" step="any" className={inputClass} />
                  <input value={longitude} onChange={(event) => setLongitude(event.target.value)} placeholder="Longitude" type="number" step="any" className={inputClass} />
                  <input value={locationName} onChange={(event) => setLocationName(event.target.value)} placeholder="Place name (optional)" className={inputClass} />
                  <input value={locationAddress} onChange={(event) => setLocationAddress(event.target.value)} placeholder="Address (optional)" className={inputClass} />
                </div>
              )}

              {messageType === 'contact' && (
                <div className="grid gap-3 sm:grid-cols-2">
                  <input value={contactName} onChange={(event) => setContactName(event.target.value)} placeholder="Contact name" className={inputClass} />
                  <input value={contactPhone} onChange={(event) => setContactPhone(event.target.value)} placeholder="Contact phone" className={inputClass} />
                </div>
              )}

              {messageType !== 'contact' && (
                <div>
                  <label htmlFor="api-test-message" className="mb-1.5 block text-xs font-semibold text-slate-700">
                    {messageType === 'text' ? 'Message' : 'Caption (optional)'}
                  </label>
                  <textarea
                    id="api-test-message"
                    value={messageText}
                    onChange={(event) => setMessageText(event.target.value)}
                    rows={3}
                    placeholder={messageType === 'text' ? 'Write your message' : 'Add a caption'}
                    className={`${inputClass} resize-y`}
                  />
                </div>
              )}

              <button
                type="submit"
                disabled={!canSend || isSendingTest}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-700 px-4 py-3 text-sm font-semibold text-white transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Send className="h-4 w-4" />
                {isSendingTest ? 'Sending…' : 'Send live WhatsApp message'}
              </button>
            </form>

            {testResult && (
              <div className="mt-4">
                <div className="mb-1 flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-700">Response</span>
                  {testStatus !== null && (
                    <span className={`text-xs font-semibold ${testStatus >= 200 && testStatus < 300 ? 'text-emerald-700' : 'text-red-700'}`}>
                      HTTP {testStatus}
                    </span>
                  )}
                </div>
                <pre className="max-h-64 overflow-auto rounded-lg bg-slate-950 p-3 text-xs leading-5 text-emerald-100">{testResult}</pre>
              </div>
            )}
          </section>
        </div>

        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <div className="flex items-center gap-2">
            <FileText className="h-5 w-5 text-emerald-700" />
            <h2 className="text-lg font-bold text-slate-900">Endpoint &amp; examples</h2>
          </div>
          <div className="mt-4 grid gap-5 lg:grid-cols-2">
            <div>
              <p className="text-sm font-semibold text-slate-800">POST /api/v1/messages/send</p>
              <p className="mt-1 text-sm leading-6 text-slate-500">
                Include the bearer token and its matching tenant ID (the token&apos;s <code className="rounded bg-slate-100 px-1 py-0.5 text-xs">ownerId</code>).
                The recipient can be an international phone number (digits with country code) or a WhatsApp JID.
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                {messageTypes.map((type) => (
                  <span key={type.id} className="rounded-full bg-slate-100 px-2.5 py-1 text-xs text-slate-600">{type.label}</span>
                ))}
              </div>
            </div>
            <pre className="overflow-auto rounded-xl bg-slate-950 p-4 text-xs leading-5 text-emerald-100">{apiExample}</pre>
          </div>
          <details className="mt-4 rounded-lg border border-slate-200 p-3">
            <summary className="cursor-pointer text-sm font-semibold text-slate-700">Payload reference</summary>
            <pre className="mt-3 overflow-auto rounded-lg bg-slate-50 p-3 text-xs leading-5 text-slate-700">{`Text:
{ "to": "919876543210", "messageType": "text", "content": "Hello" }

Image / audio / video / document:
{ "to": "919876543210", "messageType": "document", "content": "Optional caption",
  "attachment": { "fileName": "report.pdf", "mimeType": "application/pdf", "dataBase64": "data:application/pdf;base64,..." } }

Location:
{ "to": "919876543210", "messageType": "location",
  "location": { "latitude": 19.076, "longitude": 72.8777, "name": "Mumbai", "address": "India" } }

Contact:
{ "to": "919876543210", "messageType": "contact",
  "contact": { "name": "Asha", "phone": "+919876543210" } }`}</pre>
          </details>
        </section>
      </div>
    </main>
  );
};

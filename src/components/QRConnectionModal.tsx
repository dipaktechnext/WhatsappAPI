import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  X,
  QrCode,
  RefreshCw,
  Smartphone,
  ShieldCheck,
  Wifi,
  Phone,
  Copy,
  Check,
} from 'lucide-react';
import {
  apiFetch,
  getTenantApiSession,
  safeFetchJson,
  setTenantApiSession,
  TenantApiSession,
} from '../utils/api';

interface QRConnectionStatus {
  isConnected: boolean;
  connectionState?: string;
  qrDataUrl?: string | null;
  pairingCode?: string | null;
  error?: string | null;
}

interface QRConnectionModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSessionChange: () => Promise<void>;
  onPairSuccess: () => void;
}

export const QRConnectionModal: React.FC<QRConnectionModalProps> = ({
  isOpen,
  onClose,
  onSessionChange,
  onPairSuccess,
}) => {
  const [tab, setTab] = useState<'qr' | 'code'>('qr');
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [connectionState, setConnectionState] = useState<string>('disconnected');
  const [pairingCode, setPairingCode] = useState<string | null>(null);
  const [phoneNumberInput, setPhoneNumberInput] = useState<string>('');
  const [displayNameInput, setDisplayNameInput] = useState<string>('');
  const [isRequestingCode, setIsRequestingCode] = useState<boolean>(false);
  const [pairingError, setPairingError] = useState<string | null>(null);
  const [hasCopiedCode, setHasCopiedCode] = useState<boolean>(false);
  const [isRefreshingQR, setIsRefreshingQR] = useState<boolean>(false);
  const [tenantIdInput, setTenantIdInput] = useState(() => getTenantApiSession()?.tenantId || '');
  const [apiTokenInput, setApiTokenInput] = useState(() => getTenantApiSession()?.apiToken || '');
  const [activeTenantSession, setActiveTenantSession] = useState<TenantApiSession | null>(null);
  const [isValidatingTenant, setIsValidatingTenant] = useState(false);

  const onPairSuccessRef = useRef(onPairSuccess);
  const onCloseRef = useRef(onClose);
  const handledSuccessRef = useRef(false);

  useEffect(() => {
    onPairSuccessRef.current = onPairSuccess;
    onCloseRef.current = onClose;
  }, [onPairSuccess, onClose]);

  useEffect(() => {
    if (isOpen) {
      handledSuccessRef.current = false;
      setActiveTenantSession(null);
      setTab('qr');
      setQrDataUrl(null);
      setPairingCode(null);
      setConnectionState('disconnected');
      setPairingError(null);
      const savedSession = getTenantApiSession();
      setTenantIdInput(savedSession?.tenantId || '');
      setApiTokenInput(savedSession?.apiToken || '');
    }
  }, [isOpen]);

  const handleSelectTenantSession = async (event: React.FormEvent) => {
    event.preventDefault();
    const session = {
      tenantId: tenantIdInput.trim(),
      apiToken: apiTokenInput.trim(),
    };
    if (!session.tenantId || !session.apiToken) {
      setPairingError('Enter both the tenant ID and its matching API token.');
      return;
    }

    setIsValidatingTenant(true);
    setPairingError(null);
    try {
      let validation = await safeFetchJson<{
        ownerId?: string;
        error?: string;
      }>('/api/v1/status', undefined, session);

      if (!validation.ok && validation.status === 401 && validation.data?.error === 'Invalid or revoked API token.') {
        const registration = await safeFetchJson<{ error?: string }>(
          '/api/tenant/register',
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              tenantId: session.tenantId,
              apiToken: session.apiToken,
            }),
          },
          session
        );
        if (!registration.ok) {
          setPairingError(registration.data?.error || `Could not register this tenant (HTTP ${registration.status}).`);
          return;
        }

        validation = await safeFetchJson<{
          ownerId?: string;
          error?: string;
        }>('/api/v1/status', undefined, session);
      }

      if (!validation.ok || !validation.data) {
        setPairingError(
          validation.data?.error || `Could not validate tenant credentials (HTTP ${validation.status}).`
        );
        return;
      }
      if (validation.data.ownerId && validation.data.ownerId !== session.tenantId) {
        setPairingError('The tenant ID does not match the owner of this API token.');
        return;
      }

      setTenantApiSession(session);
      setQrDataUrl(null);
      setPairingCode(null);
      setConnectionState('connecting');
      setActiveTenantSession(session);
      await onSessionChange();
    } catch (error) {
      setPairingError(error instanceof Error ? error.message : 'Could not select this tenant session.');
    } finally {
      setIsValidatingTenant(false);
    }
  };

  const applyQRStatus = useCallback((data: QRConnectionStatus | null) => {
    if (!data) return;

    if (data.isConnected) {
      if (!handledSuccessRef.current) {
        handledSuccessRef.current = true;
        onPairSuccessRef.current();
        onCloseRef.current();
      }
      return;
    }

    if (data.connectionState) {
      setConnectionState(data.connectionState);
    }

    if (data.qrDataUrl) {
      setQrDataUrl(data.qrDataUrl);
      setPairingError(null);
    } else {
      setQrDataUrl(null);
    }

    setPairingCode(data.pairingCode || null);
    setPairingError(data.error || null);
  }, []);

  const fetchQR = useCallback(async (forceRefresh = false): Promise<void> => {
    if (!activeTenantSession) return;
    try {
      if (forceRefresh) setIsRefreshingQR(true);
      const url = forceRefresh ? '/api/auth/qr?refresh=true' : '/api/auth/qr';
      const { data } = await safeFetchJson<QRConnectionStatus>(url);
      if (!data) {
        if (forceRefresh) {
          setPairingError('Unable to refresh the QR code. Check your connection and try again.');
        }
        return;
      }

      applyQRStatus(data);
    } finally {
      if (forceRefresh) setIsRefreshingQR(false);
    }
  }, [activeTenantSession, applyQRStatus]);

  useEffect(() => {
    if (!isOpen || !activeTenantSession) return;

    const controller = new AbortController();
    const readStatusStream = async () => {
      try {
        const response = await apiFetch('/api/auth/qr/stream', {
          signal: controller.signal,
        }, activeTenantSession);
        if (!response.ok) {
          const responseText = await response.text();
          let message = `Live QR stream failed (HTTP ${response.status}).`;
          try {
            const responseData = JSON.parse(responseText);
            if (responseData.error) message = responseData.error;
          } catch {
            if (responseText) message = responseText;
          }
          setPairingError(message);
          return;
        }

        if (!response.body) {
          throw new Error('The server did not provide a QR status stream.');
        }

        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';
        while (!controller.signal.aborted) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });

          let separator = /\r?\n\r?\n/.exec(buffer);
          while (separator) {
            const frame = buffer.slice(0, separator.index);
            buffer = buffer.slice(separator.index + separator[0].length);
            const data = frame
              .split(/\r?\n/)
              .filter((line) => line.startsWith('data:'))
              .map((line) => line.slice(5).trim())
              .join('\n');
            if (data) {
              applyQRStatus(JSON.parse(data) as QRConnectionStatus);
            }
            separator = /\r?\n\r?\n/.exec(buffer);
          }
        }

        if (!controller.signal.aborted) {
          setPairingError('The live QR status stream ended. Close and reopen the dialog to retry.');
        }
      } catch (error) {
        if (!controller.signal.aborted) {
          setPairingError(error instanceof Error ? error.message : 'Could not read QR status updates.');
        }
      }
    };
    void readStatusStream();

    return () => {
      controller.abort();
    };
  }, [isOpen, activeTenantSession, applyQRStatus]);

  // Request Real 8-digit WhatsApp Pairing Code
  const handleRequestPairingCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTenantSession) {
      setPairingError('Select a tenant session before requesting a pairing code.');
      return;
    }
    if (!phoneNumberInput.trim()) return;

    setIsRequestingCode(true);
    setPairingError(null);
    setPairingCode(null);

    try {
      const { ok, data } = await safeFetchJson('/api/auth/pairing-code', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phoneNumber: phoneNumberInput.trim(),
          displayName: displayNameInput.trim() || undefined,
        }),
      });
      if (ok && data?.success && data.pairingCode) {
        setPairingCode(data.pairingCode);
      } else {
        setPairingError(
          data?.error || 'Failed to generate pairing code. Ensure you included the country code.'
        );
      }
    } finally {
      setIsRequestingCode(false);
    }
  };

  const handleCopyCode = () => {
    if (!pairingCode) return;
    navigator.clipboard.writeText(pairingCode.replace('-', ''));
    setHasCopiedCode(true);
    setTimeout(() => setHasCopiedCode(false), 2000);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs">
      <div className="relative w-full max-w-xl max-h-[calc(100vh-2rem)] bg-white rounded-3xl shadow-2xl border border-gray-100 overflow-y-auto flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 bg-[#008069] text-white">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-white/15 flex items-center justify-center">
              <QrCode className="w-5 h-5 text-emerald-100" />
            </div>
            <div>
              <h2 className="text-base font-bold leading-tight">Link your WhatsApp Account</h2>
              <p className="text-xs text-emerald-100/90">Multi-Device Companion Connection</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-emerald-100 hover:text-white p-1 rounded-md hover:bg-emerald-600/40 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form
          onSubmit={handleSelectTenantSession}
          className="grid grid-cols-1 sm:grid-cols-[1fr_1.4fr_auto] items-end gap-3 px-6 py-4 border-b border-gray-200 bg-emerald-50/60"
        >
          <label className="block">
            <span className="text-[11px] font-semibold text-gray-700">Tenant ID</span>
            <input
              type="text"
              value={tenantIdInput}
              disabled={isValidatingTenant}
              onChange={(event) => {
                setTenantIdInput(event.target.value);
                setActiveTenantSession(null);
                setQrDataUrl(null);
                setPairingCode(null);
                setConnectionState('disconnected');
                setPairingError(null);
              }}
              autoComplete="username"
              placeholder="Your tenant / owner ID"
              className="mt-1 w-full min-w-0 px-3 py-2 border border-gray-300 rounded-lg text-xs text-gray-900 focus:outline-hidden focus:ring-2 focus:ring-[#008069]/30 focus:border-[#008069]"
            />
          </label>
          <label className="block">
            <span className="text-[11px] font-semibold text-gray-700">Matching API token</span>
            <input
              type="password"
              value={apiTokenInput}
              disabled={isValidatingTenant}
              onChange={(event) => {
                setApiTokenInput(event.target.value);
                setActiveTenantSession(null);
                setQrDataUrl(null);
                setPairingCode(null);
                setConnectionState('disconnected');
                setPairingError(null);
              }}
              autoComplete="current-password"
              placeholder="Paste the API token for this tenant"
              className="mt-1 w-full min-w-0 px-3 py-2 border border-gray-300 rounded-lg text-xs text-gray-900 focus:outline-hidden focus:ring-2 focus:ring-[#008069]/30 focus:border-[#008069]"
            />
          </label>
          <button
            type="submit"
            disabled={isValidatingTenant || !tenantIdInput.trim() || !apiTokenInput.trim()}
            className="px-3 py-2 bg-[#008069] hover:bg-[#00705c] disabled:bg-gray-300 text-white text-xs font-semibold rounded-lg whitespace-nowrap transition-colors"
          >
            {isValidatingTenant ? 'Validating...' : 'Use Tenant'}
          </button>
          <p className="sm:col-span-3 text-[11px] text-gray-600">
            First use registers this unique tenant ID and API token. Use a UUIDv4, an existing wsh_ token, or 30+ URL-safe characters with at least 20 distinct characters; it must differ from the tenant ID.
            {activeTenantSession && (
              <span className="ml-1 font-semibold text-emerald-800">
                Active tenant: {activeTenantSession.tenantId}
              </span>
            )}
          </p>
          {pairingError && (
            <div role="alert" className="sm:col-span-3 rounded-lg border border-red-200 bg-red-50 p-2.5 text-xs text-red-700">
              {pairingError}
            </div>
          )}
        </form>

        {/* Tab Switch */}
        <div className="flex border-b border-gray-200 bg-gray-50/80 px-6 pt-3 gap-4 text-xs font-semibold">
          <button
            type="button"
            disabled={!activeTenantSession}
            onClick={() => {
              setTab('qr');
              setPairingError(null);
            }}
            className={`pb-2.5 flex items-center gap-2 cursor-pointer border-b-2 transition-colors ${
              tab === 'qr'
                ? 'border-[#008069] text-[#008069]'
                : 'border-transparent text-gray-500 hover:text-gray-800'
            } disabled:opacity-40 disabled:cursor-not-allowed`}
          >
            <QrCode className="w-4 h-4" />
            <span>Scan QR Code (Camera)</span>
          </button>
          <button
            type="button"
            disabled={!activeTenantSession}
            onClick={() => {
              setTab('code');
              setPairingError(null);
            }}
            className={`pb-2.5 flex items-center gap-2 cursor-pointer border-b-2 transition-colors ${
              tab === 'code'
                ? 'border-[#008069] text-[#008069]'
                : 'border-transparent text-gray-500 hover:text-gray-800'
            } disabled:opacity-40 disabled:cursor-not-allowed`}
          >
            <Phone className="w-4 h-4" />
            <span>Link with Phone Number</span>
          </button>
        </div>

        {/* Tab Content */}
        <div className="p-6">
          {!activeTenantSession ? (
            <div className="py-8 text-center text-sm text-gray-600">
              Enter the tenant ID and its matching API token above to load that tenant's WhatsApp session.
            </div>
          ) : tab === 'qr' ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
              {/* Instructions */}
              <div className="space-y-3.5">
                <h3 className="text-sm font-bold text-gray-900 flex items-center gap-2">
                  <Smartphone className="w-4 h-4 text-[#008069]" />
                  To link your WhatsApp:
                </h3>

                <ol className="space-y-2.5 text-xs text-gray-600">
                  <li className="flex items-start gap-2.5">
                    <span className="w-5 h-5 rounded-full bg-emerald-100 text-[#008069] font-bold flex items-center justify-center shrink-0 text-[11px]">
                      1
                    </span>
                    <span>
                      Open <strong>WhatsApp</strong> on your phone.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="w-5 h-5 rounded-full bg-emerald-100 text-[#008069] font-bold flex items-center justify-center shrink-0 text-[11px]">
                      2
                    </span>
                    <span>
                      Tap <strong>Settings</strong> (iPhone) or <strong>Menu ⋮</strong> (Android) &gt;{' '}
                      <strong>Linked Devices</strong>.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="w-5 h-5 rounded-full bg-emerald-100 text-[#008069] font-bold flex items-center justify-center shrink-0 text-[11px]">
                      3
                    </span>
                    <span>
                      Tap <strong>Link a Device</strong>.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="w-5 h-5 rounded-full bg-emerald-100 text-[#008069] font-bold flex items-center justify-center shrink-0 text-[11px]">
                      4
                    </span>
                    <span>Point your phone camera at this QR code.</span>
                  </li>
                </ol>

                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() => setTab('code')}
                    className="text-xs font-semibold text-[#008069] hover:underline flex items-center gap-1 cursor-pointer"
                  >
                    <span>Link with phone number instead &rarr;</span>
                  </button>
                </div>
              </div>

              {/* QR Code Container (Clean QR with NO center logo overlay) */}
              <div className="flex flex-col items-center justify-center p-4 bg-gray-50 rounded-2xl border border-gray-200">
                <div className="p-2.5 bg-white rounded-2xl shadow-md border border-gray-200">
                  {qrDataUrl ? (
                    <img
                      src={qrDataUrl}
                      alt="WhatsApp Web QR Code"
                      className="w-[220px] h-[220px] object-contain block"
                    />
                  ) : connectionState === 'reconnecting' ? (
                    <div className="w-[220px] h-[220px] flex flex-col items-center justify-center text-[#008069] gap-2.5 px-4 text-center">
                      <RefreshCw className="w-8 h-8 animate-spin" />
                      <span className="text-xs font-semibold">Completing handshake...</span>
                      <span className="text-[11px] text-gray-500">
                        Synchronizing your WhatsApp session
                      </span>
                    </div>
                  ) : (
                    <div className="w-[220px] h-[220px] flex flex-col items-center justify-center text-gray-400 gap-2 px-4 text-center">
                      <RefreshCw className="w-8 h-8 animate-spin text-[#008069]" />
                      <span className="text-xs font-medium text-gray-600">
                        Connecting to WhatsApp servers...
                      </span>
                    </div>
                  )}
                </div>

                <div className="mt-3 flex items-center justify-between w-full max-w-[220px] text-xs text-gray-500">
                  <span className="flex items-center gap-1">
                    <Wifi className="w-3.5 h-3.5 text-[#008069]" />
                    <span>Live Pairing QR</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => fetchQR(true)}
                    disabled={isRefreshingQR || !activeTenantSession}
                    className="text-[#008069] hover:underline font-semibold flex items-center gap-1 cursor-pointer disabled:opacity-50"
                  >
                    <RefreshCw className={`w-3 h-3 ${isRefreshingQR ? 'animate-spin' : ''}`} />
                    New QR
                  </button>
                </div>
              </div>
            </div>
          ) : (
            /* Phone Number Pairing Code Tab */
            <form onSubmit={handleRequestPairingCode} className="space-y-4">
              <div className="space-y-1">
                <h3 className="text-sm font-bold text-gray-900">Link with your Phone Number</h3>
                <p className="text-xs text-gray-500 leading-relaxed">
                  Enter your full phone number including country code (e.g. <strong>+1 555 123 4567</strong> or{' '}
                  <strong>+91 98765 43210</strong>) to receive an official 8-character WhatsApp pairing code.
                </p>
              </div>

              <div className="space-y-2.5">
                <div>
                  <label className="text-[11px] font-semibold text-gray-700 block mb-1">
                    Phone Number (with Country Code):
                  </label>
                  <input
                    type="tel"
                    value={phoneNumberInput}
                    onChange={(e) => setPhoneNumberInput(e.target.value)}
                    placeholder="+1 555 123 4567"
                    className="w-full px-3 py-2 border border-gray-300 rounded-xl text-xs font-mono text-gray-900 focus:outline-hidden focus:ring-2 focus:ring-[#008069]/30 focus:border-[#008069]"
                  />
                </div>

                <div>
                  <label className="text-[11px] font-semibold text-gray-700 block mb-1">
                    Account / Device Label (Optional):
                  </label>
                  <input
                    type="text"
                    value={displayNameInput}
                    onChange={(e) => setDisplayNameInput(e.target.value)}
                    placeholder="e.g. Work Phone or Primary WhatsApp"
                    className="w-full px-3 py-2 border border-gray-300 rounded-xl text-xs text-gray-900 focus:outline-hidden focus:ring-2 focus:ring-[#008069]/30 focus:border-[#008069]"
                  />
                </div>
              </div>

              <div className="pt-1">
                <button
                  type="submit"
                  disabled={!activeTenantSession || isRequestingCode || !phoneNumberInput.trim()}
                  className="w-full px-4 py-2.5 bg-[#008069] hover:bg-[#00705c] disabled:bg-gray-300 text-white text-xs font-semibold rounded-xl flex items-center justify-center gap-2 transition-colors cursor-pointer shadow-xs"
                >
                  {isRequestingCode ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      <span>Requesting Official WhatsApp Code...</span>
                    </>
                  ) : (
                    <>
                      <Smartphone className="w-4 h-4" />
                      <span>Get 8-Character Pairing Code</span>
                    </>
                  )}
                </button>
              </div>

              {pairingCode && (
                <div className="p-4 bg-emerald-50 border border-emerald-300 rounded-2xl text-center space-y-3">
                  <p className="text-xs font-medium text-emerald-900">
                    Open WhatsApp on your phone &gt; <strong>Linked Devices</strong> &gt;{' '}
                    <strong>Link a Device</strong> &gt;{' '}
                    <strong>Link with phone number instead</strong> and enter:
                  </p>
                  <div className="flex items-center justify-center gap-3">
                    <span className="font-mono text-2xl font-bold tracking-widest text-[#008069] bg-white px-5 py-2 rounded-xl border border-emerald-300 shadow-xs select-all">
                      {pairingCode}
                    </span>
                    <button
                      type="button"
                      onClick={handleCopyCode}
                      className="p-2.5 bg-white border border-emerald-300 hover:bg-emerald-100 rounded-xl text-[#008069] transition-colors cursor-pointer"
                      title="Copy Pairing Code"
                    >
                      {hasCopiedCode ? (
                        <Check className="w-5 h-5 text-emerald-600" />
                      ) : (
                        <Copy className="w-5 h-5" />
                      )}
                    </button>
                  </div>
                  <div className="flex items-center justify-center gap-1.5 text-[11px] text-emerald-700">
                    <RefreshCw className="w-3 h-3 animate-spin" />
                    <span>Waiting for confirmation on your phone...</span>
                  </div>
                </div>
              )}
            </form>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 bg-gray-50 border-t border-gray-100 flex items-center justify-between text-xs text-gray-500">
          <div className="flex items-center gap-1.5 text-gray-600">
            <ShieldCheck className="w-4 h-4 text-[#008069]" />
            <span>Encrypted with WhatsApp Multi-Device Protocol</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 bg-gray-200 hover:bg-gray-300 text-gray-700 font-semibold rounded-lg transition-colors cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};

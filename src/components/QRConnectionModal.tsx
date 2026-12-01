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
  AlertCircle,
} from 'lucide-react';
import { resolveApiUrl, safeFetchJson } from '../utils/api';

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
  isConnected: boolean;
  onPairSuccess: () => void;
}

export const QRConnectionModal: React.FC<QRConnectionModalProps> = ({
  isOpen,
  onClose,
  isConnected,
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

  const onPairSuccessRef = useRef(onPairSuccess);
  const onCloseRef = useRef(onClose);
  const handledSuccessRef = useRef(false);

  useEffect(() => {
    onPairSuccessRef.current = onPairSuccess;
    onCloseRef.current = onClose;
  }, [onPairSuccess, onClose]);

  useEffect(() => {
    if (isOpen && !isConnected) {
      handledSuccessRef.current = false;
    }
  }, [isOpen, isConnected]);

  // Close modal cleanly if parent status poll detects connection first
  useEffect(() => {
    if (isOpen && isConnected && !handledSuccessRef.current) {
      handledSuccessRef.current = true;
      onPairSuccessRef.current();
      onCloseRef.current();
    }
  }, [isOpen, isConnected]);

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
    } else if (data.connectionState === 'reconnecting') {
      setQrDataUrl(null);
    }

    if (data.pairingCode) {
      setPairingCode(data.pairingCode);
    }
    setPairingError(data.error || null);
  }, []);

  const fetchQR = useCallback(async (forceRefresh = false): Promise<void> => {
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
  }, [applyQRStatus]);

  useEffect(() => {
    if (!isOpen || isConnected) return;

    const stream = new EventSource(resolveApiUrl('/api/auth/qr/stream'));
    stream.onmessage = (event) => {
      try {
        applyQRStatus(JSON.parse(event.data) as QRConnectionStatus);
      } catch {
        setPairingError('Received an invalid QR status from the server.');
      }
    };
    stream.onerror = () => {
      stream.close();
      setPairingError('Live QR updates disconnected. Close and reopen this dialog to try again.');
    };

    return () => {
      stream.close();
    };
  }, [isOpen, isConnected, applyQRStatus]);

  // Request Real 8-digit WhatsApp Pairing Code
  const handleRequestPairingCode = async (e: React.FormEvent) => {
    e.preventDefault();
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
      <div className="relative w-full max-w-xl bg-white rounded-3xl shadow-2xl border border-gray-100 overflow-hidden flex flex-col">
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

        {/* Tab Switch */}
        <div className="flex border-b border-gray-200 bg-gray-50/80 px-6 pt-3 gap-4 text-xs font-semibold">
          <button
            type="button"
            onClick={() => {
              setTab('qr');
              setPairingError(null);
            }}
            className={`pb-2.5 flex items-center gap-2 cursor-pointer border-b-2 transition-colors ${
              tab === 'qr'
                ? 'border-[#008069] text-[#008069]'
                : 'border-transparent text-gray-500 hover:text-gray-800'
            }`}
          >
            <QrCode className="w-4 h-4" />
            <span>Scan QR Code (Camera)</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('code');
              setPairingError(null);
            }}
            className={`pb-2.5 flex items-center gap-2 cursor-pointer border-b-2 transition-colors ${
              tab === 'code'
                ? 'border-[#008069] text-[#008069]'
                : 'border-transparent text-gray-500 hover:text-gray-800'
            }`}
          >
            <Phone className="w-4 h-4" />
            <span>Link with Phone Number</span>
          </button>
        </div>

        {/* Tab Content */}
        <div className="p-6">
          {tab === 'qr' ? (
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
                    disabled={isRefreshingQR}
                    className="text-[#008069] hover:underline font-semibold flex items-center gap-1 cursor-pointer disabled:opacity-50"
                  >
                    <RefreshCw className={`w-3 h-3 ${isRefreshingQR ? 'animate-spin' : ''}`} />
                    New QR
                  </button>
                </div>
              </div>
              {pairingError && (
                <div role="alert" className="md:col-span-2 mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">
                  {pairingError}
                </div>
              )}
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
                  disabled={isRequestingCode || !phoneNumberInput.trim()}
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

              {pairingError && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700 flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{pairingError}</span>
                </div>
              )}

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

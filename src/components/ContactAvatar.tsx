import React, { useState, useEffect } from 'react';
import { Users, User } from 'lucide-react';
import { apiFetch, getTenantApiSession } from '../utils/api';

interface ContactAvatarProps {
  jid?: string;
  name?: string;
  phoneNumber?: string;
  avatarUrl?: string;
  isGroup?: boolean;
  isConnected?: boolean;
  size?: 'sm' | 'md' | 'lg';
  onlineStatus?: string;
}

const AVATAR_TONES = [
  'bg-emerald-100 text-emerald-800 border-emerald-200',
  'bg-teal-100 text-teal-800 border-teal-200',
  'bg-sky-100 text-sky-800 border-sky-200',
  'bg-slate-200 text-slate-700 border-slate-300',
  'bg-amber-100 text-amber-800 border-amber-200',
];

function getInitials(name?: string, phoneNumber?: string): string {
  const cleanName = (name || '').trim();
  if (cleanName && !/^[+\d\s()-]+$/.test(cleanName)) {
    const parts = cleanName.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) {
      return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
    }
    return cleanName.slice(0, 2).toUpperCase();
  }
  const digits = (phoneNumber || cleanName).replace(/\D/g, '');
  if (digits.length >= 2) {
    return digits.slice(-2);
  }
  return '';
}

function getToneClass(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash << 5) - hash + seed.charCodeAt(i);
    hash |= 0;
  }
  return AVATAR_TONES[Math.abs(hash) % AVATAR_TONES.length];
}

export const ContactAvatar: React.FC<ContactAvatarProps> = ({
  jid,
  name,
  phoneNumber,
  avatarUrl,
  isGroup = false,
  isConnected = false,
  size = 'md',
  onlineStatus,
}) => {
  const [imgError, setImgError] = useState(false);
  const [imageSrc, setImageSrc] = useState('');
  const tenantSession = getTenantApiSession();

  // Resolve real avatar source: explicit server-cached URL or live backend proxy endpoint
  const avatarSource =
    avatarUrl && !avatarUrl.includes('images.unsplash.com')
      ? avatarUrl
      : jid && isConnected && !jid.startsWith('chat_')
      ? `/api/avatar/${encodeURIComponent(jid)}`
      : '';

  useEffect(() => {
    let cancelled = false;
    let objectUrl: string | null = null;
    const controller = new AbortController();
    setImgError(false);
    setImageSrc('');

    if (!avatarSource) return;
    if (!avatarSource.startsWith('/api/')) {
      setImageSrc(avatarSource);
      return;
    }

    const loadAvatar = async () => {
      try {
        const response = await apiFetch(avatarSource, { signal: controller.signal });
        if (!response.ok) {
          throw new Error(`Avatar request failed with HTTP ${response.status}.`);
        }
        const imageBlob = await response.blob();
        if (cancelled) return;
        objectUrl = URL.createObjectURL(imageBlob);
        setImageSrc(objectUrl);
      } catch (error) {
        if (!cancelled) {
          console.error('Could not load contact avatar:', error);
          setImgError(true);
        }
      }
    };
    void loadAvatar();

    return () => {
      cancelled = true;
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [avatarSource, tenantSession?.tenantId, tenantSession?.apiToken]);

  const sizeClasses =
    size === 'sm'
      ? 'w-8 h-8 text-xs'
      : size === 'lg'
      ? 'w-12 h-12 text-sm'
      : 'w-10 h-10 text-xs';

  const iconSizeClass = size === 'sm' ? 'w-4 h-4' : size === 'lg' ? 'w-5 h-5' : 'w-4 h-4';
  const initials = getInitials(name, phoneNumber);
  const toneClass = getToneClass(jid || name || phoneNumber || 'wa');

  return (
    <div className="relative shrink-0 select-none">
      {imageSrc && !imgError ? (
        <img
          src={imageSrc}
          alt={name || phoneNumber || 'WhatsApp Contact'}
          referrerPolicy="no-referrer"
          loading="lazy"
          onError={() => setImgError(true)}
          className={`${sizeClasses} rounded-full object-cover border border-slate-200 bg-slate-100 block`}
        />
      ) : (
        <div
          className={`${sizeClasses} rounded-full border flex items-center justify-center font-semibold ${
            isGroup ? 'bg-slate-200 text-slate-700 border-slate-300' : toneClass
          }`}
          aria-label={name || phoneNumber || 'Contact Avatar'}
        >
          {isGroup ? (
            <Users className={iconSizeClass} />
          ) : initials ? (
            <span className="tracking-tight">{initials}</span>
          ) : (
            <User className={iconSizeClass} />
          )}
        </div>
      )}

      {!isGroup && onlineStatus === 'online' && (
        <span
          className="absolute bottom-0 right-0 w-2.5 h-2.5 bg-emerald-500 border-2 border-white rounded-full"
          title="Online on WhatsApp"
        />
      )}
    </div>
  );
};

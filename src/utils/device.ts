const DEVICE_ID_KEY = 'mm_device_id';

export type DeviceKind = 'desktop' | 'mobile' | 'tablet' | 'unknown';

export interface DeviceSummary {
  name: string;
  detail: string;
  kind: DeviceKind;
}

function detectBrowser(ua: string): string {
  if (/Edg\//.test(ua)) return 'Microsoft Edge';
  if (/OPR\/|Opera/.test(ua)) return 'Opera';
  if (/SamsungBrowser/.test(ua)) return 'Samsung Internet';
  if (/Firefox\//.test(ua)) return 'Firefox';
  if (/Chrome\//.test(ua)) return 'Chrome';
  if (/Safari\//.test(ua)) return 'Safari';
  return 'Web browser';
}

function detectOs(ua: string): string {
  if (/Windows NT/.test(ua)) return 'Windows';
  if (/iPhone|iPad|iPod/.test(ua)) return 'iOS';
  if (/Android/.test(ua)) return 'Android';
  if (/CrOS/.test(ua)) return 'ChromeOS';
  if (/Mac OS X|Macintosh/.test(ua)) return 'macOS';
  if (/Linux/.test(ua)) return 'Linux';
  return 'Unknown OS';
}

function detectKind(ua: string): DeviceKind {
  if (/iPad|Tablet|PlayBook|Silk/.test(ua)) return 'tablet';
  if (/Mobi|iPhone|iPod|Android.*Mobile/.test(ua)) return 'mobile';
  if (/Android/.test(ua)) return 'tablet';
  if (/Windows|Macintosh|Linux|CrOS/.test(ua)) return 'desktop';
  return 'unknown';
}

/** Turns the stored user-agent string into a readable device label for session lists. */
export function describeDevice(userAgent: string | null | undefined): DeviceSummary {
  const ua = (userAgent ?? '').trim();
  if (!ua) {
    return {
      name: 'Unknown device',
      detail: 'Browser details were not recorded for this sign-in.',
      kind: 'unknown',
    };
  }

  const browser = detectBrowser(ua);
  const os = detectOs(ua);
  const kind = detectKind(ua);
  const name = os === 'Unknown OS' ? browser : `${browser} on ${os}`;
  const detail =
    kind === 'mobile'
      ? 'Mobile browser'
      : kind === 'tablet'
        ? 'Tablet browser'
        : kind === 'desktop'
          ? 'Desktop browser'
          : 'Web browser';

  return { name, detail, kind };
}

export function getOrCreateDeviceId(): string {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return 'web_client';
    }
    let id = localStorage.getItem(DEVICE_ID_KEY);
    if (!id) {
      id =
        typeof crypto !== 'undefined' && crypto.randomUUID
          ? crypto.randomUUID()
          : 'dev_' + Math.random().toString(36).substring(2) + Date.now().toString(36);
      localStorage.setItem(DEVICE_ID_KEY, id);
    }
    return id;
  } catch {
    return 'web_client';
  }
}

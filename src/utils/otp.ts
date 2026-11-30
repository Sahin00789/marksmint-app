/** Normalize anything a user types or pastes into a 6-digit OTP value. */
export function sanitizeOtpCode(value: string): string {
  return value.replace(/\D/g, '').slice(0, 6);
}

/**
 * Pull a standalone 6-digit code out of pasted text such as
 * "Your MarksMint code is 123456." Ignoring longer digit runs avoids picking
 * up phone numbers, PIN codes or order references by mistake.
 */
export function extractOtpFromClipboard(text: string): string | null {
  const match = text.match(/(^|\D)(\d{6})(\D|$)/);
  return match?.[2] ?? null;
}

/** Read the clipboard, returning a usable code or null when access is denied. */
export async function readOtpFromClipboard(): Promise<string | null> {
  if (!navigator.clipboard?.readText) return null;
  try {
    return extractOtpFromClipboard(await navigator.clipboard.readText());
  } catch {
    return null;
  }
}

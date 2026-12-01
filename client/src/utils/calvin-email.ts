// Students type only the part of their Calvin email before the @; the
// @calvin.edu is shown after the field and added here.

export const CALVIN_DOMAIN = '@calvin.edu';

/**
 * What to keep in the email field as the student types. If they type or paste
 * a whole Calvin address anyway, the @calvin.edu is dropped, since the field
 * already shows it. Anything else is kept as typed.
 */
export function usernameFromInput(text: string): string {
  const trimmed = text.trim();
  return trimmed.toLowerCase().endsWith(CALVIN_DOMAIN) ? trimmed.slice(0, -CALVIN_DOMAIN.length) : text;
}

/**
 * The full email for what the student typed: trimmed, lower-cased, with
 * @calvin.edu added. Text that already contains an @ (another domain) is
 * returned as it is, so validation can reject it with a clear message.
 */
export function toCalvinEmail(username: string): string {
  const normalized = username.trim().toLowerCase();
  if (!normalized) return '';
  return normalized.includes('@') ? normalized : `${normalized}${CALVIN_DOMAIN}`;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const MIN_PASSWORD = 8;

export const isToken = (value: string): boolean => UUID.test(value);

export function inviteLink(base: string, token: string): string {
  return `${base.replace(/\/+$/, '')}/register?id=${encodeURIComponent(token)}`;
}

export function isLocalAddress(link: string): boolean {
  return /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:|\/|$)/i.test(link);
}

// Scripture helpers for the client. No scripture is generated here — only links and formatting.

/** https://www.biblegateway.com/passage/?search=Psalm%20119%3A105&version=KJV */
export function bibleReadUrl(reference: string, translation = 'KJV'): string {
  return `https://www.biblegateway.com/passage/?search=${encodeURIComponent(reference)}&version=${encodeURIComponent(translation || 'KJV')}`;
}

/** "Thy word…" — Psalm 119:105 (KJV), the form used when copying a verse. */
export function formatVerseForCopy(text: string, reference: string, translation: string): string {
  return `“${text}”\n— ${reference} (${translation})`;
}

/** Today's calendar date in Manila as YYYY-MM-DD, whatever timezone the device is set to. */
export function manilaToday(now = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Manila', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}

/** "Sunday, December 6, 2026" for a YYYY-MM-DD string (no timezone shifting). */
export function longDate(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('en-US', { timeZone: 'UTC', weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
}

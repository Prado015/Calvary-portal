// Scripture helpers shared by the Daily Word feature. Nothing here generates scripture:
// it only validates references, builds "Read Bible" links and works out today's date in Manila.

const BOOKS = [
  'Genesis', 'Exodus', 'Leviticus', 'Numbers', 'Deuteronomy', 'Joshua', 'Judges', 'Ruth', '1 Samuel', '2 Samuel',
  '1 Kings', '2 Kings', '1 Chronicles', '2 Chronicles', 'Ezra', 'Nehemiah', 'Esther', 'Job', 'Psalm', 'Proverbs',
  'Ecclesiastes', 'Song of Solomon', 'Isaiah', 'Jeremiah', 'Lamentations', 'Ezekiel', 'Daniel', 'Hosea', 'Joel', 'Amos',
  'Obadiah', 'Jonah', 'Micah', 'Nahum', 'Habakkuk', 'Zephaniah', 'Haggai', 'Zechariah', 'Malachi',
  'Matthew', 'Mark', 'Luke', 'John', 'Acts', 'Romans', '1 Corinthians', '2 Corinthians', 'Galatians', 'Ephesians',
  'Philippians', 'Colossians', '1 Thessalonians', '2 Thessalonians', '1 Timothy', '2 Timothy', 'Titus', 'Philemon',
  'Hebrews', 'James', '1 Peter', '2 Peter', '1 John', '2 John', '3 John', 'Jude', 'Revelation'
];
const BOOK_LOOKUP = new Map(BOOKS.map((b) => [b.toLowerCase(), b]));
BOOK_LOOKUP.set('psalms', 'Psalm');
BOOK_LOOKUP.set('song of songs', 'Song of Solomon');
BOOK_LOOKUP.set('revelations', 'Revelation');

// Only public-domain translations may have their text stored here. (NIV, ESV, NLT... are licensed — do not paste them in.)
const TRANSLATIONS = ['KJV', 'WEB', 'ASV'];

// "psalm 119:105" / "Psalms 119:105-106" / "1 Cor..." (no abbreviations) -> { reference: 'Psalm 119:105', book, chapter, verseStart, verseEnd } | null
function parseReference(input) {
  const m = /^\s*((?:[123]\s+)?[A-Za-z]+(?:\s+(?:of\s+)?[A-Za-z]+)*)\s+(\d{1,3}):(\d{1,3})(?:\s*[-–]\s*(\d{1,3}))?\s*$/.exec(String(input || ''));
  if (!m) return null;
  const book = BOOK_LOOKUP.get(m[1].replace(/\s+/g, ' ').trim().toLowerCase());
  if (!book) return null;
  const chapter = parseInt(m[2], 10), verseStart = parseInt(m[3], 10), verseEnd = m[4] ? parseInt(m[4], 10) : null;
  if (!chapter || !verseStart || (verseEnd !== null && verseEnd <= verseStart)) return null;
  return { reference: `${book} ${chapter}:${verseStart}${verseEnd ? '-' + verseEnd : ''}`, book, chapter, verseStart, verseEnd };
}

// https://www.biblegateway.com/passage/?search=Psalm%20119%3A105&version=KJV
function readUrl(reference, translation = 'KJV') {
  const version = TRANSLATIONS.includes(translation) ? translation : 'KJV';
  return `https://www.biblegateway.com/passage/?search=${encodeURIComponent(reference)}&version=${encodeURIComponent(version)}`;
}

// Today's calendar date in Asia/Manila as YYYY-MM-DD, independent of the server's own timezone.
function manilaToday(now = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Manila', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}

// 1..366 for a YYYY-MM-DD string
function dayOfYear(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return Math.round((Date.UTC(y, m - 1, d) - Date.UTC(y, 0, 0)) / 86400000);
}

module.exports = { BOOKS, TRANSLATIONS, parseReference, readUrl, manilaToday, dayOfYear };

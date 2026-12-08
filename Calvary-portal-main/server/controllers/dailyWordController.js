const mongoose = require('mongoose');
const DailyVerse = require('../models/DailyVerse');
const DailyWordConfig = require('../models/DailyWordConfig');
const curated = require('../data/dailyVerses');
const { parseReference, readUrl, manilaToday, dayOfYear, TRANSLATIONS } = require('../utils/bible');
const { isIsoDate } = require('../utils/dates');
const { log } = require('../utils/logger');

const bad = (res, message, status = 400) => res.status(status).json({ success: false, message });

// Shown only when nothing is scheduled and the curated list is unavailable.
const FALLBACK = { reference: 'Psalm 119:105', text: 'Thy word is a lamp unto my feet, and a light unto my path.', translation: 'KJV' };

const shape = (v, source) => ({
  reference: v.reference, text: v.text, translation: v.translation,
  devotionalMessage: v.devotionalMessage || '', backgroundImageUrl: v.backgroundImageUrl || '',
  readUrl: readUrl(v.reference, v.translation), source
});

async function getConfig() {
  return (await DailyWordConfig.findOne({ key: 'default' })) || { mode: 'automatic' };
}

// The verse for one date: a published, scheduled entry first; otherwise (automatic mode) the curated list; otherwise the fallback.
async function verseFor(date) {
  const scheduled = await DailyVerse.findOne({ publicationDate: date, status: 'published' }).lean();
  if (scheduled) return shape({ ...scheduled, text: scheduled.verseText }, 'scheduled');
  const cfg = await getConfig();
  if (cfg.mode === 'automatic' && curated.length) {
    const pick = curated[(dayOfYear(date) - 1) % curated.length];
    return shape({ ...pick, translation: 'KJV' }, 'curated');
  }
  return shape(FALLBACK, 'fallback');
}

// GET /api/daily-word/today — same verse for every ministry, every signed-in user.
exports.getToday = async (req, res) => {
  const date = manilaToday();
  try {
    res.set('Cache-Control', 'private, max-age=300');
    res.json({ success: true, date, data: await verseFor(date) });
  } catch (err) {
    // The card must keep working even if the database hiccups.
    console.error('Daily Word lookup failed:', err.message);
    res.json({ success: true, date, data: shape(FALLBACK, 'fallback') });
  }
};

// ───────────── Administration (super admin / head usher) ─────────────

// Validates + normalises an admin payload. `partial` = update (only fields present are checked).
function parseBody(body, partial = false) {
  const out = {};
  const has = (k) => body[k] !== undefined;

  if (!partial || has('reference')) {
    const ref = parseReference(body.reference);
    if (!ref) return { error: 'Enter a valid scripture reference, e.g. Psalm 119:105 or Proverbs 3:5-6 (full book names).' };
    out.reference = ref.reference;
  }
  if (!partial || has('verseText')) {
    const text = String(body.verseText || '').trim();
    if (text.length < 5 || text.length > 2000) return { error: 'Verse text must be 5–2000 characters.' };
    out.verseText = text;
  }
  if (!partial || has('translation')) {
    const t = String(body.translation || 'KJV').toUpperCase();
    if (!TRANSLATIONS.includes(t)) return { error: `Translation must be one of: ${TRANSLATIONS.join(', ')} (public-domain texts only).` };
    out.translation = t;
  }
  if (!partial || has('publicationDate')) {
    if (!isIsoDate(body.publicationDate)) return { error: 'Publication date must be a valid date (YYYY-MM-DD).' };
    out.publicationDate = body.publicationDate;
  }
  if (has('devotionalMessage')) out.devotionalMessage = String(body.devotionalMessage || '').trim().slice(0, 1000);
  if (has('backgroundImageUrl')) {
    const url = String(body.backgroundImageUrl || '').trim();
    if (url && !/^(https:\/\/|\/[A-Za-z0-9_\-./]+$)/.test(url)) return { error: 'Background image must be an https:// link or one of the built-in images.' };
    out.backgroundImageUrl = url.slice(0, 500);
  }
  if (has('status')) {
    if (!['draft', 'published', 'archived'].includes(body.status)) return { error: 'Status must be draft, published or archived.' };
    out.status = body.status;
  }
  return { value: out };
}

// GET /api/daily-word?status=&from=&to=
exports.list = async (req, res, next) => {
  try {
    const filter = {};
    if (['draft', 'published', 'archived'].includes(req.query.status)) filter.status = req.query.status;
    if (isIsoDate(req.query.from)) filter.publicationDate = { ...filter.publicationDate, $gte: req.query.from };
    if (isIsoDate(req.query.to)) filter.publicationDate = { ...filter.publicationDate, $lte: req.query.to };
    const rows = await DailyVerse.find(filter).sort({ publicationDate: -1 }).limit(500).lean();
    res.json({ success: true, today: manilaToday(), count: rows.length, data: rows.map((r) => ({ ...r, readUrl: readUrl(r.reference, r.translation) })) });
  } catch (err) { next(err); }
};

exports.create = async (req, res, next) => {
  try {
    const { error, value } = parseBody(req.body);
    if (error) return bad(res, error);
    const status = value.status || 'draft';
    if (status === 'published' && await DailyVerse.exists({ publicationDate: value.publicationDate, status: 'published' })) {
      return bad(res, `A verse is already published for ${value.publicationDate}. Edit or archive it first.`, 409);
    }
    const doc = await DailyVerse.create({ ...value, status, createdBy: req.user._id, updatedBy: req.user._id });
    await log({ user: req.user, action: 'create', module: 'daily-word', recordId: doc._id, details: `${doc.reference} ${doc.publicationDate} (${doc.status})` });
    res.status(201).json({ success: true, data: doc });
  } catch (err) { next(err); }
};

exports.update = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return bad(res, 'Invalid id');
    const doc = await DailyVerse.findById(req.params.id);
    if (!doc) return bad(res, 'Verse not found', 404);
    const { error, value } = parseBody(req.body, true);
    if (error) return bad(res, error);

    const nextStatus = value.status || doc.status;
    const nextDate = value.publicationDate || doc.publicationDate;
    if (nextStatus === 'published' && await DailyVerse.exists({ _id: { $ne: doc._id }, publicationDate: nextDate, status: 'published' })) {
      return bad(res, `A verse is already published for ${nextDate}. Archive it first or pick another date.`, 409);
    }
    Object.assign(doc, value, { updatedBy: req.user._id });
    await doc.save();
    await log({ user: req.user, action: 'update', module: 'daily-word', recordId: doc._id, details: `${doc.reference} ${doc.publicationDate} (${doc.status})` });
    res.json({ success: true, data: doc });
  } catch (err) { next(err); }
};

// DELETE /api/daily-word/:id          -> archive (kept in the history)
// DELETE /api/daily-word/:id?permanent=true -> remove for good (only an already-archived or draft entry)
exports.remove = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return bad(res, 'Invalid id');
    const doc = await DailyVerse.findById(req.params.id);
    if (!doc) return bad(res, 'Verse not found', 404);
    if (req.query.permanent === 'true') {
      if (doc.status === 'published') return bad(res, 'Archive a published verse before deleting it permanently.', 409);
      await doc.deleteOne();
      await log({ user: req.user, action: 'delete', module: 'daily-word', recordId: doc._id, details: `${doc.reference} ${doc.publicationDate}` });
      return res.json({ success: true, data: {} });
    }
    doc.status = 'archived'; doc.updatedBy = req.user._id;
    await doc.save();
    await log({ user: req.user, action: 'update', module: 'daily-word', recordId: doc._id, details: `archived ${doc.reference} ${doc.publicationDate}` });
    res.json({ success: true, data: doc });
  } catch (err) { next(err); }
};

exports.getSettings = async (req, res, next) => {
  try {
    const cfg = await getConfig();
    res.json({ success: true, data: { mode: cfg.mode, translations: TRANSLATIONS, curatedCount: curated.length } });
  } catch (err) { next(err); }
};

exports.updateSettings = async (req, res, next) => {
  try {
    if (!['manual', 'automatic'].includes(req.body.mode)) return bad(res, 'Mode must be manual or automatic.');
    const cfg = await DailyWordConfig.findOneAndUpdate({ key: 'default' }, { key: 'default', mode: req.body.mode, updatedBy: req.user._id }, { upsert: true, new: true, setDefaultsOnInsert: true });
    await log({ user: req.user, action: 'update', module: 'daily-word', details: `mode -> ${cfg.mode}` });
    res.json({ success: true, data: { mode: cfg.mode, translations: TRANSLATIONS, curatedCount: curated.length } });
  } catch (err) { next(err); }
};

// GET /api/daily-word/preview?date=YYYY-MM-DD — what the sidebar would show on that day.
exports.preview = async (req, res, next) => {
  try {
    const date = isIsoDate(req.query.date) ? req.query.date : manilaToday();
    res.json({ success: true, date, data: await verseFor(date) });
  } catch (err) { next(err); }
};

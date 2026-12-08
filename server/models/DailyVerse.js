// A Daily Word entry an administrator scheduled. One PUBLISHED verse per calendar day (Asia/Manila);
// drafts and archived entries may repeat a date. Dates are plain YYYY-MM-DD strings so they never shift with timezones.
const mongoose = require('mongoose');

const DailyVerseSchema = new mongoose.Schema({
  reference:         { type: String, required: true, trim: true, maxlength: 60 },
  verseText:         { type: String, required: true, trim: true, maxlength: 2000 },
  translation:       { type: String, required: true, enum: ['KJV', 'WEB', 'ASV'], default: 'KJV' },
  publicationDate:   { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
  devotionalMessage: { type: String, default: '', maxlength: 1000 },
  backgroundImageUrl: { type: String, default: '', maxlength: 500 },
  status:            { type: String, enum: ['draft', 'published', 'archived'], default: 'draft' },
  createdBy:         { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  updatedBy:         { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null }
}, { timestamps: true });

DailyVerseSchema.index({ publicationDate: 1 }, { unique: true, partialFilterExpression: { status: 'published' } });

module.exports = mongoose.model('DailyVerse', DailyVerseSchema);

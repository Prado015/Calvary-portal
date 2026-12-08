// Single settings document for the Daily Word feature.
//   manual    -> only verses an administrator scheduled are shown (otherwise the safe fallback verse)
//   automatic -> scheduled verses win; on days with none, a verse from the curated KJV collection is used
const mongoose = require('mongoose');

const DailyWordConfigSchema = new mongoose.Schema({
  key:  { type: String, default: 'default', unique: true },
  mode: { type: String, enum: ['manual', 'automatic'], default: 'automatic' },
  updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null }
}, { timestamps: true });

module.exports = mongoose.model('DailyWordConfig', DailyWordConfigSchema);

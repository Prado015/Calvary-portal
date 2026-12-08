const mongoose = require('mongoose');

const CellgroupSchema = new mongoose.Schema({
  name:       { type: String, required: true, trim: true },
  department: { type: mongoose.Schema.Types.ObjectId, ref: 'Department', required: true },
  leader:     { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  // Names as printed on the monitoring report; cell leaders don't need a login.
  leaderName:       { type: String, trim: true, default: '' },
  assistantLeaders: [{ type: String, trim: true }],
  active:     { type: Boolean, default: true },
  // Optional, additive — older documents simply read these defaults.
  description: { type: String, trim: true, default: '', maxlength: 500 },
  appearance: {
    logoUrl:             { type: String, default: '' },        // signed link to an uploaded logo (image bytes live in CellgroupImage)
    backgroundImageUrl:  { type: String, default: '' },        // signed link to an uploaded header image
    backgroundPreset:    { type: String, default: '' },        // id of a built-in header image (see utils/cellgroupAppearance.js)
    backgroundPosition:  { type: String, default: '50% 50%' }, // CSS background-position, "X% Y%"
    backgroundSize:      { type: String, enum: ['cover', 'contain', 'auto'], default: 'cover' }, // cover | fit | center
    overlayEnabled:      { type: Boolean, default: true },
    overlayOpacity:      { type: Number, min: 0, max: 90, default: 35 },
    blur:                { type: Number, min: 0, max: 20, default: 0 },
    motto:               { type: String, trim: true, default: '', maxlength: 160 },
    scriptureReference:  { type: String, trim: true, default: '', maxlength: 60 }
  }
}, { timestamps: true });

CellgroupSchema.index({ department: 1 });

module.exports = mongoose.model('Cellgroup', CellgroupSchema);

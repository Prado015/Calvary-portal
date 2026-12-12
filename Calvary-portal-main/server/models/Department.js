// Ministry-level entity: Youth, Ladies Ministries, Adult Men Ministry, Children,
// Music Ministry, Sunday School, Prayer Ministry, Evangelism, Couples, Singles...
const mongoose = require('mongoose');

const DepartmentSchema = new mongoose.Schema({
  name:        { type: String, required: true, unique: true, trim: true },
  slug:        { type: String, required: true, unique: true, trim: true, lowercase: true },
  description: { type: String, default: '' },
  leader:      { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  // 'ushering' = the ushering team's portal: church-wide visitor registration, counter, baptism, usher roster.
  portalType:  { type: String, enum: ['ministry', 'ushering'], default: 'ministry' },
  active:      { type: Boolean, default: true },
  // Optional look & feel (Settings -> Appearance & Branding). Empty values mean "use the department's preset".
  appearance: {
    themePreset:     { type: String, enum: ['default', 'classic', 'youth', 'lm', 'amm', 'custom'], default: 'default' },
    primaryColor:    { type: String, default: '' },   // #RRGGBB or ''
    accentColor:     { type: String, default: '' },
    backgroundColor: { type: String, default: '' },
    surfaceColor:    { type: String, default: '' },   // card colour
    logoUrl:         { type: String, default: '' },   // signed link; bytes live in DepartmentImage
    tagline:         { type: String, trim: true, default: '', maxlength: 80 },
    background: {
      type:           { type: String, enum: ['default', 'image', 'color', 'gradient'], default: 'default' },
      imageUrl:       { type: String, default: '' },
      color:          { type: String, default: '' },
      gradientPreset: { type: String, enum: ['default', 'dusk', 'dawn', 'forest', 'ember'], default: 'default' },
      position:       { type: String, default: '50% 50%' },
      size:           { type: String, enum: ['cover', 'contain', 'auto'], default: 'cover' },
      overlayOpacity: { type: Number, min: 0, max: 90, default: 65 },
      blur:           { type: Number, min: 0, max: 20, default: 0 },
      scope:          { type: String, enum: ['dashboard', 'portal', 'sidebar', 'hero'], default: 'dashboard' }
    },
    hero: {
      enabled:        { type: Boolean, default: true },
      title:          { type: String, trim: true, default: '', maxlength: 100 },
      subtitle:       { type: String, trim: true, default: '', maxlength: 140 },
      description:    { type: String, trim: true, default: '', maxlength: 300 },
      imageUrl:       { type: String, default: '' },
      position:       { type: String, default: '50% 50%' },
      overlayOpacity: { type: Number, min: 0, max: 90, default: 50 }
    }
  }
}, { timestamps: true });

module.exports = mongoose.model('Department', DepartmentSchema);
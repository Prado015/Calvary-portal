// Uploaded cellgroup header backgrounds and logos. The bytes live in their own collection (like MemberPhoto)
// so cellgroup documents stay small — never Base64 inside a Cellgroup.
const mongoose = require('mongoose');

const CellgroupImageSchema = new mongoose.Schema({
  cellgroup:   { type: mongoose.Schema.Types.ObjectId, ref: 'Cellgroup', required: true },
  kind:        { type: String, enum: ['background', 'logo'], required: true },
  contentType: { type: String, enum: ['image/jpeg', 'image/png', 'image/webp'], required: true },
  data:        { type: Buffer, required: true },
  size:        { type: Number, required: true },
  uploadedBy:  { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null }
}, { timestamps: true });

CellgroupImageSchema.index({ cellgroup: 1, kind: 1 }, { unique: true });

module.exports = mongoose.model('CellgroupImage', CellgroupImageSchema);

// Uploaded department logos, portal backgrounds and hero banners. Bytes live in their own collection
// (like MemberPhoto / CellgroupImage) so Department documents stay small.
const mongoose = require('mongoose');

const DepartmentImageSchema = new mongoose.Schema({
  department:  { type: mongoose.Schema.Types.ObjectId, ref: 'Department', required: true },
  kind:        { type: String, enum: ['logo', 'background', 'hero'], required: true },
  contentType: { type: String, enum: ['image/jpeg', 'image/png', 'image/webp'], required: true },
  data:        { type: Buffer, required: true },
  size:        { type: Number, required: true },
  uploadedBy:  { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null }
}, { timestamps: true });

DepartmentImageSchema.index({ department: 1, kind: 1 }, { unique: true });

module.exports = mongoose.model('DepartmentImage', DepartmentImageSchema);

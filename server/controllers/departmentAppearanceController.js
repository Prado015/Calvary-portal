const mongoose = require('mongoose');
const Department = require('../models/Department');
const DepartmentImage = require('../models/DepartmentImage');
const { departmentImageUrl, verifyDepartmentImageSignature } = require('../utils/signing');
const { sniffImage } = require('../utils/imageSniff');
const { canAccessDepartment } = require('../utils/access');
const { log } = require('../utils/logger');

const bad = (res, message, status = 400) => res.status(status).json({ success: false, message });
const KINDS = ['logo', 'background', 'hero'];
const MAX_BYTES = { logo: 1024 * 1024, background: 5 * 1024 * 1024, hero: 5 * 1024 * 1024 };
const HEX = /^#[0-9a-fA-F]{6}$/;
const POS = /^(?:100|\d{1,2})% (?:100|\d{1,2})%$/;
const SYSTEM_ADMIN = ['super_admin', 'head_usher'];

// System administrators can brand any department; a portal manager only their own.
async function loadEditableDepartment(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) { bad(res, 'Invalid id'); return null; }
  const dept = await Department.findById(req.params.id);
  if (!dept) { bad(res, 'Department not found', 404); return null; }
  if (!SYSTEM_ADMIN.includes(req.user.role) && !canAccessDepartment(req.user, dept._id)) {
    bad(res, 'You can only change the appearance of your own department.', 403); return null;
  }
  return dept;
}

const setIf = (set, path, body, key, check, msg) => {
  if (body[key] === undefined) return null;
  const v = body[key];
  if (check && !check(v)) return msg;
  set[path] = v;
  return null;
};
const color = (v) => v === '' || HEX.test(v);
const inRange = (lo, hi) => (v) => isFinite(Number(v)) && Number(v) >= lo && Number(v) <= hi;
const oneOf = (list) => (v) => list.includes(v);

// PUT /api/departments/:id/appearance — only the fields sent change.
exports.updateAppearance = async (req, res, next) => {
  try {
    const dept = await loadEditableDepartment(req, res);
    if (!dept) return;
    const b = req.body || {};
    const bg = b.background || {};
    const hero = b.hero || {};
    const set = {};
    const errors = [
      setIf(set, 'appearance.themePreset', b, 'themePreset', oneOf(['default', 'classic', 'youth', 'lm', 'amm', 'custom']), 'Unknown theme preset'),
      setIf(set, 'appearance.primaryColor', b, 'primaryColor', color, 'Primary colour must look like #2563EB'),
      setIf(set, 'appearance.accentColor', b, 'accentColor', color, 'Accent colour must look like #EABF50'),
      setIf(set, 'appearance.backgroundColor', b, 'backgroundColor', color, 'Background colour must look like #0B1428'),
      setIf(set, 'appearance.surfaceColor', b, 'surfaceColor', color, 'Card colour must look like #142746'),
      b.tagline !== undefined ? (String(b.tagline).length > 80 ? 'Tagline is too long (80 characters max)' : (set['appearance.tagline'] = String(b.tagline).trim(), null)) : null,
      setIf(set, 'appearance.background.type', bg, 'type', oneOf(['default', 'image', 'color', 'gradient']), 'Unknown background type'),
      setIf(set, 'appearance.background.color', bg, 'color', color, 'Background colour must look like #0B1428'),
      setIf(set, 'appearance.background.gradientPreset', bg, 'gradientPreset', oneOf(['default', 'dusk', 'dawn', 'forest', 'ember']), 'Unknown gradient'),
      setIf(set, 'appearance.background.position', bg, 'position', (v) => POS.test(v), 'Position must look like "50% 40%"'),
      setIf(set, 'appearance.background.size', bg, 'size', oneOf(['cover', 'contain', 'auto']), 'Size must be cover, contain or auto'),
      setIf(set, 'appearance.background.overlayOpacity', bg, 'overlayOpacity', inRange(0, 90), 'Overlay must be 0–90'),
      setIf(set, 'appearance.background.blur', bg, 'blur', inRange(0, 20), 'Blur must be 0–20'),
      setIf(set, 'appearance.background.scope', bg, 'scope', oneOf(['dashboard', 'portal', 'sidebar', 'hero']), 'Unknown background scope'),
      setIf(set, 'appearance.hero.enabled', hero, 'enabled', (v) => typeof v === 'boolean', 'hero.enabled must be true or false'),
      hero.title !== undefined ? (String(hero.title).length > 100 ? 'Banner title is too long' : (set['appearance.hero.title'] = String(hero.title).trim(), null)) : null,
      hero.subtitle !== undefined ? (String(hero.subtitle).length > 140 ? 'Banner subtitle is too long' : (set['appearance.hero.subtitle'] = String(hero.subtitle).trim(), null)) : null,
      hero.description !== undefined ? (String(hero.description).length > 300 ? 'Banner description is too long' : (set['appearance.hero.description'] = String(hero.description).trim(), null)) : null,
      setIf(set, 'appearance.hero.position', hero, 'position', (v) => POS.test(v), 'Banner position must look like "50% 40%"'),
      setIf(set, 'appearance.hero.overlayOpacity', hero, 'overlayOpacity', inRange(0, 90), 'Banner overlay must be 0–90')
    ].filter(Boolean);
    if (errors.length) return bad(res, errors[0]);

    // Numbers arrive as numbers or numeric strings — store numbers.
    ['appearance.background.overlayOpacity', 'appearance.background.blur', 'appearance.hero.overlayOpacity'].forEach((k) => { if (set[k] !== undefined) set[k] = Math.round(Number(set[k])); });

    if (b.reset === true) {
      // Back to the department's own preset. Uploaded images are removed too.
      await DepartmentImage.deleteMany({ department: dept._id });
      await Department.updateOne({ _id: dept._id }, { $unset: { appearance: 1 } });
      await log({ user: req.user, action: 'update', module: 'departments', recordId: dept._id, details: `${dept.name}: appearance reset` });
      const fresh = await Department.findById(dept._id).populate('leader', 'firstName lastName'); // re-read so schema defaults fill in
      return res.json({ success: true, data: fresh });
    }
    if (!Object.keys(set).length) return bad(res, 'Nothing to update');

    const updated = await Department.findByIdAndUpdate(dept._id, { $set: set }, { new: true, runValidators: true }).populate('leader', 'firstName lastName');
    await log({ user: req.user, action: 'update', module: 'departments', recordId: dept._id, details: `${dept.name}: appearance` });
    res.json({ success: true, data: updated });
  } catch (err) { next(err); }
};

const urlField = { logo: 'appearance.logoUrl', background: 'appearance.background.imageUrl', hero: 'appearance.hero.imageUrl' };

// PUT /api/departments/:id/image/:kind  (raw bytes; Content-Type image/jpeg | image/png | image/webp)
exports.uploadImage = async (req, res, next) => {
  try {
    const kind = req.params.kind;
    if (!KINDS.includes(kind)) return bad(res, 'Unknown image kind');
    const dept = await loadEditableDepartment(req, res);
    if (!dept) return;
    const buffer = req.body;
    if (!Buffer.isBuffer(buffer) || !buffer.length) return bad(res, 'Please upload a JPG, PNG or WebP image.', 415);
    if (buffer.length > MAX_BYTES[kind]) return bad(res, `That image is too large (max ${MAX_BYTES[kind] / 1024 / 1024} MB).`, 413);
    const type = sniffImage(buffer);
    if (!type) return bad(res, 'That file is not a valid JPG, PNG or WebP image.', 415);

    await DepartmentImage.findOneAndUpdate(
      { department: dept._id, kind },
      { department: dept._id, kind, contentType: type, data: buffer, size: buffer.length, uploadedBy: req.user._id },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );
    const set = { [urlField[kind]]: departmentImageUrl(dept._id, kind, Date.now()) };
    if (kind === 'background') set['appearance.background.type'] = 'image'; // uploading a background selects it
    const updated = await Department.findByIdAndUpdate(dept._id, { $set: set }, { new: true }).populate('leader', 'firstName lastName');
    await log({ user: req.user, action: 'update', module: 'departments', recordId: dept._id, details: `${dept.name}: ${kind} image uploaded` });
    res.json({ success: true, data: updated });
  } catch (err) { next(err); }
};

// DELETE /api/departments/:id/image/:kind
exports.deleteImage = async (req, res, next) => {
  try {
    const kind = req.params.kind;
    if (!KINDS.includes(kind)) return bad(res, 'Unknown image kind');
    const dept = await loadEditableDepartment(req, res);
    if (!dept) return;
    await DepartmentImage.deleteOne({ department: dept._id, kind });
    const set = { [urlField[kind]]: '' };
    if (kind === 'background' && dept.appearance?.background?.type === 'image') set['appearance.background.type'] = 'default';
    const updated = await Department.findByIdAndUpdate(dept._id, { $set: set }, { new: true }).populate('leader', 'firstName lastName');
    await log({ user: req.user, action: 'update', module: 'departments', recordId: dept._id, details: `${dept.name}: ${kind} image removed` });
    res.json({ success: true, data: updated });
  } catch (err) { next(err); }
};

// GET /api/departments/:id/image/:kind?s=<signature>&v=<version> — signed link instead of a login header, so CSS backgrounds work.
exports.getImage = async (req, res, next) => {
  try {
    const { id, kind } = req.params;
    if (!mongoose.isValidObjectId(id) || !KINDS.includes(kind) || !verifyDepartmentImageSignature(id, kind, req.query.s)) return res.status(404).end();
    const img = await DepartmentImage.findOne({ department: id, kind });
    if (!img) return res.status(404).end();
    res.set({ 'Content-Type': img.contentType, 'Cache-Control': 'public, max-age=31536000, immutable', 'Cross-Origin-Resource-Policy': 'cross-origin', 'X-Content-Type-Options': 'nosniff' });
    res.send(img.data);
  } catch (err) { next(err); }
};

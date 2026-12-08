const mongoose = require('mongoose');
const Cellgroup = require('../models/Cellgroup');
const CellgroupImage = require('../models/CellgroupImage');
const { loadCellgroup } = require('./cellgroupReportController');
const { PRESETS, NO_BACKGROUND, withDefaults } = require('../utils/cellgroupAppearance');
const { cellgroupImageUrl, verifyCellgroupImageSignature } = require('../utils/signing');
const { parseReference } = require('../utils/bible');
const { log } = require('../utils/logger');

const bad = (res, message, status = 400) => res.status(status).json({ success: false, message });
const KINDS = ['background', 'logo'];
const MAX_BYTES = { background: 5 * 1024 * 1024, logo: 1024 * 1024 };

// Checks the real file signature (JPG / PNG / WebP), not just the label the browser sent.
function sniff(buffer) {
  if (buffer.length > 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return 'image/jpeg';
  if (buffer.length > 8 && buffer.slice(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  if (buffer.length > 12 && buffer.slice(0, 4).toString() === 'RIFF' && buffer.slice(8, 12).toString() === 'WEBP') return 'image/webp';
  return null;
}

// PUT /api/cellgroups/:id/appearance — text + display settings. Only fields that are sent change.
exports.updateAppearance = async (req, res, next) => {
  try {
    const cg = await loadCellgroup(req, res, req.params.id);
    if (!cg) return;
    const b = req.body || {};
    const set = {};

    if (b.description !== undefined) set.description = String(b.description || '').trim().slice(0, 500);
    if (b.motto !== undefined) set['appearance.motto'] = String(b.motto || '').trim().slice(0, 160);
    if (b.scriptureReference !== undefined) {
      const raw = String(b.scriptureReference || '').trim();
      if (raw) {
        const ref = parseReference(raw);
        if (!ref) return bad(res, 'Scripture reference must look like "1 Corinthians 4:2" (full book name, chapter:verse).');
        set['appearance.scriptureReference'] = ref.reference;
      } else set['appearance.scriptureReference'] = '';
    }
    if (b.backgroundPosition !== undefined) {
      if (!/^(?:100|\d{1,2})% (?:100|\d{1,2})%$/.test(String(b.backgroundPosition))) return bad(res, 'backgroundPosition must be like "50% 40%"');
      set['appearance.backgroundPosition'] = b.backgroundPosition;
    }
    if (b.backgroundSize !== undefined) {
      if (!['cover', 'contain', 'auto'].includes(b.backgroundSize)) return bad(res, 'backgroundSize must be cover, contain or auto');
      set['appearance.backgroundSize'] = b.backgroundSize;
    }
    if (b.overlayEnabled !== undefined) set['appearance.overlayEnabled'] = Boolean(b.overlayEnabled);
    if (b.overlayOpacity !== undefined) {
      const n = Number(b.overlayOpacity);
      if (!isFinite(n) || n < 0 || n > 90) return bad(res, 'overlayOpacity must be 0–90');
      set['appearance.overlayOpacity'] = Math.round(n);
    }
    if (b.blur !== undefined) {
      const n = Number(b.blur);
      if (!isFinite(n) || n < 0 || n > 20) return bad(res, 'blur must be 0–20');
      set['appearance.blur'] = Math.round(n);
    }

    // Background source: a built-in preset, or "restore default". (Uploads go through the image endpoint.)
    if (b.backgroundPreset !== undefined) {
      const preset = String(b.backgroundPreset || '');
      if (preset && preset !== NO_BACKGROUND && !PRESETS.includes(preset)) return bad(res, 'Unknown preset background');
      set['appearance.backgroundPreset'] = preset;
      if (preset) { // choosing a preset replaces any uploaded background
        set['appearance.backgroundImageUrl'] = '';
        await CellgroupImage.deleteOne({ cellgroup: cg._id, kind: 'background' });
      }
    }
    if (b.restoreDefaultBackground === true) {
      set['appearance.backgroundPreset'] = '';
      set['appearance.backgroundImageUrl'] = '';
      set['appearance.backgroundPosition'] = '50% 50%';
      set['appearance.backgroundSize'] = 'cover';
      set['appearance.overlayEnabled'] = true;
      set['appearance.overlayOpacity'] = 35;
      set['appearance.blur'] = 0;
      await CellgroupImage.deleteOne({ cellgroup: cg._id, kind: 'background' });
    }
    if (!Object.keys(set).length) return bad(res, 'Nothing to update');

    const updated = await Cellgroup.findByIdAndUpdate(cg._id, { $set: set }, { new: true, runValidators: true });
    await log({ user: req.user, action: 'update', module: 'cellgroups', recordId: cg._id, details: `${cg.name}: appearance` });
    res.json({ success: true, data: { description: updated.description || '', appearance: withDefaults(updated.appearance) } });
  } catch (err) { next(err); }
};

// PUT /api/cellgroups/:id/image/:kind   (raw image bytes; Content-Type image/jpeg | image/png | image/webp)
exports.uploadImage = async (req, res, next) => {
  try {
    const kind = req.params.kind;
    if (!KINDS.includes(kind)) return bad(res, 'Unknown image kind');
    const cg = await loadCellgroup(req, res, req.params.id);
    if (!cg) return;

    const buffer = req.body;
    if (!Buffer.isBuffer(buffer) || !buffer.length) return bad(res, 'Please upload a JPG, PNG or WebP image.', 415);
    if (buffer.length > MAX_BYTES[kind]) return bad(res, `That image is too large (max ${MAX_BYTES[kind] / 1024 / 1024} MB).`, 413);
    const type = sniff(buffer);
    if (!type) return bad(res, 'That file is not a valid JPG, PNG or WebP image.', 415);

    await CellgroupImage.findOneAndUpdate(
      { cellgroup: cg._id, kind },
      { cellgroup: cg._id, kind, contentType: type, data: buffer, size: buffer.length, uploadedBy: req.user._id },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );
    const url = cellgroupImageUrl(cg._id, kind, Date.now());
    const set = kind === 'background'
      ? { 'appearance.backgroundImageUrl': url, 'appearance.backgroundPreset': '' }
      : { 'appearance.logoUrl': url };
    const updated = await Cellgroup.findByIdAndUpdate(cg._id, { $set: set }, { new: true });
    await log({ user: req.user, action: 'update', module: 'cellgroups', recordId: cg._id, details: `${cg.name}: ${kind} image uploaded` });
    res.json({ success: true, data: { appearance: withDefaults(updated.appearance) } });
  } catch (err) { next(err); }
};

// DELETE /api/cellgroups/:id/image/:kind
exports.deleteImage = async (req, res, next) => {
  try {
    const kind = req.params.kind;
    if (!KINDS.includes(kind)) return bad(res, 'Unknown image kind');
    const cg = await loadCellgroup(req, res, req.params.id);
    if (!cg) return;
    await CellgroupImage.deleteOne({ cellgroup: cg._id, kind });
    const set = kind === 'background' ? { 'appearance.backgroundImageUrl': '' } : { 'appearance.logoUrl': '' };
    const updated = await Cellgroup.findByIdAndUpdate(cg._id, { $set: set }, { new: true });
    await log({ user: req.user, action: 'update', module: 'cellgroups', recordId: cg._id, details: `${cg.name}: ${kind} image removed` });
    res.json({ success: true, data: { appearance: withDefaults(updated.appearance) } });
  } catch (err) { next(err); }
};

// GET /api/cellgroups/:id/image/:kind?s=<signature>&v=<version>
// No login header (so CSS backgrounds work) — the unguessable signature in the link is the key, same as member photos.
exports.getImage = async (req, res, next) => {
  try {
    const { id, kind } = req.params;
    if (!mongoose.isValidObjectId(id) || !KINDS.includes(kind) || !verifyCellgroupImageSignature(id, kind, req.query.s)) return res.status(404).end();
    const img = await CellgroupImage.findOne({ cellgroup: id, kind });
    if (!img) return res.status(404).end();
    res.set({ 'Content-Type': img.contentType, 'Cache-Control': 'public, max-age=31536000, immutable', 'Cross-Origin-Resource-Policy': 'cross-origin', 'X-Content-Type-Options': 'nosniff' });
    res.send(img.data);
  } catch (err) { next(err); }
};

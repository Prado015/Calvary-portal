const mongoose = require('mongoose');
const Visitor = require('../models/Visitor');
const Department = require('../models/Department');
const Cellgroup = require('../models/Cellgroup');
const { log } = require('../utils/logger');
const { isChurchWide } = require('../utils/access');

const bad = (res, message, status = 400) => res.status(status).json({ success: false, message });
const escapeRegex = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Fields people may set from the app. Ministry, source and the ushering-system link are never taken from the request.
const FIELDS = ['name', 'contact', 'email', 'address', 'date', 'firstTime', 'prayerRequest', 'invitedBy', 'serviceName', 'notes',
  'gender', 'age', 'civilStatus', 'visitorType', 'churchAffiliation', 'churchName', 'churchCity', 'pastorName', 'interests',
  'needsFollowUp', 'discipleshipStage', 'nextFollowUpDate', 'followUpWorker', 'cellgroup'];

function pick(body) {
  const d = Object.fromEntries(FIELDS.filter((k) => body[k] !== undefined).map((k) => [k, body[k]]));
  for (const k of ['age', 'nextFollowUpDate', 'cellgroup']) if (d[k] === '') d[k] = null; // blank form fields
  if (typeof d.interests === 'string') d.interests = d.interests.split(',').map((x) => x.trim()).filter(Boolean);
  return d;
}

// A visitor's cellgroup must belong to the visitor's ministry.
async function checkCellgroup(departmentId, cellgroupId) {
  if (!cellgroupId) return null;
  if (!departmentId) return 'Choose a ministry before choosing a cellgroup';
  if (!mongoose.isValidObjectId(cellgroupId)) return 'Invalid cellgroup';
  const cg = await Cellgroup.findById(cellgroupId, 'department');
  if (!cg || String(cg.department) !== String(departmentId)) return 'That cellgroup is not in the visitor\'s ministry';
  return null;
}

const populate = (q) => q.populate('cellgroup', 'name').populate('department', 'name slug');

// Ministry accounts only ever see their own ministry's visitors (a cellgroup leader, only their own cellgroup's).
// The ushering team sees everyone's.
async function scopeFor(req) {
  if (await isChurchWide(req.user)) return {};
  return { department: req.user.department, ...(req.user.cellgroup && { cellgroup: req.user.cellgroup }) };
}

exports.getVisitors = async (req, res, next) => {
  try {
    const { date, firstTime, search, department, stage, needsFollowUp } = req.query;
    const filter = {};
    if (date)       filter.date = date;
    if (firstTime)  filter.firstTime = firstTime;
    if (stage)      filter.discipleshipStage = stage;
    if (needsFollowUp) filter.needsFollowUp = needsFollowUp;
    if (department && mongoose.isValidObjectId(department)) filter.department = department;
    if (req.query.unassigned === 'true') filter.department = null; // the inbox
    if (search) filter.name = new RegExp(escapeRegex(search), 'i');
    Object.assign(filter, await scopeFor(req));

    const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 500, 1), 1000);
    const visitors = await populate(Visitor.find(filter)).sort({ createdAt: -1 }).limit(limit);
    res.json({ success: true, count: visitors.length, data: visitors });
  } catch (err) { next(err); }
};

exports.createVisitor = async (req, res, next) => {
  try {
    const wide = await isChurchWide(req.user);
    const data = pick(req.body);
    if (!data.name || !String(data.name).trim()) return bad(res, 'Name is required');

    let department = null;
    if (!wide) department = req.user.department;
    else if (req.body.department) {
      const d = mongoose.isValidObjectId(req.body.department) ? await Department.findById(req.body.department, 'active') : null;
      if (!d || !d.active) return bad(res, 'Choose a valid ministry');
      department = d._id;
    }
    if (!wide && req.user.cellgroup) data.cellgroup = req.user.cellgroup; // a cellgroup leader registers into their own group
    const cgProblem = await checkCellgroup(department, data.cellgroup);
    if (cgProblem) return bad(res, cgProblem);

    const today = new Date().toISOString().split('T')[0];
    const visitor = await Visitor.create({
      ...data, department, date: data.date || today,
      source: wide ? 'ushering' : 'ministry',
      assignedAt: wide && department ? new Date() : null, assignedBy: wide && department ? req.user._id : null,
      registeredBy: req.user._id
    });
    await log({ user: req.user, action: 'create', module: 'visitors', recordId: visitor._id, details: visitor.name });
    req.io?.emit('visitors:updated', visitor);
    res.status(201).json({ success: true, data: await populate(Visitor.findById(visitor._id)) });
  } catch (err) { next(err); }
};

async function findAccessible(req) {
  if (!mongoose.isValidObjectId(req.params.id)) return null;
  return Visitor.findOne({ _id: req.params.id, ...(await scopeFor(req)) });
}

exports.updateVisitor = async (req, res, next) => {
  try {
    const visitor = await findAccessible(req);
    if (!visitor) return bad(res, 'Visitor not found', 404);
    const data = pick(req.body);
    if (data.name !== undefined && !String(data.name).trim()) return bad(res, 'Name is required');
    // Only the ministry head (or the ushering team) assigns a visitor to a cellgroup or a leader;
    // a cellgroup leader works with the visitors already given to their group.
    if (req.user.cellgroup && (data.cellgroup !== undefined || data.followUpWorker !== undefined) && !(await isChurchWide(req.user))) {
      return bad(res, 'Only the ministry head can assign visitors to a cellgroup or leader', 403);
    }
    if (data.cellgroup !== undefined) {
      const cgProblem = await checkCellgroup(visitor.department, data.cellgroup);
      if (cgProblem) return bad(res, cgProblem);
    }
    Object.assign(visitor, data);
    await visitor.save();
    await log({ user: req.user, action: 'update', module: 'visitors', recordId: visitor._id });
    res.json({ success: true, data: await populate(Visitor.findById(visitor._id)) });
  } catch (err) { next(err); }
};

// POST /api/visitors/:id/timeline   { title, subtitle?, stage?, nextFollowUpDate? }
// Adds a line to the visitor's follow-up history ("Called", "Visited at home"...) and can move them along the discipleship path.
exports.addTimeline = async (req, res, next) => {
  try {
    const visitor = await findAccessible(req);
    if (!visitor) return bad(res, 'Visitor not found', 404);
    const title = String(req.body.title || '').trim().slice(0, 120);
    if (!title) return bad(res, 'Write what happened first');
    if (visitor.followUpTimeline.length >= 200) return bad(res, 'This visitor\'s history is full');

    visitor.followUpTimeline.push({ title, subtitle: String(req.body.subtitle || '').trim().slice(0, 300), author: `${req.user.firstName} ${req.user.lastName}` });
    if (req.body.stage) {
      if (!Visitor.schema.path('discipleshipStage').enumValues.includes(req.body.stage)) return bad(res, 'Unknown stage');
      visitor.discipleshipStage = req.body.stage;
    }
    if (req.body.nextFollowUpDate !== undefined) visitor.nextFollowUpDate = req.body.nextFollowUpDate || null;
    await visitor.save();
    res.json({ success: true, data: await populate(Visitor.findById(visitor._id)) });
  } catch (err) { next(err); }
};

exports.deleteVisitor = async (req, res, next) => {
  try {
    const visitor = await findAccessible(req);
    if (!visitor) return bad(res, 'Visitor not found', 404);
    await visitor.deleteOne();
    await log({ user: req.user, action: 'delete', module: 'visitors', recordId: req.params.id });
    res.json({ success: true, data: {} });
  } catch (err) { next(err); }
};

// GET /api/visitors/unassigned-count — how many visitors are waiting in the inbox
exports.unassignedCount = async (req, res, next) => {
  try {
    const count = (await isChurchWide(req.user)) ? await Visitor.countDocuments({ department: null }) : 0;
    res.json({ success: true, count });
  } catch (err) { next(err); }
};

// PUT /api/visitors/:id/assign   { department, cellgroup? }
// The ushering team (and church-wide admins) send a visitor to a ministry, optionally a cellgroup.
// department: '' sends it back to the inbox.
exports.assignVisitor = async (req, res, next) => {
  try {
    if (!(await isChurchWide(req.user))) return bad(res, 'Only the ushering team can send visitors to a ministry', 403);
    if (!mongoose.isValidObjectId(req.params.id)) return bad(res, 'Invalid id');
    const visitor = await Visitor.findById(req.params.id);
    if (!visitor) return bad(res, 'Visitor not found', 404);

    const { department, cellgroup } = req.body;
    let dept = null;
    if (department) {
      dept = mongoose.isValidObjectId(department) ? await Department.findById(department, 'name active') : null;
      if (!dept || !dept.active) return bad(res, 'Choose a valid ministry');
    }
    const cgProblem = await checkCellgroup(dept && dept._id, cellgroup);
    if (cgProblem) return bad(res, cgProblem);

    visitor.department = dept ? dept._id : null;
    visitor.cellgroup = dept && cellgroup ? cellgroup : null; // a different ministry means the old cellgroup no longer applies
    visitor.assignedAt = dept ? new Date() : null;
    visitor.assignedBy = req.user._id;
    await visitor.save();

    await log({ user: req.user, action: 'update', module: 'visitors', recordId: visitor._id, details: dept ? `${visitor.name} -> ${dept.name}` : `${visitor.name} -> inbox` });
    req.io?.emit('visitors:updated', visitor);
    res.json({ success: true, data: await populate(Visitor.findById(visitor._id)) });
  } catch (err) { next(err); }
};
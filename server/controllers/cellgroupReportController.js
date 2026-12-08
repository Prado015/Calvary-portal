const mongoose = require('mongoose');
const Cellgroup = require('../models/Cellgroup');
const Member = require('../models/Member');
const CellgroupActivity = require('../models/CellgroupActivity');
const CellgroupFund = require('../models/CellgroupFund');
const { canAccessDepartment } = require('../utils/access');
const { isIsoDate } = require('../utils/dates');
const { manilaToday } = require('../utils/bible');
const { withDefaults, PRESETS } = require('../utils/cellgroupAppearance');
const { log } = require('../utils/logger');

const ACTIVITY_TYPES = CellgroupActivity.ACTIVITY_TYPES;
const ACTIVITY_STATUSES = CellgroupActivity.ACTIVITY_STATUSES;
const MANAGER_ROLES = ['super_admin', 'head_usher', 'usher_secretary'];

const badRequest = (res, message) => res.status(400).json({ success: false, message });

// Loads the cellgroup and enforces department scoping. Returns null after
// sending an error response, so callers just `if (!cg) return;`.
async function loadCellgroup(req, res, id) {
  if (!mongoose.isValidObjectId(id)) { badRequest(res, 'Invalid cellgroup id'); return null; }
  const cg = await Cellgroup.findById(id).populate('department', 'name slug');
  if (!cg) { res.status(404).json({ success: false, message: 'Cellgroup not found' }); return null; }
  if (!canAccessDepartment(req.user, cg.department._id)) {
    res.status(403).json({ success: false, message: 'Forbidden — this cellgroup belongs to another ministry' });
    return null;
  }
  if (req.user.cellgroup && String(req.user.cellgroup) !== String(cg._id)) {
    res.status(403).json({ success: false, message: 'Forbidden — you can only open your own cellgroup' });
    return null;
  }
  return cg;
}

exports.loadCellgroup = loadCellgroup;

const parseYear = (v) => {
  const y = parseInt(v, 10);
  return y >= 2000 && y <= 2100 ? y : new Date().getFullYear();
};

// An activity counts toward attendance only once it actually happened. Records saved before the
// `status` field existed have none, and they all happened -> treated as completed.
const statusOf = (a) => a.status || 'completed';
const isCompleted = (a) => statusOf(a) === 'completed';

const fullName = (m) => `${m.firstName} ${m.lastName}`.trim();
const norm = (s) => String(s || '').trim().toLowerCase().replace(/\s+/g, ' ');

// Who leads the group: the names printed on the monitoring report, plus members whose CG Position says so.
// Contact details are only included for people who can manage the cellgroup.
function buildLeadership(cg, members, canSeeContacts) {
  const byName = new Map(members.map((m) => [norm(fullName(m)), m]));
  const list = [];
  const seen = new Set();
  const add = (name, role, m) => {
    const key = norm(name);
    if (!key || seen.has(key)) return;
    seen.add(key);
    list.push({
      name, role, memberId: m ? String(m._id) : null, photoUrl: m ? m.photoUrl || '' : '',
      contact: canSeeContacts && m ? m.contact || '' : '', email: canSeeContacts && m ? m.email || '' : ''
    });
  };
  if (cg.leaderName) add(cg.leaderName, 'Cellgroup Leader', byName.get(norm(cg.leaderName)));
  (cg.assistantLeaders || []).forEach((n) => add(n, 'Assistant Leader', byName.get(norm(n))));
  members.forEach((m) => {
    if (m.cgPosition === 'Leader' && !cg.leaderName) add(fullName(m), 'Cellgroup Leader', m);
    else if (m.cgPosition === 'Assistant Leader' && !(cg.assistantLeaders || []).length) add(fullName(m), 'Assistant Leader', m);
    else if (m.cgPosition === 'Secretary') add(fullName(m), 'Secretary', m);
  });
  return list;
}

// GET /api/cellgroup-reports/:cellgroupId?year=2025
// Everything the cellgroup workspace shows, in one response. All keys the old report returned are still here.
exports.getReport = async (req, res, next) => {
  try {
    const cg = await loadCellgroup(req, res, req.params.cellgroupId);
    if (!cg) return;
    const year = parseYear(req.query.year);
    const today = manilaToday();
    const isManager = MANAGER_ROLES.includes(req.user.role);
    // MTM Fund money is for people who manage the group, and for the leaders locked to this cellgroup.
    const canSeeFinance = isManager || !!req.user.cellgroup;

    const [memberDocs, activities, funds, upcoming, recent] = await Promise.all([
      Member.find({ cellgroup: cg._id }).sort({ lastName: 1, firstName: 1 }),
      CellgroupActivity.find({ cellgroup: cg._id, date: { $gte: `${year}-01-01`, $lte: `${year}-12-31` } })
        .populate('absentMembers', 'firstName lastName').sort({ date: 1 }),
      canSeeFinance ? CellgroupFund.find({ cellgroup: cg._id, year: { $in: [year - 1, year] } }) : Promise.resolve([]),
      // Upcoming = scheduled and not yet past, across years (so December still shows January events)
      CellgroupActivity.find({ cellgroup: cg._id, status: 'scheduled', date: { $gte: today } }).sort({ date: 1, startTime: 1 }).limit(10),
      // Most recent things that actually happened, whatever year is selected
      CellgroupActivity.find({ cellgroup: cg._id, status: { $ne: 'scheduled' }, date: { $lte: today } }).sort({ date: -1 }).limit(5)
    ]);

    // Personal details stay with people who manage the group.
    const members = memberDocs.map((m) => {
      const o = m.toJSON();
      if (!isManager) { delete o.contact; delete o.email; delete o.birthdate; }
      return o;
    });

    const countBy = (status) => members.filter((m) => m.status === status).length;
    const done = activities.filter(isCompleted);
    const meetings = done.length;
    const avgAttendance = meetings ? Math.round(done.reduce((a, x) => a + x.attendeeCount, 0) / meetings) : 0;
    const latest = [...done].sort((a, b) => (a.date < b.date ? 1 : -1))[0] || null;
    const yearFunds = funds.filter((f) => f.year === year);
    const prevFunds = funds.filter((f) => f.year === year - 1);
    const sum = (rows) => rows.reduce((a, f) => a + f.amount, 0);

    res.json({
      success: true,
      year,
      today,
      activityTypes: ACTIVITY_TYPES,
      activityStatuses: ACTIVITY_STATUSES,
      canManage: isManager,
      canSeeFinance,
      cellgroup: {
        _id: cg._id, name: cg.name, department: cg.department,
        leaderName: cg.leaderName || '', assistantLeaders: cg.assistantLeaders || [],
        description: cg.description || '', appearance: withDefaults(cg.appearance), presets: PRESETS
      },
      leadership: buildLeadership(cg, members, isManager),
      members: {
        male: members.filter((m) => m.gender === 'Male'),
        female: members.filter((m) => m.gender === 'Female'),
        unspecified: members.filter((m) => m.gender !== 'Male' && m.gender !== 'Female')
      },
      activities,
      upcoming,
      recentActivities: recent,
      funds,
      summary: {
        roster: members.length,
        active: countBy('active'), sundayGoer: countBy('sunday_goer'), bibleStudy: countBy('bible_study'),
        inactive: countBy('inactive'), otherChurch: countBy('other_church'), needsFollowup: countBy('needs_followup'),
        meetings, avgAttendance,
        latestAttendance: latest ? { date: latest.date, count: latest.attendeeCount } : null,
        scheduled: activities.filter((a) => statusOf(a) === 'scheduled').length,
        fundTotal: canSeeFinance ? sum(yearFunds) : 0, fundPrevTotal: canSeeFinance ? sum(prevFunds) : 0,
        fundMonthsRecorded: yearFunds.length
      }
    });
  } catch (err) { next(err); }
};

// Validates an activity body; returns { error } or { value }. Optional new fields are only included when the
// request sends them, so older clients (that don't know about them) never blank them out on edit.
async function parseActivity(body, cellgroupId) {
  const { date, type, remarks } = body;
  if (!isIsoDate(date)) return { error: 'date must be a valid date (YYYY-MM-DD)' };
  if (!ACTIVITY_TYPES.includes(type)) return { error: 'Invalid activity type' };
  const attendeeCount = parseInt(body.attendeeCount, 10);
  if (isNaN(attendeeCount) || attendeeCount < 0 || attendeeCount > 100000) return { error: 'attendeeCount must be a non-negative number' };

  const value = { date, type, attendeeCount, remarks: String(remarks || '').slice(0, 2000) };
  if (body.title !== undefined) value.title = String(body.title || '').trim().slice(0, 120);
  if (body.venue !== undefined) value.venue = String(body.venue || '').trim().slice(0, 120);
  if (body.description !== undefined) value.description = String(body.description || '').slice(0, 1000);
  if (body.startTime !== undefined) {
    const t = String(body.startTime || '');
    if (t && !/^([01]\d|2[0-3]):[0-5]\d$/.test(t)) return { error: 'startTime must be HH:mm' };
    value.startTime = t;
  }
  if (body.status !== undefined) {
    if (!ACTIVITY_STATUSES.includes(body.status)) return { error: 'Invalid activity status' };
    value.status = body.status;
  }

  // Only members of THIS cellgroup can be marked absent. A scheduled activity hasn't happened, so nobody is absent yet.
  const requested = Array.isArray(body.absentMembers) ? body.absentMembers.filter((id) => mongoose.isValidObjectId(id)) : [];
  const valid = requested.length && value.status !== 'scheduled' ? await Member.find({ _id: { $in: requested }, cellgroup: cellgroupId }, '_id') : [];
  value.absentMembers = valid.map((m) => m._id);
  return { value };
}

// Same group + day + type + title twice is almost always a double click, not two real events.
async function isDuplicate(cellgroupId, value, ignoreId = null) {
  const q = { cellgroup: cellgroupId, date: value.date, type: value.type, title: value.title || '' };
  if (ignoreId) q._id = { $ne: ignoreId };
  return !!(await CellgroupActivity.exists(q));
}

// POST /api/cellgroup-reports/:cellgroupId/activities
exports.createActivity = async (req, res, next) => {
  try {
    const cg = await loadCellgroup(req, res, req.params.cellgroupId);
    if (!cg) return;
    const { error, value } = await parseActivity(req.body, cg._id);
    if (error) return badRequest(res, error);
    if (await isDuplicate(cg._id, value)) return res.status(409).json({ success: false, message: 'This activity is already logged for that date.' });
    const activity = await CellgroupActivity.create({ ...value, cellgroup: cg._id, recordedBy: req.user._id });
    await log({ user: req.user, action: 'create', module: 'cellgroup-activities', recordId: activity._id, details: `${cg.name}: ${value.type} ${value.date}` });
    res.status(201).json({ success: true, data: activity });
  } catch (err) { next(err); }
};

// PUT /api/cellgroup-reports/activities/:id
exports.updateActivity = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return badRequest(res, 'Invalid id');
    const activity = await CellgroupActivity.findById(req.params.id);
    if (!activity) return res.status(404).json({ success: false, message: 'Activity not found' });
    const cg = await loadCellgroup(req, res, activity.cellgroup);
    if (!cg) return;
    const { error, value } = await parseActivity(req.body, cg._id);
    if (error) return badRequest(res, error);
    if (await isDuplicate(cg._id, { ...value, title: value.title !== undefined ? value.title : activity.title }, activity._id)) {
      return res.status(409).json({ success: false, message: 'Another activity with the same date, type and title already exists.' });
    }
    Object.assign(activity, value);
    await activity.save();
    await log({ user: req.user, action: 'update', module: 'cellgroup-activities', recordId: activity._id });
    res.json({ success: true, data: activity });
  } catch (err) { next(err); }
};

// DELETE /api/cellgroup-reports/activities/:id
exports.deleteActivity = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return badRequest(res, 'Invalid id');
    const activity = await CellgroupActivity.findById(req.params.id);
    if (!activity) return res.status(404).json({ success: false, message: 'Activity not found' });
    const cg = await loadCellgroup(req, res, activity.cellgroup);
    if (!cg) return;
    await activity.deleteOne();
    await log({ user: req.user, action: 'delete', module: 'cellgroup-activities', recordId: activity._id });
    res.json({ success: true, data: {} });
  } catch (err) { next(err); }
};

// PUT /api/cellgroup-reports/:cellgroupId/funds
// Upsert one month. Sending a blank amount clears that month's entry.
exports.saveFund = async (req, res, next) => {
  try {
    const cg = await loadCellgroup(req, res, req.params.cellgroupId);
    if (!cg) return;
    const year = parseInt(req.body.year, 10);
    const month = parseInt(req.body.month, 10);
    if (!(year >= 2000 && year <= 2100) || !(month >= 1 && month <= 12)) return badRequest(res, 'Valid year and month (1-12) are required');

    const key = { cellgroup: cg._id, year, month };
    const blank = req.body.amount === '' || req.body.amount === null || req.body.amount === undefined;
    if (blank) {
      await CellgroupFund.deleteOne(key);
      return res.json({ success: true, data: null });
    }
    const amount = Number(req.body.amount);
    if (!isFinite(amount) || amount < 0) return badRequest(res, 'amount must be a non-negative number');
    const dateSubmitted = req.body.dateSubmitted || '';
    if (dateSubmitted && !/^\d{4}-\d{2}-\d{2}$/.test(dateSubmitted)) return badRequest(res, 'dateSubmitted must be YYYY-MM-DD');

    const fund = await CellgroupFund.findOneAndUpdate(
      key,
      { ...key, amount, dateSubmitted, remarks: String(req.body.remarks || '').slice(0, 500), recordedBy: req.user._id },
      { new: true, upsert: true, setDefaultsOnInsert: true, runValidators: true }
    );
    await log({ user: req.user, action: 'update', module: 'cellgroup-funds', recordId: fund._id, details: `${cg.name} ${year}-${month}` });
    res.json({ success: true, data: fund });
  } catch (err) { next(err); }
};

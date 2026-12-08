// controllers/usherAttendanceController.js
// Ushers' own attendance: check-in / check-out sessions, history, absentees, manual entries, time corrections.
// (The door headcount lives in attendanceCounterController — this is about the ushers themselves.)
const AttendanceSession = require('../models/AttendanceSession');
const Usher = require('../models/Usher');
const { log } = require('../utils/logger');

// Everything is pinned to Manila time, whatever timezone the server runs in.
const TZ = 'Asia/Manila';
const dateStr = (d = new Date()) => new Date(d).toLocaleDateString('en-CA', { timeZone: TZ }); // YYYY-MM-DD
const fmtTime = (d) => new Date(d).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true, timeZone: TZ });
const today = () => dateStr();

// Minutes since midnight on the Manila clock.
function manilaMinutes(d) {
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(d));
  return Number(parts.find((p) => p.type === 'hour').value) * 60 + Number(parts.find((p) => p.type === 'minute').value);
}

// Sunday: after 7:45 AM = late; nobody in by 1:00 PM = absent. Wednesday: no lateness, absent after 8:00 PM.
const SERVICE_CUTOFFS = {
  'Sunday Divine Service': { trackLate: true, lateAfter: '07:45', absentAfter: '13:00' },
  'Wednesday Bible Study': { trackLate: false, lateAfter: null, absentAfter: '20:00' }
};

// True when the Manila clock time of `date` is later than hhmm ('HH:mm').
function isPastCutoff(date, hhmm) {
  if (!hhmm) return false;
  const [h, m] = hhmm.split(':').map(Number);
  return manilaMinutes(date) > h * 60 + m;
}

const bad = (res, message, code = 400) => res.status(code).json({ success: false, message });

// POST /api/usher-attendance/checkin   { usherId, service, section, serviceId?, sectionId? }
exports.checkIn = async (req, res, next) => {
  try {
    const { usherId, service, section, serviceId, sectionId } = req.body;
    const usher = await Usher.findById(usherId);
    if (!usher) return bad(res, 'Usher not found', 404);

    const date = today();
    if (await AttendanceSession.findOne({ usherId, date, status: 'checked-in' })) {
      return bad(res, `${usher.name} is already checked in for today.`);
    }

    const now = new Date();
    const cfg = SERVICE_CUTOFFS[service];
    const isLate = !!(cfg && cfg.trackLate && isPastCutoff(now, cfg.lateAfter));

    const session = await AttendanceSession.create({
      usherId, serviceId: serviceId || null, sectionId: sectionId || null,
      usherName: usher.name, usherCode: usher.usherCode, department: usher.department,
      service: service || '', section: section || '', date,
      timeIn: now, timeInDisplay: fmtTime(now), timeInOriginal: now,
      status: 'checked-in', isLate
    });

    await log({ user: req.user, action: 'create', module: 'attendance', recordId: session._id, details: `${usher.name} checked in${isLate ? ' (late)' : ''}` });
    res.status(201).json({ success: true, data: session });
  } catch (err) { next(err); }
};

// POST /api/usher-attendance/checkout   { sessionId }
exports.checkOut = async (req, res, next) => {
  try {
    const session = await AttendanceSession.findById(req.body.sessionId);
    if (!session) return bad(res, 'Session not found', 404);
    if (session.status === 'checked-out') return bad(res, 'Already checked out');
    if (session.status !== 'checked-in') return bad(res, 'Only a checked-in usher can be checked out');

    const now = new Date();
    session.status = 'checked-out';
    session.timeOut = now;
    session.timeOutDisplay = fmtTime(now);
    session.timeOutOriginal = now;
    session.durationMinutes = Math.round((now - new Date(session.timeIn)) / 60000);
    await session.save();

    await log({ user: req.user, action: 'update', module: 'attendance', recordId: session._id, details: `${session.usherName} checked out` });
    res.json({ success: true, data: session });
  } catch (err) { next(err); }
};

// GET /api/usher-attendance/live — everyone currently checked in today
exports.getLive = async (req, res, next) => {
  try {
    const sessions = await AttendanceSession.find({ date: today(), status: 'checked-in' }).sort({ timeIn: -1 });
    res.json({ success: true, count: sessions.length, data: sessions });
  } catch (err) { next(err); }
};

// GET /api/usher-attendance/history?date=&from=&to=&usherId=&service=&status=
exports.getHistory = async (req, res, next) => {
  try {
    const { date, from, to, usherId, service, status } = req.query;
    const filter = {};
    if (date) filter.date = date;
    if (from || to) filter.date = { ...(from && { $gte: from }), ...(to && { $lte: to }) };
    if (usherId) filter.usherId = usherId;
    if (service) filter.service = service;
    if (status) filter.status = status;

    const sessions = await AttendanceSession.find(filter).sort({ date: -1, timeIn: -1 }).limit(500);
    res.json({ success: true, count: sessions.length, data: sessions });
  } catch (err) { next(err); }
};

// GET /api/usher-attendance/usher/:id?service=&from=&to=  — one usher's history + totals
exports.getUsherAttendance = async (req, res, next) => {
  try {
    const { service, from, to } = req.query;
    const filter = { usherId: req.params.id };
    if (service) filter.service = service;
    if (from || to) filter.date = { ...(from && { $gte: from }), ...(to && { $lte: to }) };

    const sessions = await AttendanceSession.find(filter).sort({ date: -1, timeIn: -1 });
    const present = sessions.filter((s) => s.status === 'checked-in' || s.status === 'checked-out');
    const byService = {};
    sessions.forEach((s) => {
      const k = s.service || 'Other';
      byService[k] = byService[k] || { present: 0, absent: 0, late: 0 };
      if (s.status === 'absent') byService[k].absent++;
      else if (s.status !== 'excused') { byService[k].present++; if (s.isLate) byService[k].late++; }
    });

    res.json({
      success: true,
      data: {
        sessions,
        summary: {
          totalSessions: sessions.length,
          presentCount: present.length,
          absentCount: sessions.filter((s) => s.status === 'absent').length,
          lateCount: sessions.filter((s) => s.isLate).length,
          editedCount: sessions.filter((s) => s.editedBy).length,
          manualCount: sessions.filter((s) => s.isManualEntry).length
        },
        byService
      }
    });
  } catch (err) { next(err); }
};

// PATCH /api/usher-attendance/:id/time   { timeIn?, timeOut?, reason? }
// The original system-captured times are kept the first time a record is corrected.
exports.editTime = async (req, res, next) => {
  try {
    const { timeIn, timeOut, reason } = req.body;
    const session = await AttendanceSession.findById(req.params.id);
    if (!session) return bad(res, 'Session not found', 404);
    if (session.status === 'absent' || session.status === 'excused') return bad(res, 'An absent record has no time to correct');

    const newIn = timeIn ? new Date(timeIn) : null;
    const newOut = timeOut ? new Date(timeOut) : null;
    if ((newIn && isNaN(newIn)) || (newOut && isNaN(newOut))) return bad(res, 'Invalid date/time');
    const finalIn = newIn || session.timeIn;
    if (newOut && newOut < finalIn) return bad(res, 'Time out cannot be earlier than time in');

    if (!session.timeInOriginal) session.timeInOriginal = session.timeIn;
    if (session.timeOut && !session.timeOutOriginal) session.timeOutOriginal = session.timeOut;

    if (newIn) { session.timeIn = newIn; session.timeInDisplay = fmtTime(newIn); session.date = dateStr(newIn); }
    if (newOut) {
      session.timeOut = newOut; session.timeOutDisplay = fmtTime(newOut);
      session.status = 'checked-out';
      session.durationMinutes = Math.round((newOut - session.timeIn) / 60000);
    } else if (newIn && session.timeOut) {
      session.durationMinutes = Math.round((session.timeOut - session.timeIn) / 60000);
    }

    session.editedBy = req.user ? req.user._id : null;
    session.editedAt = new Date();
    session.editReason = reason || '';
    await session.save();

    await log({ user: req.user, action: 'update', module: 'attendance', recordId: session._id, details: `Time corrected for ${session.usherName}${reason ? ' — ' + reason : ''}` });
    res.json({ success: true, data: session });
  } catch (err) { next(err); }
};

// POST /api/usher-attendance/manual   { usherId, service, section, timeIn, timeOut?, reason?, date? }
// For an usher who never checked in (forgot, phone problem, ...).
exports.addManual = async (req, res, next) => {
  try {
    const { usherId, service, section, serviceId, sectionId, timeIn, timeOut, reason, date } = req.body;
    const usher = await Usher.findById(usherId);
    if (!usher) return bad(res, 'Usher not found', 404);
    if (!timeIn) return bad(res, 'Time in is required');

    const inDate = new Date(timeIn);
    const outDate = timeOut ? new Date(timeOut) : null;
    if (isNaN(inDate) || (outDate && isNaN(outDate))) return bad(res, 'Invalid date/time');
    if (outDate && outDate < inDate) return bad(res, 'Time out cannot be earlier than time in');

    const session = await AttendanceSession.create({
      usherId, serviceId: serviceId || null, sectionId: sectionId || null,
      usherName: usher.name, usherCode: usher.usherCode, department: usher.department,
      service: service || '', section: section || '',
      date: date || dateStr(inDate),
      timeIn: inDate, timeInDisplay: fmtTime(inDate), timeInOriginal: inDate,
      ...(outDate && { timeOut: outDate, timeOutDisplay: fmtTime(outDate), timeOutOriginal: outDate, durationMinutes: Math.round((outDate - inDate) / 60000) }),
      status: outDate ? 'checked-out' : 'checked-in',
      isManualEntry: true,
      editedBy: req.user ? req.user._id : null, editedAt: new Date(), editReason: reason || 'Manual entry'
    });

    await log({ user: req.user, action: 'create', module: 'attendance', recordId: session._id, details: `Manual entry added for ${usher.name}` });
    res.status(201).json({ success: true, data: session });
  } catch (err) { next(err); }
};

// DELETE /api/usher-attendance/:id
exports.deleteSession = async (req, res, next) => {
  try {
    const session = await AttendanceSession.findByIdAndDelete(req.params.id);
    if (!session) return bad(res, 'Session not found', 404);
    await log({ user: req.user, action: 'delete', module: 'attendance', recordId: session._id, details: `Attendance record deleted for ${session.usherName}` });
    res.json({ success: true });
  } catch (err) { next(err); }
};

// POST /api/usher-attendance/finalize-absentees   { service, date?, force? }
// Marks every Active usher with no record for that service and day as absent. Safe to run twice.
exports.finalizeAbsentees = async (req, res, next) => {
  try {
    const { service, date, force } = req.body;
    const cfg = SERVICE_CUTOFFS[service];
    if (!cfg) return bad(res, `Absences can only be finalized for: ${Object.keys(SERVICE_CUTOFFS).join(', ')}`);

    const targetDate = date || today();
    if (!force && targetDate === today() && !isPastCutoff(new Date(), cfg.absentAfter)) {
      return bad(res, `The cutoff (${cfg.absentAfter}) hasn't passed yet. Tick "finalize now anyway" to override.`);
    }

    const active = await Usher.find({ status: 'Active' }).select('_id name usherCode department');
    const hasRecord = new Set((await AttendanceSession.find({ date: targetDate, service }).distinct('usherId')).map(String));
    const toMark = active.filter((u) => !hasRecord.has(String(u._id)));
    if (!toMark.length) return res.json({ success: true, count: 0, data: [], message: 'Nobody to mark absent — everyone is accounted for.' });

    const docs = toMark.map((u) => ({
      usherId: u._id, usherName: u.name, usherCode: u.usherCode, department: u.department,
      service, date: targetDate, status: 'absent', markedBy: 'admin',
      markedByUser: req.user ? req.user._id : null, cutoffTime: cfg.absentAfter
    }));

    let inserted = [];
    try { inserted = await AttendanceSession.insertMany(docs, { ordered: false }); }
    catch (bulkErr) { if (bulkErr.writeErrors) inserted = bulkErr.insertedDocs || []; else throw bulkErr; }

    await log({ user: req.user, action: 'create', module: 'attendance', details: `${inserted.length} usher(s) marked absent for ${service} on ${targetDate}` });
    res.status(201).json({ success: true, count: inserted.length, data: inserted });
  } catch (err) { next(err); }
};

exports._test = { isPastCutoff, manilaMinutes, dateStr };
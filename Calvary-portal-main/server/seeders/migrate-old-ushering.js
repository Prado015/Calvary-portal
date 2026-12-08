// Copies the data from the OLD ushering system (its own MongoDB) into the new Calvary portal database,
// and makes sure the "Ushering Team" portal exists.
//
//   1. In server/.env add the old connection string:   OLD_MONGO_URI=<the MONGODB_URI from the old calvary-backend/.env>
//   2. cd server
//        npm run migrate:ushering -- --dry     # preview: counts and conflicts only, writes nothing
//        npm run migrate:ushering              # do it
//
// What moves: login accounts, ushers, visitors, water baptism records, daily head-count records.
// Safe to re-run — anything already copied is skipped. The OLD database is only ever read, never changed.
require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });

const DEPT = { name: 'Ushering Team', slug: 'ushering', description: 'Church-wide visitor desk, counter, ushers and baptism', portalType: 'ushering', active: true };
// These roles keep church-wide access (no ministry), like your current admin account. Everyone else is placed in the Ushering portal.
const CHURCH_WIDE_ROLES = ['super_admin', 'head_usher'];

const str = (v) => (v == null ? '' : String(v)).trim();
const oid = (v) => (v ? String(v) : '');

function visitorNumberFormatter(startAfter) {
  let n = startAfter;
  return () => `VIS-${String(++n).padStart(5, '0')}`;
}

// Old visitor document -> new Visitor document (raw, so the original timestamps are kept).
function mapVisitor(o, ctx) {
  const yn = (v, d) => { const s = str(v).toLowerCase(); return s === 'yes' || s === 'no' ? s : d; };
  const deptName = str(o.assignedDepartment).toLowerCase();
  const dept = deptName ? ctx.deptByName.get(deptName) : null;
  return {
    name: str(o.name), contact: str(o.contact), email: '', address: str(o.address),
    date: str(o.date),
    firstTime: yn(o.firstTime, 'no'),
    prayerRequest: str(o.prayerRequest),
    invitedBy: str(o.guestOf),
    serviceName: str(o.serviceType),
    notes: '',
    gender: ['Male', 'Female'].includes(o.gender) ? o.gender : '',
    age: typeof o.age === 'number' ? o.age : null,
    civilStatus: str(o.civilStatus),
    visitorType: str(o.visitorType),
    churchAffiliation: o.churchAffiliation && o.churchAffiliation !== 'None' ? str(o.churchAffiliation) : '',
    churchName: str(o.churchName), churchCity: str(o.churchCity), pastorName: str(o.pastorName),
    interests: Array.isArray(o.interests) ? o.interests : [],
    needsFollowUp: yn(o.needsFollowUp, 'yes'),
    discipleshipStage: o.discipleshipStage || 'Visitor',
    nextFollowUpDate: o.nextFollowUpDate || null,
    followUpWorker: str(o.assignedFollowUpWorkerName),
    followUpTimeline: (o.followUpTimeline || []).map((t) => ({ date: t.date, title: t.title || '', subtitle: t.subtitle || '', author: t.author || '' })),
    department: dept || null,                // unmatched or blank = lands in the visitors inbox
    cellgroup: null,
    assignedUsher: o.assignedUsher || null,
    registeredBy: ctx.userMap.get(oid(o.registeredBy)) || null,
    source: 'ushering',
    externalId: 'legacy:' + oid(o._id),
    assignedAt: dept ? (o.updatedAt || o.createdAt || null) : null,
    assignedBy: null,
    createdAt: o.createdAt || new Date(), updatedAt: o.updatedAt || o.createdAt || new Date(), __v: 0
  };
}

async function main() {
  const dry = process.argv.includes('--dry');
  const oldUri = process.env.OLD_MONGO_URI;
  if (!oldUri) { console.error('Add OLD_MONGO_URI=... (the old system\'s MONGODB_URI) to server/.env first.'); process.exit(1); }

  const mongoose = require('mongoose');
  const connectDB = require('../config/db');
  const Department = require('../models/Department');
  const User = require('../models/User');
  const Usher = require('../models/Usher');
  const Visitor = require('../models/Visitor');
  const WaterBaptism = require('../models/WaterBaptism');
  const AttendanceCounter = require('../models/AttendanceCounter');

  await connectDB();
  const oldConn = await mongoose.createConnection(oldUri).asPromise();
  const names = (await oldConn.db.listCollections().toArray()).map((c) => c.name);
  const oldCol = (...cands) => { const n = cands.find((c) => names.includes(c)); return n ? oldConn.db.collection(n) : null; };
  console.log(`Old database "${oldConn.db.databaseName}" collections: ${names.join(', ') || '(none)'}`);
  console.log(dry ? '— DRY RUN: nothing will be written —' : '— Copying —');

  const stats = {};
  const bump = (k, f) => { stats[k] = stats[k] || { copied: 0, existing: 0, conflict: 0 }; stats[k][f]++; };

  // 1. the Ushering Team portal
  let dept = await Department.findOne({ $or: [{ slug: DEPT.slug }, { portalType: 'ushering' }] });
  if (!dept) {
    if (dry) console.log('[dry] would create the "Ushering Team" department');
    else { dept = await Department.create(DEPT); console.log(`Created department "${dept.name}" -> /portal/${dept.slug}`); }
  } else {
    if (dept.portalType !== 'ushering' || !dept.active) {
      if (!dry) { dept.portalType = 'ushering'; dept.active = true; await dept.save(); }
      console.log(`${dry ? '[dry] would switch' : 'Switched'} "${dept.name}" to portal type Ushering team (active)`);
    } else console.log(`Department "${dept.name}" already set up -> /portal/${dept.slug}`);
  }
  const portalId = dept ? dept._id : null;

  // 2. login accounts (same ids, password hashes copied as-is so people keep their passwords)
  const userMap = new Map(); // old id -> id in the new database
  const uCol = oldCol('users');
  if (uCol) for (const u of await uCol.find({}).toArray()) {
    const email = str(u.email).toLowerCase();
    const found = await User.collection.findOne({ email });
    if (found) { userMap.set(oid(u._id), found._id); bump('users', 'existing'); continue; }
    userMap.set(oid(u._id), u._id);
    bump('users', 'copied');
    if (dry) continue;
    await User.collection.insertOne({
      _id: u._id, firstName: u.firstName, lastName: u.lastName, email, passwordHash: u.passwordHash,
      role: u.role || 'viewer', status: u.status === 'inactive' ? 'inactive' : 'active', position: '',
      department: CHURCH_WIDE_ROLES.includes(u.role) ? null : portalId, cellgroup: null,
      createdAt: u.createdAt || new Date(), updatedAt: u.updatedAt || new Date(), __v: 0
    });
  }

  // 3. ushers
  const sCol = oldCol('ushers');
  if (sCol) for (const s of await sCol.find({}).toArray()) {
    if (await Usher.collection.findOne({ _id: s._id })) { bump('ushers', 'existing'); continue; }
    if (s.usherCode && await Usher.collection.findOne({ usherCode: s.usherCode })) { bump('ushers', 'conflict'); console.log(`  usher ${s.usherCode} already exists with a different record — skipped`); continue; }
    bump('ushers', 'copied');
    if (!dry) await Usher.collection.insertOne({ ...s, userId: s.userId ? (userMap.get(oid(s.userId)) || null) : null });
  }

  // 4. visitors (new visitor numbers, in the order they were registered; they land in the inbox unless the old
  //    "assigned department" matches a ministry by name)
  const deptByName = new Map();
  for (const d of await Department.find({}, 'name slug').lean()) { deptByName.set(d.name.toLowerCase(), d._id); deptByName.set(d.slug.toLowerCase(), d._id); }
  const maxNum = (await Visitor.find({ visitorNumber: /^VIS-\d+$/ }, 'visitorNumber').lean())
    .reduce((m, v) => Math.max(m, parseInt(v.visitorNumber.slice(4), 10) || 0), 0);
  const nextNumber = visitorNumberFormatter(maxNum);
  const vCol = oldCol('visitors');
  if (vCol) for (const v of await vCol.find({}).sort({ createdAt: 1, _id: 1 }).toArray()) {
    if (await Visitor.collection.findOne({ externalId: 'legacy:' + oid(v._id) })) { bump('visitors', 'existing'); continue; }
    if (!str(v.name) || !str(v.date)) { bump('visitors', 'conflict'); console.log(`  visitor ${v._id} has no name or date — skipped`); continue; }
    bump('visitors', 'copied');
    if (!dry) await Visitor.collection.insertOne({ ...mapVisitor(v, { userMap, deptByName }), visitorNumber: nextNumber() });
  }

  // 5. water baptism records
  const bCol = oldCol('waterbaptisms', 'waterbaptism', 'baptisms');
  if (bCol) for (const b of await bCol.find({}).toArray()) {
    if (await WaterBaptism.collection.findOne({ _id: b._id })) { bump('baptisms', 'existing'); continue; }
    bump('baptisms', 'copied');
    if (!dry) await WaterBaptism.collection.insertOne({ ...b, encodedBy: b.encodedBy ? (userMap.get(oid(b.encodedBy)) || null) : null });
  }

  // 6. daily head counts (one per date)
  const cCol = oldCol('attendancecounters', 'attendancecounter');
  if (cCol) for (const c of await cCol.find({}).toArray()) {
    if (await AttendanceCounter.collection.findOne({ date: c.date })) { bump('counters', 'existing'); continue; }
    bump('counters', 'copied');
    if (!dry) await AttendanceCounter.collection.insertOne(c);
  }

  console.log(`\n${dry ? 'Would copy' : 'Copied'}:`);
  for (const [k, s] of Object.entries(stats)) console.log(`  ${k.padEnd(9)} ${String(s.copied).padStart(5)} new   ${String(s.existing).padStart(5)} already there   ${String(s.conflict).padStart(3)} skipped`);
  const left = names.filter((n) => !['users', 'ushers', 'visitors', 'waterbaptisms', 'attendancecounters'].includes(n));
  if (left.length) console.log(`\nNot copied (the new portal has no screens for these yet): ${left.join(', ')}`);
  await oldConn.close(); await mongoose.disconnect();
}

if (require.main === module) main().catch((e) => { console.error(e); process.exit(1); });
module.exports = { mapVisitor, visitorNumberFormatter };
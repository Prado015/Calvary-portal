// Data scoping. What a person can touch depends on their account:
//   account has a cellgroup (leaders)  -> only that cellgroup
//   account has a ministry (portal)    -> only that ministry
//   neither (admin back office)        -> everything
const Department = require('../models/Department');
const idOf = (v) => (v && v._id ? String(v._id) : v ? String(v) : '');

function canAccessDepartment(user, departmentId) {
  if (!user.department) return true;
  return String(user.department) === idOf(departmentId);
}

function canAccessCellgroup(user, cellgroup) {
  if (!canAccessDepartment(user, cellgroup && cellgroup.department)) return false;
  if (user.cellgroup) return idOf(cellgroup) === String(user.cellgroup);
  return true;
}

// `member` may have department / cellgroup as ids or populated documents.
function canAccessMember(user, member) {
  if (!canAccessDepartment(user, member.department)) return false;
  if (user.cellgroup) return idOf(member.cellgroup) === String(user.cellgroup);
  return true;
}

// Mongo filter fragment to merge into any Member query.
function memberScope(user) {
  const f = {};
  if (user.department) f.department = user.department;
  if (user.cellgroup) f.cellgroup = user.cellgroup;
  return f;
}

// Is this ministry the ushering team's portal? (cached briefly — it almost never changes)
const typeCache = new Map();
async function departmentType(departmentId) {
  const key = idOf(departmentId);
  const hit = typeCache.get(key);
  if (hit && Date.now() - hit.at < 60000) return hit.type;
  const d = await Department.findById(key, 'portalType').lean();
  const type = d ? d.portalType || 'ministry' : null;
  typeCache.set(key, { type, at: Date.now() });
  return type;
}

// The ushering team = church-wide accounts (no ministry) and accounts that belong to the ushering portal.
async function isUsheringTeam(user) {
  if (!user.department) return true;
  return (await departmentType(user.department)) === 'ushering';
}

// Visitors are church-wide for the ushering team; every other ministry only ever sees its own visitors.
const isChurchWide = isUsheringTeam;

module.exports = { canAccessDepartment, canAccessCellgroup, canAccessMember, memberScope, isUsheringTeam, isChurchWide };
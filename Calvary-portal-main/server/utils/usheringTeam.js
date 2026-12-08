// The ushering team = church-wide accounts (no ministry) + accounts that belong to the portal whose
// Department "portal type" is "Ushering team". Everyone else (Youth, LM, AMM ...) is a regular ministry.
const Department = require('../models/Department');

// Who may change things on the ushering pages (everyone on the team may view).
const ROLES = {
  REGISTER:     ['super_admin', 'head_usher', 'usher_secretary', 'usher'],                      // register / assign visitors, follow-up notes
  ROSTER_WRITE: ['super_admin', 'head_usher'],                                                  // add / edit ushers (same as before)
  BAPTISM_WRITE: ['super_admin', 'head_usher', 'usher_secretary'],
  COUNTER_WRITE: ['super_admin', 'head_usher', 'usher_secretary', 'usher', 'counter_staff'],
  VISITOR_DELETE: ['super_admin', 'head_usher']
};

const cache = new Map();
async function departmentType(departmentId) {
  const key = String(departmentId && departmentId._id ? departmentId._id : departmentId);
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < 60000) return hit.type; // cached for a minute — it almost never changes
  const d = await Department.findById(key, 'portalType').lean();
  const type = d ? d.portalType || 'ministry' : null;
  cache.set(key, { type, at: Date.now() });
  return type;
}

async function isUsheringTeam(user) {
  if (!user.department) return true;
  return (await departmentType(user.department)) === 'ushering';
}

// Route gate:  requireTeam()  -> any ushering-team member;   requireTeam('super_admin', 'head_usher') -> only those roles on the team.
const requireTeam = (...roles) => async (req, res, next) => {
  try {
    if (!(await isUsheringTeam(req.user)) || (roles.length && !roles.includes(req.user.role))) {
      return res.status(403).json({ success: false, message: 'Forbidden — this is for the ushering team' });
    }
    next();
  } catch (err) { next(err); }
};

module.exports = { ROLES, isUsheringTeam, requireTeam };
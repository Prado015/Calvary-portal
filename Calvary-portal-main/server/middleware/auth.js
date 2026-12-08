const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { can } = require('../utils/permissions');
const { isUsheringTeam } = require('../utils/access');

exports.protect = async (req, res, next) => {
  try {
    const header = req.headers.authorization;
    if (!header?.startsWith('Bearer ')) {
      return res.status(401).json({ success: false, message: 'Not authorized — no token' });
    }
    const token = header.split(' ')[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(decoded.id);
    if (!user || user.status !== 'active') {
      return res.status(401).json({ success: false, message: 'Not authorized' });
    }
    req.user = user;
    next();
  } catch (err) {
    res.status(401).json({ success: false, message: 'Not authorized — invalid token' });
  }
};

// Exact role list (still used for church-wide admin actions).
exports.authorize = (...roles) => (req, res, next) => {
  if (!roles.includes(req.user.role)) {
    return res.status(403).json({ success: false, message: 'Forbidden — insufficient role' });
  }
  next();
};

// Page-based access from utils/permissions.js:  requirePage('members', 'manage')
exports.requirePage = (page, level = 'view') => (req, res, next) => {
  if (!can(req.user, page, level)) {
    return res.status(403).json({ success: false, message: 'Forbidden — your role does not have access to this' });
  }
  next();
};

// The ushering team's pages: needs the page permission AND membership of the ushering team,
// so another ministry's secretary can never reach church-wide visitors or check-ins.
exports.requireUshering = (page, level = 'view') => async (req, res, next) => {
  try {
    if (!can(req.user, page, level) || !(await isUsheringTeam(req.user))) {
      return res.status(403).json({ success: false, message: 'Forbidden — this is for the ushering team' });
    }
    next();
  } catch (err) { next(err); }
};
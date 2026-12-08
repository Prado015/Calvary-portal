const router = require('express').Router();
const ctrl = require('../controllers/visitorController');
const { protect } = require('../middleware/auth');
const { can } = require('../utils/permissions');                 
const { isUsheringTeam } = require('../utils/access');

// A ministry's own officers use the 'visitors' page (the controller limits them to their ministry);
// the ushering team uses 'usher_visitors' (church-wide) — and only if they really are on the ushering team.
const visitors = (level) => async (req, res, next) => {
  try {
    if (can(req.user, 'visitors', level)) return next();
    if (can(req.user, 'usher_visitors', level) && (await isUsheringTeam(req.user))) return next();
    res.status(403).json({ success: false, message: 'Forbidden — your role does not have access to this' });
  } catch (err) { next(err); }
};

router.get('/', protect, visitors('view'), ctrl.getVisitors);
router.get('/unassigned-count', protect, visitors('view'), ctrl.unassignedCount);
router.put('/:id/assign', protect, visitors('manage'), ctrl.assignVisitor);
router.post('/:id/timeline', protect, visitors('manage'), ctrl.addTimeline);
router.post('/', protect, visitors('manage'), ctrl.createVisitor);
router.put('/:id', protect, visitors('manage'), ctrl.updateVisitor);
router.delete('/:id', protect, visitors('manage'), ctrl.deleteVisitor);

module.exports = router;
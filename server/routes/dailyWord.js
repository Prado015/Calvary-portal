const router = require('express').Router();
const ctrl = require('../controllers/dailyWordController');
const { protect, authorize } = require('../middleware/auth');

// Church-wide: the same verse for every ministry. Any signed-in user can read today's verse.
router.get('/today', protect, ctrl.getToday);

// Administration — system administrators only.
const admin = [protect, authorize('super_admin', 'head_usher')];
router.get('/settings', ...admin, ctrl.getSettings);
router.put('/settings', ...admin, ctrl.updateSettings);
router.get('/preview', ...admin, ctrl.preview);
router.get('/', ...admin, ctrl.list);
router.post('/', ...admin, ctrl.create);
router.put('/:id', ...admin, ctrl.update);
router.delete('/:id', ...admin, ctrl.remove);

module.exports = router;

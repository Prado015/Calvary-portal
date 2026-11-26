const router = require('express').Router();
const ctrl = require('../controllers/usherController');
const { protect, authorize, requireUshering } = require('../middleware/auth');

router.get('/', protect, requireUshering('usher_roster', 'view'), ctrl.getUshers);
router.get('/active', protect, requireUshering('usher_roster', 'view'), ctrl.getActiveUshers);
router.get('/:id', protect, requireUshering('usher_roster', 'view'), ctrl.getUsher);
router.post('/', protect, requireUshering('usher_roster', 'manage'), ctrl.createUsher);
router.put('/:id', protect, requireUshering('usher_roster', 'manage'), ctrl.updateUsher);
router.delete('/:id', protect, authorize('super_admin'), ctrl.deleteUsher);

module.exports = router;
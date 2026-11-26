const router = require('express').Router();
const ctrl = require('../controllers/baptismController');
const { protect, authorize, requireUshering } = require('../middleware/auth');

router.get('/', protect, requireUshering('usher_baptism', 'view'), ctrl.getBaptisms);
router.post('/', protect, requireUshering('usher_baptism', 'manage'), ctrl.createBaptism);
router.put('/:id', protect, requireUshering('usher_baptism', 'manage'), ctrl.updateBaptism);
router.delete('/:id', protect, authorize('super_admin'), ctrl.deleteBaptism);

module.exports = router;
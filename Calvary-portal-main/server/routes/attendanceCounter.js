const router = require('express').Router();
const ctrl = require('../controllers/attendanceCounterController');
const { protect, requireUshering } = require('../middleware/auth');

// The headcount clicker used at the door.
router.get('/counter', protect, requireUshering('usher_counter', 'view'), ctrl.getCounter);
router.post('/counter/increment', protect, requireUshering('usher_counter', 'mark'), ctrl.incrementCounter);

module.exports = router;
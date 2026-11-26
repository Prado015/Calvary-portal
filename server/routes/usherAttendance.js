// routes/usherAttendance.js — mounted at /api/usher-attendance
const router = require('express').Router();
const ctrl = require('../controllers/usherAttendanceController');
const { protect, requireUshering } = require('../middleware/auth');

router.get('/live', protect, requireUshering('usher_attendance', 'view'), ctrl.getLive);
router.get('/history', protect, requireUshering('usher_attendance', 'view'), ctrl.getHistory);
router.get('/usher/:id', protect, requireUshering('usher_attendance', 'view'), ctrl.getUsherAttendance);

router.post('/checkin', protect, requireUshering('usher_attendance', 'mark'), ctrl.checkIn);
router.post('/checkout', protect, requireUshering('usher_attendance', 'mark'), ctrl.checkOut);

router.post('/finalize-absentees', protect, requireUshering('usher_attendance', 'manage'), ctrl.finalizeAbsentees);
router.post('/manual', protect, requireUshering('usher_attendance', 'manage'), ctrl.addManual);
router.patch('/:id/time', protect, requireUshering('usher_attendance', 'manage'), ctrl.editTime);
router.delete('/:id', protect, requireUshering('usher_attendance', 'manage'), ctrl.deleteSession);

module.exports = router;
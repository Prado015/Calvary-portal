const router = require('express').Router();
const ctrl = require('../controllers/departmentController');
const appearance = require('../controllers/departmentAppearanceController');
const express = require('express');
const { protect, authorize } = require('../middleware/auth');

// Logos / backgrounds / banners are sent as raw image bytes (up to 5 MB) — only on this route, so the app-wide 1 MB JSON limit is untouched.
const rawImage = express.raw({ type: ['image/jpeg', 'image/png', 'image/webp'], limit: '5mb' });
const brand = authorize('super_admin', 'head_usher', 'usher_secretary'); // the controller narrows portal managers to their own department

router.get('/public', ctrl.getPublicDepartments);
router.get('/by-slug/:slug', protect, ctrl.getDepartmentBySlug);
router.get('/', protect, ctrl.getDepartments);

// Appearance & Branding
router.get('/:id/image/:kind', appearance.getImage);
router.put('/:id/appearance', protect, brand, appearance.updateAppearance);
router.put('/:id/image/:kind', protect, brand, rawImage, appearance.uploadImage);
router.delete('/:id/image/:kind', protect, brand, appearance.deleteImage);

router.post('/', protect, authorize('super_admin'), ctrl.createDepartment);
router.put('/:id', protect, authorize('super_admin'), ctrl.updateDepartment);
router.delete('/:id', protect, authorize('super_admin'), ctrl.deleteDepartment);

module.exports = router;

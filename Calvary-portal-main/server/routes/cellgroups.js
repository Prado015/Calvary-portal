const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/cellgroupController');
const appearance = require('../controllers/cellgroupAppearanceController');
const { protect, authorize } = require('../middleware/auth');

const manage = authorize('super_admin', 'head_usher', 'usher_secretary');
// Header backgrounds / logos are sent as raw image bytes (not JSON), up to 5 MB — only on this route, so the app-wide 1 MB JSON limit is untouched.
const rawImage = express.raw({ type: ['image/jpeg', 'image/png', 'image/webp'], limit: '5mb' });

// Public (no login): just id + name of a ministry's cellgroups, so leaders can pick theirs when registering.
router.get('/public', ctrl.getPublicCellgroups);
router.get('/', protect, ctrl.getCellgroups);
router.post('/', protect, authorize('super_admin', 'head_usher'), ctrl.createCellgroup);

// Cellgroup look & feel (description, motto, header background, logo)
router.get('/:id/image/:kind', appearance.getImage); // signed link instead of a login header, like member photos
router.put('/:id/appearance', protect, manage, appearance.updateAppearance);
router.put('/:id/image/:kind', protect, manage, rawImage, appearance.uploadImage);
router.delete('/:id/image/:kind', protect, manage, appearance.deleteImage);

router.put('/:id', protect, authorize('super_admin', 'head_usher', 'usher_secretary'), ctrl.updateCellgroup);
router.delete('/:id', protect, authorize('super_admin'), ctrl.deleteCellgroup);

module.exports = router;

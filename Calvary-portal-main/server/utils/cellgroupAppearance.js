// Built-in header backgrounds (files live in client/public/backgrounds). Ids are whitelisted here so a request can't store arbitrary paths.
const PRESETS = ['sunrise-mountains', 'lake-dawn', 'night-sky', 'golden-field'];
// 'none' = deliberately no image (plain branded header). Empty string = the default image.
const NO_BACKGROUND = 'none';

const DEFAULT_APPEARANCE = {
  logoUrl: '', backgroundImageUrl: '', backgroundPreset: '', backgroundPosition: '50% 50%', backgroundSize: 'cover',
  overlayEnabled: true, overlayOpacity: 35, blur: 0, motto: '', scriptureReference: ''
};

// Always returns a complete appearance object, whatever an older document contains.
const withDefaults = (a) => ({ ...DEFAULT_APPEARANCE, ...(a && typeof a.toObject === 'function' ? a.toObject() : a || {}) });

module.exports = { PRESETS, NO_BACKGROUND, DEFAULT_APPEARANCE, withDefaults };

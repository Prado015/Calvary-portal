// server/utils/permissions.js — can(user, page, level): view < mark < manage
const LEVELS = { view: 1, mark: 2, manage: 3 };
const ALL = ['super_admin', 'head_usher', 'usher_secretary', 'usher', 'counter_staff', 'viewer'];
const PAGES = {
  usher_counter:    { view: ALL, mark: ['super_admin', 'head_usher', 'usher_secretary', 'usher', 'counter_staff'] },
  usher_roster:     { view: ALL, manage: ['super_admin', 'head_usher'] },
  usher_baptism:    { view: ALL, manage: ['super_admin', 'head_usher', 'usher_secretary'] },
  usher_attendance: { view: ALL, mark: ['super_admin', 'head_usher', 'usher_secretary', 'usher'], manage: ['super_admin', 'head_usher'] },
  usher_visitors:   { view: ALL, manage: ['super_admin', 'head_usher', 'usher_secretary', 'usher'] },
  visitors:         { view: ALL, manage: ['super_admin', 'head_usher', 'usher_secretary'] }
};

function can(user, page, level = 'view') {
  if (!user || !user.role) return false;
  if (user.role === 'super_admin') return true;
  const need = LEVELS[level], rules = PAGES[page];
  if (!need || !rules) return false;
  return Object.entries(rules).some(([lvl, roles]) => roles.includes(user.role) && LEVELS[lvl] >= need);
}

module.exports = { can, PAGES, LEVELS };

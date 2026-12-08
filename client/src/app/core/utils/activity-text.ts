// Turns an activity-log row ({ action, module }) into a readable phrase: "added a member", "signed in", ...
const VERB: Record<string, string> = { create: 'added', update: 'updated', delete: 'deleted', login: 'signed in', logout: 'signed out' };
const NOUN: Record<string, string> = {
  members: 'a member', visitors: 'a visitor', ushers: 'an usher', users: 'a user account', departments: 'a ministry',
  cellgroups: 'a cellgroup', 'cellgroup-activities': 'a cellgroup activity', 'cellgroup-funds': 'an MTM Fund record',
  attendance: 'an attendance record', services: 'a service', 'service-types': 'a service type', baptism: 'a baptism report',
  followup: 'a follow-up note', messages: 'a message', 'daily-word': 'a Daily Word verse', auth: 'their account'
};

export function describeActivity(a: { action: string; module: string }): string {
  if (a.action === 'login' || a.action === 'logout') return VERB[a.action];
  const verb = VERB[a.action] || a.action;
  return `${verb} ${NOUN[a.module] || a.module}`;
}
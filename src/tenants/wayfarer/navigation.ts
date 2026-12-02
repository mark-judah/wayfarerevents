/** The Wayfarer role family a signed-in user belongs to. */
export type WayfarerRole =
  | 'director'
  | 'admin'
  | 'security'
  | 'eventManager'
  | 'finance'
  | 'hrManager'
  | 'casual'
  | 'guard'
  | 'securitySupervisor'
  | 'default';

export type TabName =
  | 'home'
  | 'events'
  | 'assignments'
  | 'enquiries'
  | 'casuals'
  | 'claims'
  | 'more'
  | 'pay'
  | 'gate'
  | 'overview';

export type WayfarerTab = {
  name: TabName;
  label: string;
  icon: string;
  activeIcon: string;
};

/** Every tab the app can show, keyed by route name inside app/(tabs). */
export const TAB_CATALOG: Record<TabName, WayfarerTab> = {
  home: { name: 'home', label: 'Home', icon: 'home-outline', activeIcon: 'home' },
  events: { name: 'events', label: 'Events', icon: 'calendar-outline', activeIcon: 'calendar' },
  assignments: {
    name: 'assignments',
    label: 'My events',
    icon: 'calendar-outline',
    activeIcon: 'calendar',
  },
  enquiries: {
    name: 'enquiries',
    label: 'Enquiries',
    icon: 'mail-outline',
    activeIcon: 'mail',
  },
  casuals: {
    name: 'casuals',
    label: 'Casuals',
    icon: 'person-add-outline',
    activeIcon: 'person-add',
  },
  claims: {
    name: 'claims',
    label: 'Claims',
    icon: 'document-text-outline',
    activeIcon: 'document-text',
  },
  more: { name: 'more', label: 'More', icon: 'grid-outline', activeIcon: 'grid' },
  pay: { name: 'pay', label: 'Pay', icon: 'cash-outline', activeIcon: 'cash' },
  gate: {
    name: 'gate',
    label: 'Gate',
    icon: 'shield-checkmark-outline',
    activeIcon: 'shield-checkmark',
  },
  overview: {
    name: 'overview',
    label: 'Overview',
    icon: 'people-outline',
    activeIcon: 'people',
  },
};

export const ALL_TABS: TabName[] = [
  'home',
  'events',
  'assignments',
  'enquiries',
  'casuals',
  'claims',
  'more',
  'pay',
  'gate',
  'overview',
];

const DIRECTOR_TABS: TabName[] = ['home', 'events', 'enquiries', 'casuals', 'claims', 'more'];

const ROLE_TABS: Record<WayfarerRole, TabName[]> = {
  director: DIRECTOR_TABS,
  admin: DIRECTOR_TABS,
  security: ['gate', 'more'],
  eventManager: ['home', 'events', 'enquiries', 'claims', 'more'],
  hrManager: ['home', 'casuals', 'more'],
  finance: ['home', 'claims', 'pay', 'more'],
  casual: ['home', 'assignments', 'claims', 'pay', 'more'],
  guard: ['home', 'gate', 'more'],
  securitySupervisor: ['home', 'overview', 'gate', 'more'],
  default: ['home', 'events', 'claims', 'more'],
};

/**
 * Standard Frappe roles stand in until the six Wayfarer roles are created.
 * Stronger roles are checked first, so the generic `Employee` role every staff
 * account carries never downgrades a manager, guard or finance user.
 */
const ROLE_NAMES: [WayfarerRole, string[]][] = [
  ['director', ['Director', 'Wayfarer Director']],
  ['admin', ['Administrator', 'System Manager', 'Wayfarer Admin']],
  ['security', ['Security', 'Wayfarer Security']],
  ['securitySupervisor', ['Wayfarer Security Supervisor', 'Security Supervisor']],
  ['guard', ['Wayfarer Guard', 'Guard']],
  ['finance', ['Wayfarer Finance', 'Finance', 'Accounts Manager', 'Accounts User']],
  ['hrManager', ['HR Manager', 'Wayfarer HR Manager']],
  ['eventManager', ['Wayfarer Event Manager', 'Event Manager', 'Projects Manager', 'Projects User']],
  ['casual', ['Wayfarer Casual', 'Casual', 'Employee']],
];

export const ROLE_LABELS: Record<WayfarerRole, string> = {
  director: 'Director',
  admin: 'Administrator',
  security: 'Security',
  eventManager: 'Event Manager',
  finance: 'Finance',
  hrManager: 'HR Manager',
  casual: 'Casual',
  guard: 'Guard',
  securitySupervisor: 'Security Supervisor',
  default: 'Field User',
};

export function resolveRole(roles: string[]): WayfarerRole {
  const held = new Set(roles);
  for (const [role, names] of ROLE_NAMES) {
    if (names.some((name) => held.has(name))) return role;
  }
  return 'default';
}

/** The tabs a role's home screen offers, in display order. */
export function tabsForRole(role: WayfarerRole): WayfarerTab[] {
  return ROLE_TABS[role].map((name) => TAB_CATALOG[name]);
}

export function tabsForRoles(roles: string[]): WayfarerTab[] {
  return tabsForRole(resolveRole(roles));
}

/** Event money (order value, P&L, crew rates) is for the roles that plan or
 *  finance events. Field roles see their own work, not the event portfolio. */
export function canViewEvents(role: WayfarerRole): boolean {
  return (
    role === 'director' ||
    role === 'admin' ||
    role === 'eventManager' ||
    role === 'finance' ||
    role === 'default'
  );
}

/** Enquiries are for the Director desk and the event/project planners. */
export function canViewEnquiries(role: WayfarerRole): boolean {
  return role === 'director' || role === 'admin' || role === 'eventManager';
}

export function canCreateEnquiries(role: WayfarerRole): boolean {
  return role === 'director' || role === 'admin' || role === 'eventManager';
}

export function canCreateEvents(role: WayfarerRole): boolean {
  return role === 'director' || role === 'admin' || role === 'eventManager';
}

/** The casuals directory and attendance are shared with HR. */
export function canViewCasuals(role: WayfarerRole): boolean {
  return role === 'director' || role === 'admin' || role === 'hrManager';
}

export function canCreateCasuals(role: WayfarerRole): boolean {
  return role === 'director' || role === 'admin' || role === 'hrManager';
}

/** Only the Director's desk approves expense claims. */
export function canApproveClaims(role: WayfarerRole): boolean {
  return role === 'director' || role === 'admin';
}

/** Casuals file personal claims against their own event assignments. */
export function canFileOwnClaims(role: WayfarerRole): boolean {
  return role === 'casual';
}

/** The shared contact directory for people-facing desks. */
export function canViewContacts(role: WayfarerRole): boolean {
  return (
    role === 'director' ||
    role === 'admin' ||
    role === 'eventManager' ||
    role === 'hrManager'
  );
}

/** The gate log: security officers, their supervisors, and the Director desk. */
export function canViewSecurity(role: WayfarerRole): boolean {
  return (
    role === 'director' ||
    role === 'admin' ||
    role === 'security' ||
    role === 'guard' ||
    role === 'securitySupervisor'
  );
}

/** eAttendance is part of the Director's desk. */
export function canViewAttendance(role: WayfarerRole): boolean {
  return role === 'director' || role === 'admin' || role === 'hrManager';
}

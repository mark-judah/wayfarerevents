/** The Wayfarer role family a signed-in user belongs to. */
export type WayfarerRole =
  | 'director'
  | 'admin'
  | 'security'
  | 'projectManager'
  | 'finance'
  | 'hrManager'
  | 'casual'
  | 'guard'
  | 'securitySupervisor'
  | 'default';

export type TabName =
  | 'home'
  | 'events'
  | 'people'
  | 'finance'
  | 'master'
  | 'security'
  | 'assignments'
  | 'claims'
  | 'pay';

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
  people: { name: 'people', label: 'People', icon: 'people-outline', activeIcon: 'people' },
  finance: { name: 'finance', label: 'Finance', icon: 'wallet-outline', activeIcon: 'wallet' },
  master: {
    name: 'master',
    label: 'Master data',
    icon: 'file-tray-stacked-outline',
    activeIcon: 'file-tray-stacked',
  },
  security: {
    name: 'security',
    label: 'Security',
    icon: 'shield-checkmark-outline',
    activeIcon: 'shield-checkmark',
  },
  assignments: {
    name: 'assignments',
    label: 'My events',
    icon: 'calendar-outline',
    activeIcon: 'calendar',
  },
  claims: {
    name: 'claims',
    label: 'Claims',
    icon: 'document-text-outline',
    activeIcon: 'document-text',
  },
  pay: { name: 'pay', label: 'Pay', icon: 'cash-outline', activeIcon: 'cash' },
};

export const ALL_TABS: TabName[] = [
  'home',
  'events',
  'people',
  'finance',
  'master',
  'security',
  'assignments',
  'claims',
  'pay',
];

const MANAGEMENT_TABS: TabName[] = [
  'home',
  'events',
  'people',
  'finance',
  'master',
  'security',
];

const ROLE_TABS: Record<WayfarerRole, TabName[]> = {
  director: MANAGEMENT_TABS,
  admin: MANAGEMENT_TABS,
  projectManager: MANAGEMENT_TABS,
  security: ['security'],
  hrManager: ['home', 'people'],
  finance: ['home', 'finance', 'master'],
  casual: ['assignments', 'claims', 'pay'],
  guard: ['security'],
  securitySupervisor: ['security'],
  default: ['home', 'events', 'claims'],
};

/** Where a role lands after sign-in, unlocking, or a disallowed deep link. */
export function homeRouteForRole(role: WayfarerRole): string {
  const tabs = ROLE_TABS[role];
  return `/(tabs)/${tabs.includes('home') ? 'home' : tabs[0]}`;
}

/**
 * Standard Frappe roles stand in until the Wayfarer roles are created.
 * Stronger roles are checked first, so the generic `Employee` role every staff
 * account carries never downgrades a manager, guard or finance user. A Project
 * Manager (Projects Manager/User) outranks Finance and HR: they are the app's
 * admin and run the whole business from the phone.
 */
const ROLE_NAMES: [WayfarerRole, string[]][] = [
  ['director', ['Director', 'Wayfarer Director']],
  ['admin', ['Administrator', 'System Manager', 'Wayfarer Admin']],
  ['security', ['Security', 'Wayfarer Security']],
  ['securitySupervisor', ['Wayfarer Security Supervisor', 'Security Supervisor']],
  ['guard', ['Wayfarer Guard', 'Guard']],
  [
    'projectManager',
    [
      'Wayfarer Project Manager',
      'Project Manager',
      'Projects Manager',
      'Projects User',
      'Wayfarer Event Manager',
      'Event Manager',
    ],
  ],
  ['finance', ['Wayfarer Finance', 'Finance', 'Accounts Manager', 'Accounts User']],
  ['hrManager', ['HR Manager', 'Wayfarer HR Manager']],
  ['casual', ['Wayfarer Casual', 'Casual', 'Employee']],
];

export const ROLE_LABELS: Record<WayfarerRole, string> = {
  director: 'Director',
  admin: 'Administrator',
  security: 'Security',
  projectManager: 'Project Manager',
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

function isManagement(role: WayfarerRole): boolean {
  return role === 'director' || role === 'admin' || role === 'projectManager';
}

/** Event money (order value, P&L, crew rates) is for the roles that plan or
 *  finance events. Field roles see their own work, not the event portfolio. */
export function canViewEvents(role: WayfarerRole): boolean {
  return isManagement(role) || role === 'finance' || role === 'default';
}

/** Enquiries are for the management desk and the event/project planners. */
export function canViewEnquiries(role: WayfarerRole): boolean {
  return isManagement(role);
}

export function canCreateEnquiries(role: WayfarerRole): boolean {
  return isManagement(role);
}

export function canCreateEvents(role: WayfarerRole): boolean {
  return isManagement(role);
}

/** The people directory and attendance are shared with HR. */
export function canViewCasuals(role: WayfarerRole): boolean {
  return isManagement(role) || role === 'hrManager';
}

export function canCreateCasuals(role: WayfarerRole): boolean {
  return isManagement(role) || role === 'hrManager';
}

/** The Project Manager (the app's admin) and Director approve expense claims. */
export function canApproveClaims(role: WayfarerRole): boolean {
  return isManagement(role);
}

/** The Costs desk: expense claims, purchase orders, cost centres, breakages
 *  and the payment ledger. Project Manager (the app admin) runs the business
 *  from here; Finance has its own claims/pay tabs. */
export function canViewCosts(role: WayfarerRole): boolean {
  return isManagement(role);
}

/** Finance area: Sales, Costs and Payments for management and Finance. */
export function canViewFinance(role: WayfarerRole): boolean {
  return isManagement(role) || role === 'finance';
}

/** Claim payment is open to management and Finance; approval is management only. */
export function canPayClaims(role: WayfarerRole): boolean {
  return canApproveClaims(role) || role === 'finance';
}

/** Master data: customers, suppliers, items and cost centres. */
export function canViewMasterData(role: WayfarerRole): boolean {
  return isManagement(role) || role === 'finance';
}

/** Casuals file personal claims against their own event assignments. */
export function canFileOwnClaims(role: WayfarerRole): boolean {
  return role === 'casual';
}

/** The shared contact directory for people-facing desks. */
export function canViewContacts(role: WayfarerRole): boolean {
  return isManagement(role) || role === 'hrManager';
}

/** The gate log: security officers, their supervisors, and management. */
export function canViewSecurity(role: WayfarerRole): boolean {
  return (
    isManagement(role) ||
    role === 'security' ||
    role === 'guard' ||
    role === 'securitySupervisor'
  );
}

/** eAttendance is management and HR; team leaders mark attendance for their
 *  own led events from My events (a casual-only, server-checked flow). */
export function canViewAttendance(role: WayfarerRole): boolean {
  return isManagement(role) || role === 'hrManager';
}

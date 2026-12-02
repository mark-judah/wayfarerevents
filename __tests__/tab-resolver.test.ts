import {
  canApproveClaims,
  canCreateCasuals,
  canCreateEnquiries,
  canCreateEvents,
  canViewContacts,
  canFileOwnClaims,
  canViewAttendance,
  canViewCasuals,
  canViewEnquiries,
  canViewEvents,
  canViewSecurity,
  resolveRole,
  tabsForRole,
  tabsForRoles,
} from '@/src/tenants/wayfarer/navigation';

const names = (roles: string[]) => tabsForRoles(roles).map((t) => t.name);

describe('resolveRole', () => {
  it('maps the proposed Wayfarer roles', () => {
    expect(resolveRole(['Director'])).toBe('director');
    expect(resolveRole(['Administrator'])).toBe('admin');
    expect(resolveRole(['Security'])).toBe('security');
    expect(resolveRole(['Wayfarer Finance'])).toBe('finance');
    expect(resolveRole(['HR Manager'])).toBe('hrManager');
    expect(resolveRole(['Wayfarer Event Manager'])).toBe('eventManager');
    expect(resolveRole(['Wayfarer Casual', 'Employee'])).toBe('casual');
    expect(resolveRole(['Wayfarer Guard'])).toBe('guard');
    expect(resolveRole(['Wayfarer Security Supervisor'])).toBe('securitySupervisor');
  });

  it('falls back to standard Frappe roles while the Wayfarer roles do not exist', () => {
    expect(resolveRole(['Projects User'])).toBe('eventManager');
    expect(resolveRole(['Projects Manager', 'Employee'])).toBe('eventManager');
    expect(resolveRole(['Accounts User'])).toBe('finance');
    expect(resolveRole(['System Manager'])).toBe('admin');
  });

  it('does not let the generic Employee role override a stronger role', () => {
    expect(resolveRole(['Employee', 'Accounts Manager'])).toBe('finance');
    expect(resolveRole(['Employee'])).toBe('casual');
  });

  it('returns the safe default for no roles or unknown roles', () => {
    expect(resolveRole([])).toBe('default');
    expect(resolveRole(['Some Custom Role'])).toBe('default');
    expect(resolveRole(['Projects User'])).toBe('eventManager');
  });
});

describe('tabsForRole', () => {
  it('gives the Director and Administrator every built area', () => {
    const expected = ['home', 'events', 'enquiries', 'casuals', 'claims', 'more'];
    expect(tabsForRole('director').map((t) => t.name)).toEqual(expected);
    expect(tabsForRole('admin').map((t) => t.name)).toEqual(expected);
  });

  it('gives the Security role only the gate and More tabs', () => {
    expect(tabsForRole('security').map((t) => t.name)).toEqual(['gate', 'more']);
  });

  it('gives an event manager the field-operation tabs', () => {
    expect(tabsForRole('eventManager').map((t) => t.name)).toEqual([
      'home',
      'events',
      'enquiries',
      'claims',
      'more',
    ]);
  });

  it('gives finance money-focused tabs', () => {
    expect(tabsForRole('finance').map((t) => t.name)).toEqual(['home', 'claims', 'pay', 'more']);
  });

  it('gives the HR Manager the casuals desk and attendance from More', () => {
    expect(tabsForRole('hrManager').map((t) => t.name)).toEqual(['home', 'casuals', 'more']);
  });

  it('gives casuals and guards only what they need', () => {
    expect(tabsForRole('casual').map((t) => t.name)).toEqual([
      'home',
      'assignments',
      'claims',
      'pay',
      'more',
    ]);
    expect(tabsForRole('guard').map((t) => t.name)).toEqual(['home', 'gate', 'more']);
    expect(tabsForRole('securitySupervisor').map((t) => t.name)).toEqual([
      'home',
      'overview',
      'gate',
      'more',
    ]);
  });

  it('never returns duplicates and every tab has a label and icons', () => {
    for (const role of ['director', 'admin', 'security', 'eventManager', 'finance', 'hrManager', 'casual', 'guard', 'securitySupervisor', 'default'] as const) {
      const tabs = tabsForRole(role);
      expect(new Set(tabs.map((t) => t.name)).size).toBe(tabs.length);
      for (const tab of tabs) {
        expect(tab.label.length).toBeGreaterThan(2);
        expect(tab.icon).toContain('outline');
        expect(tab.activeIcon).not.toContain('outline');
      }
    }
  });
});

describe('canViewEvents', () => {
  it('allows the roles whose work needs event money', () => {
    expect(canViewEvents('director')).toBe(true);
    expect(canViewEvents('admin')).toBe(true);
    expect(canViewEvents('eventManager')).toBe(true);
    expect(canViewEvents('finance')).toBe(true);
    expect(canViewEvents('default')).toBe(true);
  });

  it('refuses field roles that only see their own work', () => {
    expect(canViewEvents('casual')).toBe(false);
    expect(canViewEvents('guard')).toBe(false);
    expect(canViewEvents('securitySupervisor')).toBe(false);
    expect(canViewEvents('security')).toBe(false);
    expect(canViewEvents('hrManager')).toBe(false);
  });
});

describe('security and attendance capabilities', () => {
  it('lets security staff reach the gate log', () => {
    for (const role of ['director', 'admin', 'security', 'guard', 'securitySupervisor'] as const) {
      expect(canViewSecurity(role)).toBe(true);
    }
    for (const role of ['eventManager', 'finance', 'hrManager', 'casual', 'default'] as const) {
      expect(canViewSecurity(role)).toBe(false);
    }
  });

  it('lets the Director and HR mark attendance', () => {
    expect(canViewAttendance('director')).toBe(true);
    expect(canViewAttendance('admin')).toBe(true);
    expect(canViewAttendance('hrManager')).toBe(true);
    for (const role of ['security', 'guard', 'securitySupervisor', 'eventManager', 'finance', 'casual', 'default'] as const) {
      expect(canViewAttendance(role)).toBe(false);
    }
  });
});

describe('director-only capabilities', () => {
  it('lets the Director and Administrator read enquiries and casuals and approve claims', () => {
    for (const role of ['director', 'admin'] as const) {
      expect(canViewEnquiries(role)).toBe(true);
      expect(canViewCasuals(role)).toBe(true);
      expect(canApproveClaims(role)).toBe(true);
    }
  });

  it('does not hand those capabilities to field roles', () => {
    for (const role of ['finance', 'casual', 'guard', 'securitySupervisor', 'default'] as const) {
      expect(canViewEnquiries(role)).toBe(false);
      expect(canViewCasuals(role)).toBe(false);
      expect(canApproveClaims(role)).toBe(false);
    }
    expect(canViewEnquiries('hrManager')).toBe(false);
    expect(canApproveClaims('hrManager')).toBe(false);
    expect(canViewEnquiries('eventManager')).toBe(true);
    expect(canViewCasuals('eventManager')).toBe(false);
    expect(canApproveClaims('eventManager')).toBe(false);
  });

  it('lets project managers read and create enquiries and events', () => {
    expect(canViewEnquiries('eventManager')).toBe(true);
    expect(canCreateEnquiries('eventManager')).toBe(true);
    expect(canCreateEvents('eventManager')).toBe(true);
    expect(canCreateEnquiries('finance')).toBe(false);
    expect(canCreateEvents('casual')).toBe(false);
  });

  it('lets HR manage casuals and attendance', () => {
    expect(canViewCasuals('hrManager')).toBe(true);
    expect(canCreateCasuals('hrManager')).toBe(true);
    expect(canViewAttendance('hrManager')).toBe(true);
    expect(canViewAttendance('eventManager')).toBe(false);
    expect(canCreateCasuals('eventManager')).toBe(false);
  });

  it('shares the contact directory with people-facing roles', () => {
    for (const role of ['director', 'admin', 'eventManager', 'hrManager'] as const) {
      expect(canViewContacts(role)).toBe(true);
    }
    for (const role of ['finance', 'casual', 'guard', 'security', 'securitySupervisor', 'default'] as const) {
      expect(canViewContacts(role)).toBe(false);
    }
  });

  it('lets only casuals file claims against their own assignments', () => {
    expect(canFileOwnClaims('casual')).toBe(true);
    for (const role of ['director', 'admin', 'security', 'eventManager', 'finance', 'hrManager', 'guard', 'securitySupervisor', 'default'] as const) {
      expect(canFileOwnClaims(role)).toBe(false);
    }
  });
});

describe('tabsForRoles', () => {
  it('uses the strongest role in the list', () => {
    expect(names(['Employee', 'Projects User'])).toEqual([
      'home',
      'events',
      'enquiries',
      'claims',
      'more',
    ]);
    expect(names(['Wayfarer Guard', 'Employee'])).toEqual(['home', 'gate', 'more']);
    expect(names([])).toEqual(['home', 'events', 'claims', 'more']);
  });
});

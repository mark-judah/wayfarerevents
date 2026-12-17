import {
  canApproveClaims,
  canCreateCasuals,
  canCreateEnquiries,
  canCreateEvents,
  canViewContacts,
  canFileOwnClaims,
  canPayClaims,
  canViewAttendance,
  canViewCasuals,
  canViewCosts,
  canViewEnquiries,
  canViewEvents,
  canViewFinance,
  canViewMasterData,
  canViewSecurity,
  homeRouteForRole,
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
    expect(resolveRole(['Wayfarer Event Manager'])).toBe('projectManager');
    expect(resolveRole(['Wayfarer Casual', 'Employee'])).toBe('casual');
    expect(resolveRole(['Wayfarer Guard'])).toBe('guard');
    expect(resolveRole(['Wayfarer Security Supervisor'])).toBe('securitySupervisor');
  });

  it('falls back to standard Frappe roles while the Wayfarer roles do not exist', () => {
    expect(resolveRole(['Projects User'])).toBe('projectManager');
    expect(resolveRole(['Projects Manager', 'Employee'])).toBe('projectManager');
    expect(resolveRole(['Accounts User'])).toBe('finance');
    expect(resolveRole(['System Manager'])).toBe('admin');
  });

  it('treats a Project Manager as the admin role even when they also hold finance/HR roles', () => {
    expect(
      resolveRole(['Projects Manager', 'Accounts Manager', 'HR Manager', 'Employee']),
    ).toBe('projectManager');
    expect(resolveRole(['Projects Manager', 'System Manager'])).toBe('admin');
  });

  it('does not let the generic Employee role override a stronger role', () => {
    expect(resolveRole(['Employee', 'Accounts Manager'])).toBe('finance');
    expect(resolveRole(['Employee'])).toBe('casual');
  });

  it('returns the safe default for no roles or unknown roles', () => {
    expect(resolveRole([])).toBe('default');
    expect(resolveRole(['Some Custom Role'])).toBe('default');
    expect(resolveRole(['Projects User'])).toBe('projectManager');
  });
});

describe('tabsForRole', () => {
  it('gives the Director and Administrator every built area', () => {
    const expected = ['home', 'events', 'people', 'finance', 'master', 'security'];
    expect(tabsForRole('director').map((t) => t.name)).toEqual(expected);
    expect(tabsForRole('admin').map((t) => t.name)).toEqual(expected);
  });

  it('gives the Project Manager the full operational tab set', () => {
    expect(tabsForRole('projectManager').map((t) => t.name)).toEqual([
      'home',
      'events',
      'people',
      'finance',
      'master',
      'security',
    ]);
  });

  it('keeps approval costs with management and opens Finance to finance too', () => {
    for (const role of ['director', 'admin', 'projectManager'] as const) {
      expect(canViewCosts(role)).toBe(true);
      expect(canViewFinance(role)).toBe(true);
      expect(canPayClaims(role)).toBe(true);
      expect(tabsForRole(role).some((tab) => tab.name === 'finance')).toBe(true);
    }
    for (const role of ['finance', 'hrManager', 'casual', 'security', 'guard', 'securitySupervisor', 'default'] as const) {
      expect(canViewCosts(role)).toBe(false);
      expect(tabsForRole(role).some((tab) => tab.name === 'finance')).toBe(role === 'finance');
    }
    expect(canViewFinance('finance')).toBe(true);
    expect(canPayClaims('finance')).toBe(true);
    expect(canViewFinance('casual')).toBe(false);
    expect(canViewMasterData('finance')).toBe(true);
    expect(canViewMasterData('hrManager')).toBe(false);
  });

  it('labels the people hub tab People', () => {
    const people = tabsForRole('projectManager').find((t) => t.name === 'people');
    expect(people?.label).toBe('People');
  });

  it('gives the Security role only the Security tab', () => {
    expect(tabsForRole('security').map((t) => t.name)).toEqual(['security']);
  });

  it('gives finance the Finance hub and Master data', () => {
    expect(tabsForRole('finance').map((t) => t.name)).toEqual(['home', 'finance', 'master']);
  });

  it('gives the HR Manager home and the People hub', () => {
    expect(tabsForRole('hrManager').map((t) => t.name)).toEqual(['home', 'people']);
  });

  it('gives casuals, guards and supervisors only what they need', () => {
    expect(tabsForRole('casual').map((t) => t.name)).toEqual([
      'assignments',
      'claims',
      'pay',
    ]);
    expect(tabsForRole('guard').map((t) => t.name)).toEqual(['security']);
    expect(tabsForRole('securitySupervisor').map((t) => t.name)).toEqual(['security']);
    expect(tabsForRole('default').map((t) => t.name)).toEqual(['home', 'events', 'claims']);
  });

  it('lands every role on a tab it actually has', () => {
    expect(homeRouteForRole('projectManager')).toBe('/(tabs)/home');
    expect(homeRouteForRole('finance')).toBe('/(tabs)/home');
    expect(homeRouteForRole('casual')).toBe('/(tabs)/assignments');
    expect(homeRouteForRole('security')).toBe('/(tabs)/security');
    expect(homeRouteForRole('guard')).toBe('/(tabs)/security');
    expect(homeRouteForRole('securitySupervisor')).toBe('/(tabs)/security');
  });

  it('never returns duplicates and every tab has a label and icons', () => {
    for (const role of ['director', 'admin', 'security', 'projectManager', 'finance', 'hrManager', 'casual', 'guard', 'securitySupervisor', 'default'] as const) {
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
    expect(canViewEvents('projectManager')).toBe(true);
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
  it('lets security staff and project managers reach the gate log', () => {
    for (const role of ['director', 'admin', 'security', 'guard', 'securitySupervisor', 'projectManager'] as const) {
      expect(canViewSecurity(role)).toBe(true);
    }
    for (const role of ['finance', 'hrManager', 'casual', 'default'] as const) {
      expect(canViewSecurity(role)).toBe(false);
    }
  });

  it('lets the Director, admin, Project Manager and HR mark attendance', () => {
    expect(canViewAttendance('director')).toBe(true);
    expect(canViewAttendance('admin')).toBe(true);
    expect(canViewAttendance('projectManager')).toBe(true);
    expect(canViewAttendance('hrManager')).toBe(true);
    for (const role of ['security', 'guard', 'securitySupervisor', 'finance', 'casual', 'default'] as const) {
      expect(canViewAttendance(role)).toBe(false);
    }
  });
});

describe('director and project manager capabilities', () => {
  it('lets management read enquiries and people and approve claims', () => {
    for (const role of ['director', 'admin', 'projectManager'] as const) {
      expect(canViewEnquiries(role)).toBe(true);
      expect(canViewCasuals(role)).toBe(true);
      expect(canApproveClaims(role)).toBe(true);
      expect(canCreateCasuals(role)).toBe(true);
      expect(canCreateEnquiries(role)).toBe(true);
      expect(canCreateEvents(role)).toBe(true);
    }
  });

  it('does not hand management capabilities to field roles', () => {
    for (const role of ['finance', 'casual', 'guard', 'securitySupervisor', 'default'] as const) {
      expect(canViewEnquiries(role)).toBe(false);
      expect(canViewCasuals(role)).toBe(false);
      expect(canApproveClaims(role)).toBe(false);
    }
    expect(canViewEnquiries('hrManager')).toBe(false);
    expect(canApproveClaims('hrManager')).toBe(false);
    expect(canViewCasuals('hrManager')).toBe(true);
    expect(canCreateCasuals('hrManager')).toBe(true);
    expect(canViewAttendance('hrManager')).toBe(true);
  });

  it('shares the contact directory with people-facing roles', () => {
    for (const role of ['director', 'admin', 'projectManager', 'hrManager'] as const) {
      expect(canViewContacts(role)).toBe(true);
    }
    for (const role of ['finance', 'casual', 'guard', 'security', 'securitySupervisor', 'default'] as const) {
      expect(canViewContacts(role)).toBe(false);
    }
  });

  it('lets only casuals file claims against their own assignments', () => {
    expect(canFileOwnClaims('casual')).toBe(true);
    for (const role of ['director', 'admin', 'security', 'projectManager', 'finance', 'hrManager', 'guard', 'securitySupervisor', 'default'] as const) {
      expect(canFileOwnClaims(role)).toBe(false);
    }
  });
});

describe('tabsForRoles', () => {
  it('uses the strongest role in the list', () => {
    expect(names(['Employee', 'Projects User'])).toEqual([
      'home',
      'events',
      'people',
      'finance',
      'master',
      'security',
    ]);
    expect(names(['Wayfarer Guard', 'Employee'])).toEqual(['security']);
    expect(names([])).toEqual(['home', 'events', 'claims']);
  });
});

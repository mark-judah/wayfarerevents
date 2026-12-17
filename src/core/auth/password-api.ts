import { api } from '@/src/core/api/client';

/** Check the signed-in user's password without creating a new session. The
 *  method checks `frappe.session.user`, so it cannot switch accounts. */
export async function verifyPassword(password: string): Promise<void> {
  await api({
    method: 'POST',
    url: '/api/method/frappe.core.doctype.user.user.verify_password',
    data: { password },
  });
}

/**
 * Change the signed-in user's password with Frappe's standard whitelisted
 * method. `logout_all_sessions: 1` signs the user out everywhere else and keeps
 * this device's session.
 */
export async function changePassword(
  oldPassword: string,
  newPassword: string,
): Promise<void> {
  await api({
    method: 'POST',
    url: '/api/method/frappe.core.doctype.user.user.update_password',
    data: {
      old_password: oldPassword,
      new_password: newPassword,
      logout_all_sessions: 1,
    },
  });
}

/** Clear the server-side 'must change initial password' flag after a change. */
export async function ackPasswordChanged(): Promise<void> {
  await api({
    method: 'POST',
    url: '/api/method/ackPasswordChanged',
    data: {},
  });
}

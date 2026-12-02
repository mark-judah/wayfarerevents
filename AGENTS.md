# Agent notes

- Expo SDK 58. Read the versioned docs at `https://docs.expo.dev/versions/v58.0.0/`
  before changing Expo APIs; SDK 58 differs from older examples.
- Backend contract: [`backend-rules.md`](backend-rules.md). The app calls the
  deployed Server Script APIs directly with the Frappe session cookie. Never put
  an API key or the Administrator secret in the app.
- The Gate Log DocType and `Security` role are created by
  `python3 backend/deploy_gate_log.py`; Server Scripts must not create doctypes.
- Biometric passwords are in `expo-secure-store` only, never AsyncStorage or logs.
- Layering is enforced by ESLint: `src/core/**` is tenant-blind;
  `src/tenants/wayfarer/**` imports only core and itself; `src/composition/**`
  is the only tenant-aware layer; route files are thin shims.
- The server is the authority for permissions. Client role gates are UX only.
- Verify changes with `npm run lint`, `npm run typecheck`, `npm run test:ci` and
  `npx expo export --platform android`.
- `.env.local` is gitignored and contains deploy-only secrets; never commit it or
  print its values.

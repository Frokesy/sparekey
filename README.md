# SpareKey

Use Node 24 and run `npm ci`, then `npm run dev`. Open the printed localhost URL. Run `npm test` and `npm run build` before release. Serve dist over HTTPS.

Local mode has one encrypted vault per browser origin. Clearing site data removes it. Export an encrypted backup before switching origins or modes. Test restoration with disposable data first. Changes to code status take effect on Save service. Settings last for this page session.

## Connect Convex

1. Copy .env.example to .env.local. Run `npx convex dev` and choose a development project. Let it refresh the checked-in bindings in `convex/_generated`. Keep it running. Resolve any generated type errors before deployment.
2. Set VITE_SYNC_MODE=convex and VITE_CONVEX_URL to the deployment URL, then restart Vite. Sign up with a username and distinct account password. Create a separate master passphrase. To migrate local data, import the local export using its backup passphrase.
3. Verify two separate accounts cannot see each other's entries. Edit one service on two devices from the same starting version, disconnect one, save both, reconnect and check the conflict copy. Test logout, passphrase changes, retries and backup recovery on staging.
4. Run `npx convex deploy` for production. Build the frontend with the production VITE_CONVEX_URL and VITE_SYNC_MODE=convex. Publish dist to an HTTPS host. Never put backend secrets into VITE variables.
5. Before public signup, follow [Convex Auth v2](https://docs.convex.dev/auth/convex-auth/) to register the email method components, wire setupEmailPassword and verified email callbacks alongside username login, and add email verification and reset screens. Configure SITE_URL and RESEND_API_KEY on the backend and verify the sender domain. Link existing accounts only after proof of ownership. Account recovery cannot recover a forgotten vault passphrase.

## Boundaries

- PBKDF2-SHA256 with 600,000 iterations wraps a random AES-GCM key. Entry identity is authenticated as additional data. Timing, sizes, IDs, versions and deletion state remain visible. There is no rollback protection. Old backups and previously captured key envelopes remain usable with their original passphrase.
- Use a long unique passphrase. Browser code, extensions and devices must be trusted. Lock drops application references, but JavaScript cannot guarantee memory erasure. Clipboard clearing can fail in background tabs and may overwrite newer clipboard contents. Disable it in Settings if needed.
- Cloud mode requires initial connectivity. Only encrypted entry writes queue offline. Conflicts remain on the originating browser until resolved. Import restores active entries and runs one write at a time. Back up before replacing. Merge matches by UUID and prioritizes used status. The full snapshot query targets small vaults.
- Before production, audit the client and backend, enforce a restrictive CSP, add rate and size limits, paginate sync, test queue races and browser storage failures, and enforce plan entitlements server-side.

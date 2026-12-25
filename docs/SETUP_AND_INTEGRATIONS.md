# SOCIALISE — Architecture, Integrations & Deployment Notes

## Stack & Persistence
- **Frontend**: React 19 + TypeScript + Vite + Tailwind CSS v4 (responsive mobile-first bottom nav + desktop sidebar).
- **Backend**: Express server (`server.ts`) mounting Vite middleware in development and serving `/dist` in production.
- **Database & Auth**: Firebase Firestore (Enterprise) + Firebase Authentication (Google Sign-In provisioned). Blueprint lives in `firebase-blueprint.json` and hardened security rules in `firestore.rules`.
- **AI Experience Engine**: Server-side `@google/genai` (`gemini-helium`) using the Interactions API (`ai.interactions.create`) with Google Search grounding (`google_search`), strict JSON Schema output, and a separate deterministic backend validator (`src/shared/validator.ts`).
- **Weather**: Live Open-Meteo API lookup (`api.open-meteo.com`, no API key required).

## Optional External Providers (Honest Fallback Behavior)
1. **Google Maps Platform (`GOOGLE_MAPS_API_KEY`)**:
   - Server proxy route: `GET /api/places/search?q=...` (Places API New).
   - When omitted, returns `configured: false` and SOCIALISE uses Gemini Search grounding plus clearly labelled curated concept previews and an interactive SVG neighbourhood coordinate plot.
   - To enable live Places (New) & Routes API, set `GOOGLE_MAPS_API_KEY` in Secrets/environment variables and restrict the key to your target APIs and referrers.
2. **Additional Auth Providers**:
   - Google Sign-In works immediately via `signInWithPopup`.
   - Email/Password and Apple Sign-In can be enabled inside **Firebase Console → Authentication → Sign-in method** before broad consumer launch.
3. **Monitoring & Analytics**:
   - Optional `SENTRY_DSN` placeholder in `.env.example`. Never log sensitive personal data or private Memory Lane content.
   - Core product north-star metric: **Weekly Completed Social Experiences**.

## Safety, Privacy & Compliance Checklist
- **No chat/messaging, no public feed, no stranger matchmaking**: Plans invite only solo outings, existing friends, or user-created friend groups.
- **Private Memory Lane**: Defaults to `private`, explicit per-entry sharing control (`private` | `friends` | `shared_album`), no automatic uploads, and no continuous location tracking.
- **Immutable XP Ledger**: Deterministic `eventKey` prevents duplicate awards; proof status explicitly differentiates `self_reported`, `evidence_submitted`, and `partner_verified`.
- **Security Rules Review**: Review and harden `firestore.rules` (and consider server-side Admin SDK enforcement for partner QR verification and cross-user shared plan tokens) prior to public launch.
- **Age & Jurisdiction Policies**: Document minimum age consent, regional data residency, and venue/event liability disclaimers with legal review before launching publicly in India, UK, or EEA regions.

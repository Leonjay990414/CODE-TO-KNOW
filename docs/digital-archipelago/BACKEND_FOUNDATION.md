# DIGITAL ARCHIPELAGO｜Backend Foundation Plan

Status: **Architecture baseline — implementation not yet enabled**
Last updated: 2026-12-10

## 1. Purpose and boundaries

DIGITAL ARCHIPELAGO is an independent Unity 3D game. CODE TO KNOW remains the identity provider and source of truth for member learning records. The Unity client must never connect directly to the CODE TO KNOW database.

This work is scoped to the CODE TO KNOW **Staging** environment and this feature branch. Production databases, production services, and the `develop` branch are out of scope unless separately approved.

Existing CODE TO KNOW website game models (including `GameConfigSetting` and `GamePlaySession`) are not assumed to be the data model for DIGITAL ARCHIPELAGO.

## 2. Identity and authorization

Use OAuth 2.0 Authorization Code with PKCE (S256) and OpenID Connect semantics, implemented with a maintained standards-compliant library/provider after the current session and auth architecture is audited.

- Unity launches the system browser; it does not collect the website password.
- The member authenticates through the existing CODE TO KNOW website session and explicitly consents to requested scopes.
- Authorization codes are short-lived, one-time, bound to the registered client and exact redirect URI, and protected by state and PKCE.
- Access tokens are short-lived. Refresh tokens rotate, are stored hashed server-side, and can be revoked.
- Unity stores refresh credentials only in platform secure storage; never in PlayerPrefs, plain files, logs, source control, or game saves.
- Never expose website session cookies, passwords, database credentials, service-role keys, or OAuth client secrets to Unity.
- Map identity using an immutable opaque member subject, never email as the primary key.

Initial scope proposal (final scopes require security review):
- `openid`
- `profile` (minimum profile fields only)
- `learning.progress.read`
- `learning.records.read`
- `game.progress.read`
- `game.progress.write`

## 3. Learning data boundary

Learning data is read-only from the game integration. Synchronize only the minimum fields needed for optional recommendations or rewards, and only after explicit member authorization.

- Website learning records and official assessment results remain owned by CODE TO KNOW.
- The game cannot create, modify, or delete website learning records or official grades.
- Do not make external learning records mandatory for basic game progression.
- Consent must be revocable. Revocation stops future synchronization and invalidates the relevant refresh credentials.
- Avoid copying student personal information into game tables; prefer opaque IDs and aggregate/minimal progress facts.

## 4. Proposed game data domain

Names below are conceptual and must be reconciled with the live Prisma schema before any migration.

| Domain | Proposed model | Purpose |
|---|---|---|
| Player identity | GamePlayer | Link an opaque website subject to a game profile |
| OAuth grants | GameOAuthGrant | One-time authorization grants and consent metadata |
| Refresh credentials | GameRefreshToken | Hashed, rotated, revocable refresh credentials |
| Player profile | GamePlayerProfile | Game-specific display and preferences |
| Save | GamePlayerSave | Versioned save payload and integrity metadata |
| Island progress | GameIslandProgress | Island unlock and completion flags |
| Resources | GameResourceState | Server-validated resource snapshot where needed |
| Buildings | GameBuilding | Player-owned building state |
| Quests | GameQuestProgress | Quest state and completion |
| Achievements | GameAchievement | Idempotent achievement records |
| Learning sync | GameLearningSync | Minimal consented synchronization cursor/summary |
| Audit | GameIntegrationAudit | Security-relevant events without secrets or raw tokens |

The initial Unity WORLD 0.1 game remains local-save-first. Cloud save and full account linking may be feature-flagged for a later milestone after the game loop is stable.

## 5. API surface proposal

Base path proposal: `/api/game-integration/v1`. Final paths must follow existing backend routing conventions.

- Authorization: authorize, token exchange, token refresh, revoke, userinfo
- Player: get or initialize the game player profile
- Learning: read consented learning summary/progress only
- Save: fetch and version-check save; submit validated save updates
- Progress: read island unlocks and submit server-verifiable quest/achievement events
- Sync: explicit, idempotent synchronization with cursor/version handling

All endpoints require authentication, audience/scope validation, input validation, rate limits, ownership checks, and audit events. The client is untrusted: server-side validation must decide whether an unlock or achievement is legitimate.

## 6. Storage isolation decision

Before creating tables, inspect the current Staging Supabase project, Prisma datasource configuration, migrations, backup/restore process, and database access policy.

Preferred order:
1. A dedicated Staging database/project for game integration, if operationally available.
2. Otherwise, a dedicated schema or strictly namespaced additive tables with explicit access controls and migration tests.

Do not alter existing website identity, learning, or assessment tables. Do not run `prisma migrate deploy`, `db push`, seed scripts, or destructive SQL until the exact migration has been reviewed and separately approved.

## 7. Staging environment requirements

- Web origin: `https://code-to-know-staging-web.onrender.com`
- API origin: `https://code-to-know-staging-api.onrender.com`
- Keep OAuth client secrets and signing keys server-side in Render secret environment variables.
- Use separate OAuth client registrations and keys for development, staging, and production.
- Use fake/test player data for automated tests.
- No production service or database changes in this phase.

## 8. Implementation sequence and acceptance gates

### A — Baseline audit
- Verify the active Staging API commit, Prisma schema, migration history, CORS/cookie/CSRF configuration, and current identity/session behavior.
- Document exact OAuth library candidates and Unity desktop redirect options.
- Confirm the storage isolation decision.

Gate: no schema writes; findings and proposed migration reviewed.

### B — OAuth/OIDC provider
- Implement authorization code + PKCE S256, exact redirect URI matching, state, nonce, one-time codes, scope consent, token expiry, refresh rotation, and revocation.
- Add rate limits and security audit events.

Gate: automated protocol and abuse-case tests pass.

### C — Player identity and game storage
- Add additive game-only models and migrations.
- Enforce unique provider/subject mapping and per-player ownership.
- Keep game save versioning and compatibility explicit.

Gate: migration applies on an isolated Staging database and rollback/restore is tested.

### D — Learning read API
- Implement minimum-field, read-only, consent-gated learning summary/progress.
- Test authorization, revocation, cross-account isolation, and no-write guarantees.

Gate: no game API can mutate official learning records or grades.

### E — Game progress/save APIs
- Implement idempotent save/progress endpoints and server validation for trusted milestones.
- Add rate limiting, payload size limits, version conflict handling, and audit coverage.

Gate: cross-player access, replay, tampering, and stale-save tests pass.

### F — Unity client integration
- Only after protocol and API contracts are stable, implement browser authorization, callback handling, token refresh/revocation, secure credential storage, and graceful offline/local-save behavior.

Gate: Windows integration tests pass; Android callback/storage is a separately assessed milestone.

## 9. Security and privacy requirements

- HTTPS only; strict CORS allowlist; secure HttpOnly website session cookies.
- PKCE S256, state, nonce, exact redirect URI matching, single-use authorization codes.
- Validate token issuer, audience, signature, expiry, scopes, and client binding.
- Rotate and revoke refresh tokens; store only token hashes.
- Never log tokens, passwords, cookies, client secrets, or raw learning records.
- Enforce per-player ownership on every game resource.
- Minimize student data and define retention/deletion behavior before launch.
- Do not expose admin capabilities or website session authority to the game client.

## 10. Open decisions

1. Dedicated database/project versus isolated schema in the existing Staging project.
2. Whether account linking ships in WORLD 0.1 or is feature-flagged until WORLD 0.2.
3. Maintained OAuth/OIDC provider/library compatible with the existing Express backend.
4. Windows loopback callback registration and Android deep-link strategy.
5. Exact learning fields, consent wording, retention, and revocation behavior.
6. Whether any cloud save is needed before the local WORLD 0.1 loop is playtested.

## 11. Current verified state

- Staging API service exists and is linked to the CODE TO KNOW repository on branch `develop`.
- Staging web and API are separate Render services.
- The current Staging database contains CODE TO KNOW identity/session tables and only a STUDENT role before the admin provisioning action.
- No DIGITAL ARCHIPELAGO OAuth provider, API, or game-specific database models have been implemented by this document.
- This document is a planning baseline, not evidence of deployed game integration.

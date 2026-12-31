# Data handling and failure behavior

## Two modes

The home page starts with fictional data and the same TypeScript transition rules as the live server. It never creates a room automatically. The portable HTML file has no network access. Only language preference is saved to browser storage. Example selections can be represented by a numeric URL parameter.

The **Invite** flow creates a live room. Each reader joins in their own browser. The server issues a random 32-byte seat secret, stores its SHA-256 digest with the room, and sends the original in a room-scoped HTTP-only cookie. The public invitation URL contains a different random 12-character room code. It is deliberately shareable. Neither the code nor a client-supplied actor ID can confirm on behalf of another seat. Under HTTPS, the cookie uses Secure. It uses SameSite=Lax.

## What a reader can see

| Request | Information returned |
| --- | --- |
| Unjoined browser with a valid code | Club name, count, expiration, open or closed status and invitation code |
| Active reader or host | Room state, books, readiness, offer directions, group decisions, receipt status, aggregate scores, and their own full picks |
| Former non-host participant | Their withdrawn seat, an empty plan and the club name |
| Missing or expired code | A generic missing-room response |

Only the server receives all checklists. The owner-to-recipient arrows expose accepted edges. Aggregate scores can reveal preferences in small groups. Nicknames, titles and replies are visible to participants. Do not use the app for confidential material. A link holder can occupy an available seat and see shared information. There is no verified identity, email recovery, password, device transfer, or protection from an invited person claiming several seats in separate browsers. The host can remove a participant before the handoff. Use it with people you recognize.

## Where state lives

- [Room model](../lib/room.ts) validates inputs, enforces role and phase rules, advances offer IDs and redacts responses. [Server commands](../server/rooms.ts) select the actor from the cookie.
- [HTTP handlers](../server/http.ts) accept same-origin JSON writes up to 4 KiB. A bounded, per-process burst guard limits room creation and joins. It is not a global quota. Responses are private and uncacheable. Invitation routes are excluded from search indexing.
- [Storage](../server/store.ts) persists a small room snapshot in one PostgreSQL row per code through the Amplify branch connector. Row-level security and revoked table grants keep client roles out. No API credentials or database URLs need to enter the browser. SQLite is only a development and test fallback.
- Each row has a revision. Writes include the expected database revision, and the server retries independent concurrent edits against the latest snapshot. Replies target a specific offer, so an old yes cannot be applied to a replacement. Per-reader edit counters and a counter for invalidated copies prevent a stale checklist from overwriting a newer one.
- A visible active room polls roughly every 2.8 seconds. Unchanged reads return 204. Hidden tabs stop polling. Reopening the tab or coming online requests an update. This is polling, so two screens may briefly disagree. The server checks every change. Wait for the host before moving books.
- Room access ends 24 hours after creation. The database checks the deadline on each read and update. An expired row becomes inaccessible immediately and is physically removed on a subsequent room creation. Browser cookies can outlast the room when a reader joins late. They cannot regain access to an expired row.
- The app uses no third-party analytics, remote fonts or book-image services. Platform access logs can include request paths with invitation codes. Keep logs private, minimize retention, and share invitations only with the intended club.

## Cases requiring a person

A lost host browser or cleared cookie cannot be restored through the invitation URL. Before any exchanges, the group can start a new room if necessary. Once books may have changed hands, reconcile them in person. A paused or closed handoff retains existing receipts. Participants self-report receipt, which is not proof that a physical transfer occurred.

# Build and verification record

All records here concern a local development or verification step. They do not establish that a public URL exists. Times in the records are UTC.

## How the Amplify skill was used

The [Agent Toolkit for AWS](https://docs.aws.amazon.com/amplify/latest/userguide/deploy-with-ai-agents.html) installed the AWS Amplify skill for Codex before the app was built. The full-stack setup, migrations, PostgreSQL access rules, branch connector and Next.js packaging followed that skill’s Gen 3 instructions.

| Step | Evidence |
| --- | --- |
| Install and list the Amplify skill | [CLI version and installed skill](agent-toolkit-install.txt) |
| Initialize a full-stack application | [CLI output](initialize.txt) and [Amplify configuration](../../amplify.jsonc) |
| Create and apply the room migration | [SQL](../../migrations/20261231004735_private_shelfknot_rooms.sql) and [local migration status, privileges and lint](local-postgres.txt) |
| Run the shared model checks | [TypeScript, formatting and unit tests](verification.txt) |
| Build using the Amplify adapter | [Next.js build output](adapter.txt) |
| Exercise the app and the isolated compute bundle | [Selected Playwright results](browser-tests.txt) |

The setup ran `aws amplifygen3 local init --type fullstack --app shelfknot`, then `aws amplifygen3 local migration create --description "private shelfknot rooms"`. The SQL was added to that generated file before `aws amplifygen3 local run` applied it. Do not reinitialize an existing checkout or edit an applied migration to reproduce a test.

## What passed

- 21 model and service tests, including all 4,096 four-reader selection graphs, 16,384 single departures from those graphs and contention among 12 readers.
- 18 Chromium, 11 WebKit and 11 Firefox test executions. The 7 Chromium-only checks are an automated accessibility scan, the viewport matrix, a print and offline recovery check, and four local API checks. The second and third browser projects intentionally skip those duplicates.
- All three browsers ran against a local Next.js production build using Amplify’s local PostgreSQL. Firefox ran in the official Playwright Linux container. Separate contexts simulate different readers on the same computer.
- Friday Book Club is covered from the URL through the final receipt. Tests also check the three-reader dropout, the switch back to the four-reader demo, and the portable file with networking disabled.
- A separate [test with three isolated sessions](../../tests/browser/live.spec.ts) repeats Friday Book Club in a real room on each engine. Mina and Theo use English. Jun uses Chinese. Each reader sees only their own full choices. The test checks every incoming and outgoing name, the zero direct swaps and three first picks, then goes from zero to three receipts one reader at a time.
- The four local HTTP checks also passed against the self-contained `.amplify/compute/default` output copied outside the checkout and connected to local PostgreSQL.
- Print tests produced one A4 page per language. The resulting QR codes decoded to the intended local invitations. Their PDFs are excluded from source control.

## Why the schema lint warning is expected

`no_api_grant` flags a table that direct Data API clients cannot read or write. ShelfKnot stores each room, including private selections, in a server-only snapshot. Granting a browser direct table access would bypass the per-reader response filter. The migration enables RLS and revokes client privileges. The server uses `@aws-amplifygen3/db-js` and applies the room rules before returning a reader’s view.

## What this evidence cannot show

The automated accessibility scan is limited to selected states and rules. The browser checks use emulated viewport sizes. They do not establish accessibility for every user or show adoption by a real club. The 256-table experiment is a reproducible mathematical example, and the 4,096-table test uses one favorite assignment per checklist.

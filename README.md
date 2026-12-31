# ShelfKnot

**When two can’t trade, three can.** Mina wants Jun’s book. Jun wants Theo’s. Theo wants Mina’s. ShelfKnot helps a small book club find that exchange, get each reader’s agreement and record which books actually changed hands.

[Watch the 67-second film](https://youtu.be/j_39NwCPupE) · [中文说明](docs/zh-CN.md) · [How the matcher works](docs/matching.md) · [Build and test evidence](docs/evidence/README.md)

[![Friday Book Club. Mina holds The Orchard, Theo has Blue Hour and Jun has Red Moon.](docs/images/friday-film.webp)](https://youtu.be/j_39NwCPupE)

Jump to [the private picks](https://youtu.be/j_39NwCPupE?t=16), [the three-way match](https://youtu.be/j_39NwCPupE?t=23) or [the books changing hands](https://youtu.be/j_39NwCPupE?t=41). The animated readers use real screens from three separate browser sessions. English and Simplified Chinese captions are available.

## Play the Friday Book Club swap

Tap the ShelfKnot logo and choose **Try the three-reader swap**, or start at `/?table=friday`. Mina wants *The Orchard*, Theo wants *Blue Hour* and Jun wants *Red Moon*. Only those three books are on the table. You can change the picks by selecting any reader’s cover.

Choose **Find a group swap**, [check the three arrows](docs/images/17-friday.webp), then tap **Ask all three to confirm**. [On Mina’s phone](docs/images/19-friday-consent.webp), check that your book goes to Theo and the book you want comes from Jun. The other two replies are simulated. Accept the swap, start the handoff, then choose **I received my book**. The final count is three receipts. Reset and try a dropout before approval to see why this table has no fallback.

![Three phone screens. Mina gives Blue Hour to Theo, Theo gives Red Moon to Jun, and Jun gives The Orchard to Mina.](docs/images/friday-phones.webp)

The upper half shows each reader’s instructions, captured in three separate browser sessions on the local backend. Below, the same reader passes a book to its new owner.

**Act it out with three people.** Print the one-page cards in [English](docs/club/ShelfKnot-Friday-en.pdf) or [简体中文](docs/club/ShelfKnot-Friday-zh.pdf). Keep the reader cards and pass the paper books. One person hosts the room, the other two join on their own phones, and each person checks the one book on their card. Check the sender and recipient before saying yes. The [browser test](tests/browser/live.spec.ts) plays the same three roles with two English screens and one Chinese screen.

## Try the yellow book

[Watch the four-reader walkthrough](https://youtu.be/6sKZvT3dDC4) for a different ending. Jump to [Jun leaving](https://youtu.be/6sKZvT3dDC4?t=46), [a room in three browsers](https://youtu.be/6sKZvT3dDC4?t=76) or [the checkbox that changes the outcome](https://youtu.be/6sKZvT3dDC4?t=96).

The start page is a working four-reader example. No account, room or database connection is required to try it.

1. Choose **Find a group swap**. Mina gives *Blue Hour* to Theo, Theo gives *Red Moon* to Jun, and Jun gives *The Orchard* to Mina. All three get their first choice. **Why this loop?** shows how the host can explain it.
2. Choose **Simulate a dropout**. Jun takes *The Orchard* home. Eli can step in because Mina also chose *Paper Birds*. The offer starts again at zero confirmations.
3. Choose **Send revised offer**. Decide as Mina. The demo labels the other replies as simulated. Accept, start the handoff, then record receipt.
4. **Reset demo**, uncheck *Paper Birds*, and repeat the dropout. Everyone keeps their book. You can also select another cover, edit names and titles, or make a different book the first choice.

| Mina picked the yellow book | Mina left it unchecked |
| --- | --- |
| ![A new loop with Eli and zero confirmations](docs/images/04-repair.webp) | ![No group exchange remains after Jun leaves](docs/images/07-no-match.webp) |

Open **Explore 256 examples** from the club menu to inspect a smaller problem. Each reader chooses just one other book or none. In 38 of those tables, only a group exchange works. You can play every case, including six where all four people have to participate. The counts describe the example space. Real club preferences may differ.

<details>
<summary>See the example explorer</summary>

![The 256 tables partitioned by the smallest feasible exchange, with one four-person example selected](docs/images/13-examples.webp)

</details>

## Rehearse with four people

Print the two-page kit in [English](docs/club/ShelfKnot-Club-Cards-en.pdf) or [简体中文](docs/club/ShelfKnot-Club-Cards-zh.pdf). Cut the first page into four roles. Give the second page to the host. Two short rounds show how a single checkbox changes the outcome after someone leaves. Use the blank notes section for a separate, voluntary trial with real books.

## Run locally

Use Node.js 24 and npm. No cloud credentials are needed for local development.

```sh
npm ci
npm run dev
```

Open the address Next.js prints, normally [localhost:3000](http://localhost:3000/). The development server falls back to a local SQLite file under `.local/` when there is no Amplify backend. To run a club on another phone, use a URL that phone can reach. A localhost invitation only works on the same computer. Separate browser profiles make good test readers.

| Path | What opens |
| --- | --- |
| `/` | Editable four-reader story in English or the last chosen language |
| `/?table=friday` | Three-reader story with Mina, Theo and Jun |
| `/?lang=zh` | Simplified Chinese interface |
| `/?examples=1` | Explore all 256 ways four people can each select one other book or none |
| `/?table=147` | A four-way exchange that no pair or trio can complete |
| `/room/<code>` | A club invitation or the current reader’s seat |

For a portable copy, run `npm run export:demo` and open `out/ShelfKnot.html`. It embeds the matcher, illustrations and fonts, disables all network connections and omits live clubs. It uses the same demo controls and examples as the hosted app.

## Host a swap

- Pick **Invite**, enter a club name, nickname and title, then share the QR code or invitation link with people at the table. **Print table card** makes a one-page invitation that omits the roster and wishlists.
- Each participant brings one physical copy. Check any books you would take home. Mark one favorite if you like. Choosing none is valid. Select **I’m ready**. Edits can be made until matching.
- The host finds swaps for up to 12 readers, with two to four in each loop. Scroll through groups with the arrows. Ask each group to confirm. Everyone answers for their own seat.
- Someone has to leave? Before a handoff starts, a withdrawal only reopens that group and the waitlist. After it starts, pause the group and check the books together. The host can resume the same exchange or close it with existing receipts.
- Use **Round totals & receipts** to distinguish proposed matches, confirmations and books received. Receipts are self-reported. They do not independently verify physical delivery.

### Boundaries

This is for small, in-person groups who know one another. Anyone with the invitation can join while the table is open. Use nicknames. An HTTP-only, room-scoped cookie identifies each browser. Reuse that browser to return. Opening a separate tab in the same profile keeps the same seat. There is no password recovery or host transfer.

Participants see each other’s names, books, readiness, proposed directions, group replies and receipt status. Full wishlists stay on the server and each reader’s own screen. A proposal necessarily reveals some accepted choices. Room access expires 24 hours after creation. Expired rows are reclaimed when another room is created. See [Data handling](docs/architecture.md).

## Run the Amplify backend

ShelfKnot was built for AWS Amplify Gen 3 with the **AWS Amplify skill in the Agent Toolkit for AWS**. The checked-in [configuration](amplify.jsonc) and [SQL migration](migrations/) are sufficient. No permanent access keys, hand-written database credentials or external book APIs are needed.

Install the current [AWS CLI v2](https://docs.aws.amazon.com/cli/latest/userguide/getting-started-install.html), start Docker or Finch, and run the following from this directory after `npm ci`.

```sh
aws amplifygen3 local run
```

Use the frontend URL printed by the CLI. It applies the PostgreSQL migration locally and injects the backend configuration. The browser calls same-origin Next.js route handlers. Only the server connects to the room table. A deliberate `no_api_grant` schema warning is documented in the [verification notes](docs/evidence/README.md).

For preview deployment, confirm the selected AWS account, project region, app name and free plan, then follow [Deployment and availability](docs/deployment.md). The build command is `npx @aws-amplifygen3/adapter-nextjs`. A production build requires Amplify to serve shared rooms. The public demo is prerendered and works without room storage.

## Verify

```sh
npm run verify
npx playwright install chromium firefox webkit
npm run test:e2e
npm run build
```

`verify` checks TypeScript, formatting and the model tests. Playwright starts a development server on port 3105 by default and prepares the portable file. To reuse a local Amplify stack instead, set `BASE_URL` to its frontend address. Set `SYSTEM_CHROME=1` to use an installed Chrome for the Chromium project. Browser tests create temporary rooms. Use an isolated local database.

The [test suite](tests/) covers all 4,096 four-reader checklists with a fixed favorite rule, every one-person departure within them, parallel writes, stale consent, duplicate titles, twelve seats, mobile views, keyboard navigation, an automated accessibility scan and an offline file. The [recorded results](docs/evidence/) describe the precise scope. These are simulations and software checks. A book club pilot would be the right place to measure real-world impact.

## License and credits

[MIT](LICENSE) for the project code. See [third-party notices](docs/credits.md) for libraries and fonts and [art notes](docs/cover-art.md) for the fictional jackets and illustration. English and 简体中文 are included. This is an independent entry for the **AWS Amplify Your Ideas Competition**, in **Daily Life Enhancement**.

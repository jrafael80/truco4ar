# Truco: working in this repo

Multiplayer Argentine truco for phones. Design in `docs/DESIGN.md`, rules in `docs/RULES.md`, plans in `docs/ROADMAP.md`.

## Conventions

- **English** for code (identifiers, files, CSS classes), comments, docs, tests and commit messages.
- **Rioplatense Spanish** for everything players read on screen.
- Truco terms stay as they are, also in code: truco, retruco, vale cuatro, envido, real envido, falta envido, flor, contraflor, parda, mano, malas and buenas, pica-pica.

## Iteration loop

1. **Pick the next step** from `docs/ROADMAP.md`. Keep it small: something that can be tried in minutes.
2. **Implement.** New or changed rules: first the test in `packages/engine`, then the code, then update `docs/RULES.md`.
3. **Verify everything** with `npm run verify` (engine tests, types, build and browser tests with phone screenshots). Look at `e2e/screenshots/` before calling anything done.
4. **Commit** with a message that explains what and why.
5. **Update `docs/ROADMAP.md`**: tick what's done, note what was learned or is pending.

If something fails, report it as is, with the error.

## What to decide and what to ask

- **Decide:** anything technical (structure, libraries, names, refactors, tests), visual details within the chosen direction, and rule variants already documented in `docs/RULES.md`.
- **Ask first:** rules not in `docs/RULES.md` or that change how the game is played, big scope changes, and anything outside the repo (publishing, deploying, deleting data).

## Visual design

- Colors, fonts and spacing live as CSS variables in `packages/web/src/theme.css`. No hard-coded colors in components.
- Phone in portrait first (390×844). Buttons at least 44 px. Accessible contrast.
- Check every visual change with screenshots (`npm run verify`).

## Structure

```
packages/engine/src
  cards.ts        Deck, truco ranking, envido and flor tanto
  types.ts        Game types and constants
  game.ts         createGame, validate, applyAction (truco, envido, flor, pica-pica)
  view.ts         What each player can see and do
  protocol.ts     Messages between server and web app
packages/server/src
  tableRoom.ts    One Colyseus room per table: seats, audience, settings, game
packages/web/src
  screens/        Home, Lobby, Table (phone), Board (shared screen)
  components/     Card, RoundTable, ScoreSheet, Settings, TallyMarks
  texts.ts        On-screen texts built from game state
e2e/              Browser tests (Playwright) and screenshots
```

Principles: the server is the authority; nobody receives other players' cards; the engine knows nothing about network or UI.

## Commands

```bash
npm test            # engine tests
npm run typecheck   # types of the three packages
npm run verify      # all of the above + build + browser tests with screenshots
npm run serve       # builds the web app and serves it on port 2567
```

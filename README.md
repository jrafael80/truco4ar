# Truco

Argentine truco in the browser, for playing in person: each phone is a player's hand, and the table stays in sync in real time. A TV or tablet can show the shared table.

- No accounts, nothing to install: players join with a short code, a link or a QR code.
- 2, 4 or 6 players, with optional flor, pica-pica, games to 9, 12 or 15 (malas and buenas), and a deck with or without sotas.
- Two ways to play: calls made out loud with a score sheet at the end of each hand, or calls tapped on the phone with automatic scoring.

The player-facing interface is in Rioplatense Spanish; the code and docs are in English.

## Docs

- [Game design](docs/DESIGN.md)
- [Rules implemented by the engine](docs/RULES.md)
- [Visual design](docs/VISUAL_DESIGN.md)
- [Roadmap](docs/ROADMAP.md)

## Structure

```
packages/engine   Pure game rules: state + action → new state (TypeScript, Vitest)
packages/server   Real-time rooms (Colyseus); serves the built web app
packages/web      Phone-first web app (React + Vite)
e2e/              Browser tests (Playwright) with screenshots
```

## Development

Requires Node 22.

```bash
npm install
npx playwright install chromium   # once, for the browser tests
npm run dev       # server + web app in development mode
npm test          # engine tests
npm run typecheck # types of the three packages
npm run verify    # tests, types, build and browser tests (screenshots in e2e/screenshots)
npm run serve     # builds the web app and serves everything on port 2567
```

## Docker

```bash
docker build -t truco .
docker run -d -p 2567:2567 truco
```

The app works at the root or behind a path prefix (for example `/truco/`), so it can sit behind a reverse proxy. Health check: `GET /health`.

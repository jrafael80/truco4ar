# Truco: game design

## Vision

Argentine truco to play **in person, with phones as the hand of cards**. Each player sees only their own cards on their phone; the table (cards played, calls, score) shows on every phone and, optionally, on a shared screen (TV, tablet, computer).

- No accounts, nothing to install: players join with a **link, a QR code or a short code**.
- Designed for a phone in portrait, with big buttons.
- It also works remotely: nothing depends on being on the same network.

## How a game goes

1. **Create a table.** Someone taps "Crear mesa" and enters their name. Nothing else is needed up front.
2. **Invite.** The lobby shows a **short code** (e.g. `KQ7P`) and a **QR code** with the link. The others scan it, enter their name and sit down.
3. **Seats.** The table has **6 seats**. Newcomers take the first free seat; when all are taken they join the **audience** and watch. Anyone can move to a free seat or stand up and watch.
4. **Settings.** The settings are in the lobby, visible to everyone while people join, and anyone at the table can change them: game length (9, 12 or 15 malas and buenas), deck with or without sotas, flor, call mode, and pica-pica (shown when 6 are seated). The lobby shows who made the last change.
5. **Start.** With 2, 4 or 6 seated, the creator taps "Empezar". The game is played by those seated, in table order, with teams alternating. Cards are dealt automatically.
6. **Play.** On their turn each player taps a card to play it. Calls depend on the mode (see below).
7. **End of hand.** The hand's result, envido and points are shown, then the next hand is dealt.
8. **End of game.** The first team to finish the buenas wins. The creator can start another game or go back to the lobby to change seats.

If someone disconnects (screen off, lost signal), they come back with the same link and get their seat and hand back.

## Call modes

- **Declared points (default).** Calls are made out loud, as with real cards. The app handles the cards: dealing, turns and tricks. When the hand ends, someone fills in a **score sheet** with a column per team and a row per game (hand, envido, flor). The app suggests the hand's winner from the tricks and shows everyone's tanto.
- **Declared calls.** Every call is tapped on the phone and the app applies all the rules and scores by itself. Good for playing remotely.

## Screens

| Screen | What it shows |
|---|---|
| Home | Create a table / join with a code |
| Lobby | Code, QR, round table with 6 seats, audience, settings, start button, shared screen link |
| Table (phone) | Score with tally marks, round table with turn, dealer and mano, tricks, call stamp, my cards, actions |
| Table (audience) | Same as the phone, without a hand |
| Board (shared screen) | The table in large, no hands; in pica-pica, the three duels |
| End of game | Result, "Jugar otra" and back to the lobby |

## Rules

See [RULES.md](RULES.md).

## Architecture

```
packages/
  engine/   Pure rules in TypeScript. No network, no UI. State + action → new state.
  server/   Colyseus server: rooms, seats, reconnection. Uses the engine and sends each client its own view.
  web/      Web app (React + Vite) for phones. Talks to the server over WebSocket.
```

### Principles

1. **The server is the authority.** Phones send intents ("play the 7 of swords"); the engine validates and decides. Nobody can cheat from the client.
2. **Hidden information.** Nobody receives another player's cards. The server builds a **view per player** with only what that player can see.
3. **Pure, tested engine.** Every rule lives in `engine`, with tests. The server and the web app do not decide rules.
4. **Reproducible.** The deck is shuffled with a seed: a game can be replayed to find bugs.

### Engine

- `createGame(config, names, seed)` → initial state with the first hand dealt.
- `applyAction(game, action)` → new state, or an error if the action is invalid.
- `viewFor(game, player)` → what that player can see.
- `availableActions(game, player)` → which buttons to show.

Actions:

| Action | Who |
|---|---|
| `playCard` | Player on turn |
| `callTruco` (truco → retruco → vale cuatro) | Player on turn whose team can call |
| `callEnvido` (envido, real envido, falta envido) | In the first trick, before playing their card |
| `callFlor` (flor, contraflor, contraflor al resto) | Player with flor, in the first trick |
| `respond` (quiero / no quiero) | Team receiving the call |
| `fold` | Player on turn (anyone, in voice mode) |
| `closeHand`, `recordScore` | Voice mode: end the hand and fill in the score sheet |
| `nextHand` | Anyone, once the hand is over |

### Server (Colyseus)

- One room per table, identified by the short code.
- The game state lives on the server; each client gets **its own view** by message (Colyseus' automatic state sync is not used, because it sends the same state to everyone).
- Room messages: `start`, `sit`, `standUp`, `configure`, `backToLobby`, `action`; the server sends `table` (the client's view) and `error`.
- Reconnection: a dropped player's seat is kept for a while.

### Web app

- React + Vite, built with relative paths so it works at the root or behind a path prefix.
- Links carry the code: `/?table=KQ7P`. The shared screen adds `&screen=1`.

# Roadmap

What's next is unchecked; what's checked is done.

## Done

- [x] Game design and documented rules
- [x] Rules engine: cards, tricks, truco, envido, folding, end of game
- [x] Colyseus server: tables with a short code, seats, start, actions, reconnection
- [x] Web app: home, lobby with QR, game table, visual direction (`docs/VISUAL_DESIGN.md`)
- [x] Two call modes: **declared points** (out loud, score sheet at the end of each hand) and **declared calls** (buttons, automatic scoring)
- [x] Flor (optional)
- [x] Shared screen for a TV (`?table=CODE&screen=1`; with a screen connected, phones show only the hand)
- [x] Games in malas and buenas: 9 and 9, 12 and 12, 15 and 15
- [x] Optional deck without sotas (36 cards)
- [x] Round table: playing order, dealer, mano and turn
- [x] Six-seat table: those seated play (2, 4 or 6), the rest watch; seats can be changed in the lobby
- [x] Settings in the lobby, visible to everyone and editable by anyone at the table
- [x] Six players, three against three
- [x] Pica-pica with a configurable range (from X malas to Y buenas)
- [x] Score sheet with one column per team; points shown as tally marks
- [x] Docker image; works behind a path prefix

## Next

- [ ] Define falta envido and other pica-pica details
- [ ] Four players tested end to end in the browser
- [ ] Browser test of envido and of a full game
- [ ] Animations and sounds
- [ ] Installable PWA
- [ ] Cast the table to a Chromecast from the lobby (Google Cast)
- [ ] More recognizable clubs drawing
- [ ] Gather all on-screen texts in one module, ready for translation

## Notes

- Instead of recognizing each player's voice (complex and unreliable at a noisy table), the out-loud mode with a score sheet at the end of the hand was chosen.
- The project started from scratch, keeping only the vision of an earlier attempt. Two rules that were wrong there were fixed (envido tie and falta envido).

# Argentine truco rules (as implemented by the engine)

Where there are regional variants, the one used is noted.

## Deck

Spanish 40-card deck (no 8s, 9s or jokers): 1 to 7, sota (10), caballo (11) and rey (12) of swords, clubs, coins and cups.

**Without sotas (optional):** the 10s can be removed, since they are worth little; 36 cards remain. The 8s and 9s are never in the deck.

## Truco ranking (highest to lowest)

1. 1 of swords (ancho de espadas)
2. 1 of clubs (ancho de bastos)
3. 7 of swords
4. 7 of coins
5. The 3s
6. The 2s
7. 1 of coins and 1 of cups (false aces)
8. The 12s
9. The 11s
10. The 10s
11. 7 of clubs and 7 of cups
12. The 6s
13. The 5s
14. The 4s

Cards of the same rank tie (**parda**).

## Table, seats and turns

- The table has 6 seats. The game is played by those seated when it starts (2, 4 or 6), in table order and skipping empty seats, with teams alternating. Those not seated watch without seeing any hand.
- With 4 players: seats 0 and 2 against 1 and 3. With 6: three against three (0, 2 and 4 against 1, 3 and 5); everyone has a rival opposite (seat +3).
- Play goes counterclockwise (to the right). Before starting, anyone can move to a free seat.
- 3 cards to each player. The dealer rotates every hand.
- **Mano:** the player after the dealer. Plays first and wins envido ties.
- The settings (game length, sotas, flor, call mode and pica-pica) are chosen in the lobby, in view of everyone; anyone at the table can change them, and the last change is shown. Pica-pica settings appear when 6 are seated.

## Tricks and who wins the hand

A hand has up to 3 tricks. In each trick every player plays a card; the highest wins. If the highest cards belong to different teams and tie, the trick is **parda**. (If two from the same team tie, that team wins.)

The hand goes to the team that:

- Wins 2 tricks.
- Wins the first and the second is parda.
- Ties the first (parda) and wins the second.
- If the first and second are parda, wins the third.
- If each won one and the third is parda, the team that won **the first**.
- If all three are parda, **the mano's team**.

The winner of a trick opens the next one. After a parda, it is opened by whoever first played the highest card.

## Truco

A hand is worth 1 point if nothing is called.

| Call | Accepted | Declined |
|---|---|---|
| Truco | 2 | 1 to the caller |
| Retruco | 3 | 2 to the caller |
| Vale cuatro | 4 | 3 to the caller |

- Called on one's own turn, before playing a card.
- The other team answers: **quiero**, **no quiero**, or **raise** (retruco / vale cuatro), which means accepting and raising.
- Once accepted, only the team that **accepted** can raise (it "holds the quiero").
- If declined, the hand ends and the caller scores as shown.

## Envido

Played only in the **first trick**, before the calling player plays their card.

### Tanto of a hand

- Two or three cards of the same suit: 20 + the **two highest** of that suit.
- No cards of the same suit: the highest card.
- Sota, caballo and rey count **0** for the tanto.

Examples: 7 and 6 of swords = 33. Rey and 5 of coins = 25. Rey, caballo and sota of clubs = 20. 7 of coins, 4 of cups, rey of swords = 7.

### Calls

| Chain | Accepted | Declined |
|---|---|---|
| Envido | 2 | 1 |
| Envido + Envido | 4 | 2 |
| Real envido | 3 | 1 |
| Envido + Real envido | 5 | 2 |
| Envido + Envido + Real envido | 7 | 4 |
| Falta envido (after any chain) | The falta | What was built up before (at least 1) |

- After envido one can raise with another envido (only once), real envido or falta envido. After real envido, only falta envido.
- **Who wins:** the highest tanto among all players. **Tie: the player closest to mano wins.**
- **Falta envido:** worth what the leading team needs to finish the game.
- Tantos are shown automatically when accepted (no "son buenas").

### Envido goes first

If truco is called in the first trick and the rival team hasn't played the envido yet, it can answer with an envido before answering the truco. The envido is resolved first, then the truco is answered.

## Flor (optional)

- Flor: all three cards of the same suit. Its tanto is 20 plus the three cards (face cards count 0).
- Called in the first trick before playing, like envido; it can also answer an envido or a truco. **Flor cancels the envido**, and a player with flor cannot call envido.
- If the other team has no flor, it is worth **3** and is not answered.
- If the other team also has flor, it answers: **con flor me achico** (4 to the caller), **contraflor** or **contraflor al resto**.
- Accepted contraflor: the highest flor wins (tie: closest to mano) and is worth **6**; declined, 4 to its caller.
- Accepted contraflor al resto is worth what the leading team needs to win; declined, 4 (or 6 if it came after a contraflor).
- With declared points, flor is recorded in its own row of the score sheet.

## Pica-pica (6 players, optional)

- Configured in the lobby once 6 are seated: from how many malas to how many buenas pica-pica is played (by default, from 5 malas to 5 buenas). The leading team's score is what counts.
- Inside that range, a **round** hand (the six as teams) alternates with a **pica-pica** hand: three one-on-one duels, each player against the one opposite (seats 0-3, 1-4 and 2-5), with the cards of the same deal.
- In each duel the mano is the player closest to the table's mano. Each duel is played in full (truco, envido, flor, fold) and what each player wins goes to their team. The hand ends when all three duels end; if a team reaches the target with that, it wins.
- **To be defined:** the value of falta envido inside a duel (for now, what the leading team needs, as in a round hand) and other pica-pica details.

## Folding (irse al mazo)

The player on turn can fold: their team gives up the hand and the rival scores what the hand was worth at that moment (1, or the accepted truco). With 4 or 6 players the whole team folds.

## End of the game

The game always goes in **malas and buenas**: 9 and 9 (to 18), 12 and 12 (to 24) or 15 and 15 (to 30). The first team to complete the buenas wins. Points are added in the order they are won (envido before the hand), and the game ends as soon as a team gets there.

## Call modes

- **Declared points (default).** Calls are made out loud, as with real cards. The app only handles the cards: dealing, turns and tricks. Anyone can fold at any time (the hand is suggested for the rival) or declare the hand over after a no quiero. When the hand closes, everyone's tanto is shown, so whoever won the envido doesn't have to show their cards. At the end of each hand someone fills in a **score sheet** with one column per team and one row per game: the hand (truco, 1 to 4, for a single team), the envido and, if enabled, the flor. The app pre-fills the hand's winner from the tricks, and it can be changed. Entries can be corrected until the next hand starts. Envido and flor count before the hand to see who got there first.
- **Declared calls.** Every call is tapped on the phone; the app applies all the rules in this document and scores by itself. Good for playing remotely.

## Later

- Paying the envido when folding in the first trick without having called it.
- Malas and buenas for the falta envido.

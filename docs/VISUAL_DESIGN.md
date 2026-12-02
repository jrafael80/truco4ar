# Visual design

## The theme

Truco among friends, at a table, with the phone as your hand. Who uses it: friends and family in Argentina, aged 18 to 60-something, at home or in a bar. The main task on every screen: **see my hand and know what I have to do**, at a glance and with one hand.

## Where the decisions come from

From the **Spanish deck** (the classic printed one) and the **felt table**:

- The four suit colors: red cups, yellow coins, blue swords, green clubs.
- The white card with a big number in the corner.
- The red striped card back.
- The green felt table.
- Neighborhood bar and club signs, with heavy lettering, for the calls.

## Tokens

### Color

| Name | Hex | Use |
|---|---|---|
| Felt | `#1E5A43` | Table background |
| Felt dark | `#143F2F` | Bars, secondary button backgrounds |
| Card | `#FBF8F1` | Card faces, text on felt |
| Ink | `#221C18` | Text on cards |
| Cups | `#C8312B` | Cups suit, truco calls, card back |
| Gold | `#E2A91B` | Coins suit, main action, turn |
| Swords | `#2B5DA8` | Swords suit |
| Clubs | `#3F7D3A` | Clubs suit |

### Type

- **Alfa Slab One** for calls and card numbers: heavy sign lettering, readable from a distance.
- **Atkinson Hyperlegible** for everything else: designed to be easy to read, good for a small screen in a dim bar.

### Layout (phone, portrait)

```
┌──────────────────────────────┐
│ Nosotros 4  15 y 15  Ellos 7 │  score with tally marks
│        ( round table )       │  seats in playing order, turn, dealer, mano
│                              │
│   1ª       2ª       3ª       │  tricks in order (it is a sequence)
│  [7♣]     [..]               │
│  [3♠]                        │
│        ¡TRUCO!  (stamp)      │  the call shows big over the table
│                              │
│      [ 1 ]  [ 7 ]  [ 4 ]     │  my hand, big, tap to play
│ [Truco] [Envido]  [Al mazo]  │  actions
└──────────────────────────────┘
```

Alignment: centered on the table (it is a table), left-aligned in lists and text.

## Principles

1. **Calls are the memorable part.** When someone calls, a big stamp in sign lettering appears over the table, on every phone. Everything else is calm.
2. **My hand is the biggest thing on screen.** Cards are tapped with the thumb.
3. **Only show buttons that can be used now.** When it's not your turn, say who plays.
4. **No decoration that doesn't inform.** No all-caps labels or dotted separators.
5. **Points as tally marks,** the way they are written on paper: groups of 5 (square with a diagonal), 4 (square) or 3 (triangle), depending on the game length.

## Check against the generic

- The green felt background could read as a card-game cliché, but it comes from the theme and is what players see at a real table. It stays, in a worn felt tone rather than a casino one.
- A cream background with a serif font (the typical generated look) was discarded. The card white is only for cards.
- The accent colors were not picked by taste: they are the suit colors.

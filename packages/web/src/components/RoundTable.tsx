// The table seen from above: each player in their seat, in real playing order.
// Play goes counterclockwise: the next player is on your right. You (or seat 0
// on the TV) at the bottom; the next one to your right, and so on around.

export interface Seat {
  name: string | null;
  /** null: not known yet (free seat in the lobby). */
  team: 0 | 1 | null;
  connected?: boolean;
  cards?: number;
}

export function RoundTable({
  seats: seats,
  bottom: bottom,
  me: me = null,
  turn: turn = null,
  lead: lead = null,
  dealer: dealer = null,
  showOpposites: showOpposites = false,
  size: size = 'small',
  onPick: onPick,
}: {
  seats: Seat[];
  /** Seat drawn at the bottom. */
  bottom: number;
  me?: number | null;
  turn?: number | null;
  lead?: number | null;
  dealer?: number | null;
  /** Draw a line between opposite players (pica-pica). */
  showOpposites?: boolean;
  size?: 'small' | 'large';
  /** If given, free seats can be tapped to sit there. */
  onPick?: (seat: number) => void;
}) {
  const n = seats.length;
  const pos = (i: number) => {
    const r = (i - bottom + n) % n;
    // The bottom is 270°; counterclockwise seen from above = the next one to the right.
    const angle = ((270 + (r * 360) / n) * Math.PI) / 180;
    return { x: 50 + 40 * Math.cos(angle), y: 50 - 38 * Math.sin(angle) };
  };

  return (
    <div className={`round-table round-table-${size}`} role="list" aria-label="Orden de la mesa">
      <div className="round-table-felt" aria-hidden>
        {showOpposites && n >= 4 && (
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="round-table-lines">
            {Array.from({ length: n / 2 }, (_, i) => {
              const a = pos(i);
              const b = pos(i + n / 2);
              return <line key={i} x1={a.x} y1={a.y} x2={b.x} y2={b.y} />;
            })}
          </svg>
        )}
        <span className="round-table-direction">↺</span>
      </div>
      {seats.map((s, i) => {
        const { x, y } = pos(i);
        const free = s.name === null;
        const classes = [
          'seat',
          free ? 'seat-free' : '',
          turn === i ? 'seat-turn' : '',
          me === i ? 'seat-me' : '',
        ].join(' ');
        const tags = [lead === i ? 'mano' : null, dealer === i ? 'reparte' : null].filter(Boolean);
        const content = (
          <>
            <span className="seat-name">
              {s.team !== null && <span className={`team-dot team-${s.team}`} aria-hidden />}
              {free ? 'Libre' : s.name}
              {me === i && ' (vos)'}
            </span>
            {(tags.length > 0 || s.connected === false) && (
              <span className="seat-tags">
                {tags.join(' · ')}
                {s.connected === false && (tags.length ? ' · ' : '') + 'sin conexión'}
              </span>
            )}
            {s.cards !== undefined && s.cards > 0 && (
              <span className="seat-cards" aria-label={`${s.cards} cartas`}>
                {'▮'.repeat(s.cards)}
              </span>
            )}
          </>
        );
        const position = { left: `${x}%`, top: `${y}%` };
        return free && onPick ? (
          <button
            key={i}
            className={`${classes} seat-pickable`}
            style={position}
            onClick={() => onPick(i)}
            aria-label={`Sentarme en el lugar ${i + 1}`}
          >
            {content}
            <span className="seat-tags">sentarme acá</span>
          </button>
        ) : (
          <div key={i} role="listitem" className={classes} style={position}>
            {content}
          </div>
        );
      })}
    </div>
  );
}

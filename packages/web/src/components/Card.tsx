import type { Card as CardData, Suit } from '@truco/engine';

const FACE_CARD: Record<number, string> = { 10: '10', 11: '11', 12: '12' };

/** Simple drawing of each suit of the Spanish deck. */
export function SuitIcon({ suit: suit, size: size = 40 }: { suit: Suit; size?: number }) {
  const common = { width: size, height: size, viewBox: '0 0 40 40', 'aria-hidden': true } as const;
  switch (suit) {
    case 'coins':
      return (
        <svg {...common}>
          <circle cx="20" cy="20" r="16" fill="var(--gold)" />
          <circle cx="20" cy="20" r="10" fill="none" stroke="#9a6f07" strokeWidth="2.5" />
          <circle cx="20" cy="20" r="3.5" fill="#9a6f07" />
        </svg>
      );
    case 'cups':
      return (
        <svg {...common}>
          <path d="M8 6h24c0 10-4 16-10 17v7h6v4H12v-4h6v-7C12 22 8 16 8 6z" fill="var(--cups)" />
        </svg>
      );
    case 'swords':
      return (
        <svg {...common}>
          <path d="M20 2l4 6v18h-8V8z" fill="var(--swords)" />
          <rect x="10" y="26" width="20" height="4" rx="2" fill="var(--swords)" />
          <rect x="18" y="30" width="4" height="7" fill="var(--swords)" />
        </svg>
      );
    case 'clubs':
      return (
        <svg {...common}>
          <path d="M15 4c6-2 11 1 11 6l-3 26h-6L14 12c-2-3-2-7 1-8z" fill="var(--clubs)" />
          <circle cx="17" cy="11" r="2" fill="#2a5626" />
          <circle cx="21" cy="19" r="2" fill="#2a5626" />
        </svg>
      );
  }
}

const SUIT_NAME: Record<Suit, string> = { swords: 'espadas', clubs: 'bastos', coins: 'oros', cups: 'copas' };

export function Card({
  card: card,
  small: small = false,
  onClick,
  disabled: disabled = false,
}: {
  card: CardData;
  small?: boolean;
  onClick?: () => void;
  disabled?: boolean;
}) {
  const number = FACE_CARD[card.number] ?? String(card.number);
  const tag = `${card.number} de ${SUIT_NAME[card.suit]}`;
  const content = (
    <>
      <span className="card-rank" style={{ color: `var(--${card.suit})` }}>
        {number}
      </span>
      <span className="card-suit">
        <SuitIcon suit={card.suit} size={small ? 26 : 48} />
      </span>
      <span className="card-rank card-rank-bottom" style={{ color: `var(--${card.suit})` }}>
        {number}
      </span>
    </>
  );
  const cls = `card ${small ? 'card-small' : ''}`;
  if (onClick) {
    return (
      <button className={`${cls} card-button`} onClick={onClick} disabled={disabled} aria-label={`Tirar el ${tag}`}>
        {content}
      </button>
    );
  }
  return (
    <div className={cls} role="img" aria-label={tag}>
      {content}
    </div>
  );
}

export function CardBack({ small: small = true }: { small?: boolean }) {
  return <div className={`card card-back ${small ? 'card-mini' : ''}`} aria-hidden />;
}

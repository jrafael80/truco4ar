import type { Carta as TCarta, Palo } from '@truco/engine';

const FIGURA: Record<number, string> = { 10: '10', 11: '11', 12: '12' };

/** Dibujo simple de cada palo de la baraja española. */
export function IconoPalo({ palo, tam = 40 }: { palo: Palo; tam?: number }) {
  const comun = { width: tam, height: tam, viewBox: '0 0 40 40', 'aria-hidden': true } as const;
  switch (palo) {
    case 'oro':
      return (
        <svg {...comun}>
          <circle cx="20" cy="20" r="16" fill="var(--oro)" />
          <circle cx="20" cy="20" r="10" fill="none" stroke="#9a6f07" strokeWidth="2.5" />
          <circle cx="20" cy="20" r="3.5" fill="#9a6f07" />
        </svg>
      );
    case 'copa':
      return (
        <svg {...comun}>
          <path d="M8 6h24c0 10-4 16-10 17v7h6v4H12v-4h6v-7C12 22 8 16 8 6z" fill="var(--copa)" />
        </svg>
      );
    case 'espada':
      return (
        <svg {...comun}>
          <path d="M20 2l4 6v18h-8V8z" fill="var(--espada)" />
          <rect x="10" y="26" width="20" height="4" rx="2" fill="var(--espada)" />
          <rect x="18" y="30" width="4" height="7" fill="var(--espada)" />
        </svg>
      );
    case 'basto':
      return (
        <svg {...comun}>
          <path d="M15 4c6-2 11 1 11 6l-3 26h-6L14 12c-2-3-2-7 1-8z" fill="var(--basto)" />
          <circle cx="17" cy="11" r="2" fill="#2a5626" />
          <circle cx="21" cy="19" r="2" fill="#2a5626" />
        </svg>
      );
  }
}

const NOMBRE_PALO: Record<Palo, string> = { espada: 'espadas', basto: 'bastos', oro: 'oros', copa: 'copas' };

export function Carta({
  carta,
  chica = false,
  onClick,
  deshabilitada = false,
}: {
  carta: TCarta;
  chica?: boolean;
  onClick?: () => void;
  deshabilitada?: boolean;
}) {
  const numero = FIGURA[carta.numero] ?? String(carta.numero);
  const etiqueta = `${carta.numero} de ${NOMBRE_PALO[carta.palo]}`;
  const contenido = (
    <>
      <span className="carta-numero" style={{ color: `var(--${carta.palo})` }}>
        {numero}
      </span>
      <span className="carta-palo">
        <IconoPalo palo={carta.palo} tam={chica ? 26 : 48} />
      </span>
      <span className="carta-numero carta-numero-abajo" style={{ color: `var(--${carta.palo})` }}>
        {numero}
      </span>
    </>
  );
  const clase = `carta ${chica ? 'carta-chica' : ''}`;
  if (onClick) {
    return (
      <button className={`${clase} carta-boton`} onClick={onClick} disabled={deshabilitada} aria-label={`Tirar el ${etiqueta}`}>
        {contenido}
      </button>
    );
  }
  return (
    <div className={clase} role="img" aria-label={etiqueta}>
      {contenido}
    </div>
  );
}

export function Dorso({ chica = true }: { chica?: boolean }) {
  return <div className={`carta carta-dorso ${chica ? 'carta-mini' : ''}`} aria-hidden />;
}

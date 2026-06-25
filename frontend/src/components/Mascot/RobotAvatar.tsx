// ============================================================
// RobotAvatar — ilustração SVG do robô Claudinho.
// Desenho simples e amigável: cabeça arredondada, olhos grandes
// com brilho, sorriso e antena. Cores adaptam ao tema via CSS vars.
// ============================================================

interface RobotAvatarProps {
  size?: number;
  className?: string;
}

export function RobotAvatar({ size = 44, className }: RobotAvatarProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      className={className}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      {/* Antena */}
      <line x1="32" y1="10" x2="32" y2="4" stroke="var(--color-accent-light)" strokeWidth="2.5" strokeLinecap="round" />
      <circle cx="32" cy="4" r="3" fill="var(--color-accent-bright)" />

      {/* Cabeca -- quadrado bem arredondado */}
      <rect
        x="8" y="10" width="48" height="44" rx="18"
        fill="var(--color-accent)"
      />
      <rect
        x="8" y="10" width="48" height="44" rx="18"
        fill="url(#robotGlow)"
        opacity="0.5"
      />

      {/* Visor -- area dos olhos, levemente mais escura */}
      <rect x="14" y="22" width="36" height="22" rx="11" fill="rgba(0,0,0,0.18)" />

      {/* Olhos */}
      <circle cx="24" cy="33" r="6" fill="#FFFFFF" />
      <circle cx="40" cy="33" r="6" fill="#FFFFFF" />
      <circle cx="25.5" cy="31.5" r="2.4" fill="var(--color-accent)" />
      <circle cx="41.5" cy="31.5" r="2.4" fill="var(--color-accent)" />
      {/* Brilho nos olhos */}
      <circle cx="26.5" cy="30" r="0.9" fill="#FFFFFF" />
      <circle cx="42.5" cy="30" r="0.9" fill="#FFFFFF" />

      {/* Sorriso */}
      <path
        d="M24 48 Q32 53 40 48"
        stroke="#FFFFFF"
        strokeWidth="2.6"
        strokeLinecap="round"
        fill="none"
      />

      {/* Bochechas -- detalhe de carisma */}
      <circle cx="15" cy="40" r="2.5" fill="var(--color-accent-bright)" opacity="0.6" />
      <circle cx="49" cy="40" r="2.5" fill="var(--color-accent-bright)" opacity="0.6" />

      <defs>
        <radialGradient id="robotGlow" cx="35%" cy="25%" r="70%">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.35" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
        </radialGradient>
      </defs>
    </svg>
  );
}

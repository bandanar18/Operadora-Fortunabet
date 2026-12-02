import { Link } from 'react-router-dom';

export function BrandMark({ className, alt = 'Fortuna.Bet', lightSurface = false }: {
  className?: string;
  alt?: string;
  lightSurface?: boolean;
}) {
  const logo = (
    <img
      src={lightSurface ? '/marca/fortunabet-logo-oscuro.png' : '/marca/fortunabet-logo.png'}
      width={260}
      height={60}
      alt={alt}
      className={className}
    />
  );
  return lightSurface ? logo : (
    <span className="brand-mark">
      {logo}
      <span className="brand-santa-hat" aria-hidden="true"><span /></span>
    </span>
  );
}

export function Logo() {
  return (
    <Link to="/" className="fortuna-logo flex shrink-0" aria-label="Fortuna.Bet, la suerte también juega aquí. Inicio">
      <BrandMark alt="" className="h-6 w-auto min-[390px]:h-7 sm:h-10" />
    </Link>
  );
}

export function InstituteMark({ className = '' }: { className?: string }) {
  return (
    <div className={`institute-mark ${className}`}>
      <img src="/marca/instituto-loteria-merida.jpg" width="320" height="320" alt="Logo de la Lotería de Mérida" />
      <div>Instituto de la<br /><strong>Lotería de Mérida</strong></div>
    </div>
  );
}

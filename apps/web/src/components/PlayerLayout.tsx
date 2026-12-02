import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../lib/auth';
import { money } from '../lib/format';
import { useBalances, usePlatform } from '../lib/queries';
import { LiveDot } from '../lib/realtime';
import { DemoBanner, DemoNotice } from './Demo';
import { InstituteMark, Logo } from './Brand';
import { HomeExtras } from './HomeExtras';
import { HomeHero } from './HomeHero';
import { Spinner } from './ui';

/** Barra inferior en el celular: lo del jugador (la casa de apuestas va en el menú de arriba). */
const NAV = [
  { to: '/jugar', label: 'Jugar', icon: '🎲', end: true },
  { to: '/futuros', label: 'Futuros', icon: '📈' },
  { to: '/tickets', label: 'Jugadas', icon: '🎟️' },
  { to: '/resultados', label: 'Resultados', icon: '📋' },
  { to: '/billetera', label: 'Billetera', icon: '💰' },
  { to: '/cuenta', label: 'Cuenta', icon: '👤' },
];

const SITE = [
  { label: 'Inicio', to: '/', end: true },
  { label: 'Lotería', to: '/jugar' },
  { label: 'Deportes', to: '/deportes' },
  { label: 'Resultados', to: '/resultados' },
  { label: 'Manuales', to: '/manuales-juegos' },
];

function SiteNav({ className = '', sports }: { className?: string; sports: boolean }) {
  const base = 'relative whitespace-nowrap px-1 py-2 text-[15px] font-semibold transition-colors';
  const line = 'after:absolute after:inset-x-1 after:-bottom-0.5 after:h-[3px] after:rounded-full after:bg-oro-500';
  return (
    <nav aria-label="Secciones" className={className}>
      {SITE.filter(({ to }) => sports || to !== '/deportes').map((item) => (
          <NavLink
            key={item.label}
            to={item.to}
            end={item.end}
            className={({ isActive }) => `${base} ${isActive ? `text-oro-400 ${line}` : 'text-white/85 hover:text-white'}`}
          >
            {item.label}
          </NavLink>
      ))}
    </nav>
  );
}

const UserIcon = () => (
  <svg viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor" aria-hidden="true">
    <circle cx="12" cy="8" r="4.2" />
    <path d="M3.5 21c.6-4.4 4-7 8.5-7s7.9 2.6 8.5 7z" />
  </svg>
);

export function PlayerLayout() {
  const { user, logout, ready } = useAuth();
  const isPlayer = user?.kind === 'PLAYER';
  const balances = useBalances(isPlayer);
  const platform = usePlatform();
  const { pathname } = useLocation();
  const hideFutures = platform.data?.futuresEnabled !== true;
  const nav = hideFutures ? NAV.filter((item) => item.to !== '/futuros') : NAV;
  const home = pathname === '/jugar';
  const sports = platform.data?.sportsEnabled === true;

  if (!ready) return <Spinner />;

  return (
    <div className="player-dark flex min-h-dvh flex-col pb-[calc(3.5rem+env(safe-area-inset-bottom))] md:pb-0">
      <header className="sticky top-0 z-40 bg-gradient-to-b from-selva-950 to-selva-900 text-white shadow-[0_2px_12px_rgba(0,0,0,.35)]">
        <div className="flex w-full items-center gap-2 px-3 sm:gap-3 sm:px-6 lg:px-10 2xl:px-14 py-2 sm:py-2.5 lg:gap-6">
          <Logo />
          <SiteNav sports={sports} className="ml-2 hidden min-w-0 flex-1 items-center justify-center gap-4 xl:flex 2xl:ml-4 2xl:gap-7" />
          <div className="ml-auto flex shrink-0 items-center gap-2 xl:ml-0">
            <span className="hidden sm:block">
              <LiveDot dark />
            </span>
            {isPlayer && balances.data && (
              <Link to="/billetera" className="flex flex-col items-end rounded-lg bg-white/10 px-3 py-1 text-right leading-tight ring-1 ring-white/15 hover:bg-white/15">
                {balances.data.map((b) => (
                  <span key={b.currency} className="text-xs font-semibold tabular-nums">
                    {money(b.cash, b.currency)}
                  </span>
                ))}
              </Link>
            )}
            {isPlayer && (
              <span className="hidden items-center gap-1 md:flex">
                {nav
                  .filter((n) => !['/jugar', '/resultados', '/billetera'].includes(n.to))
                  .map((n) => (
                    <NavLink
                      key={n.to}
                      to={n.to}
                      className={({ isActive }) => `rounded-lg px-2.5 py-1.5 text-sm ${isActive ? 'bg-white/15 font-semibold' : 'text-white/80 hover:bg-white/10'}`}
                    >
                      {n.label}
                    </NavLink>
                  ))}
              </span>
            )}
            {user?.kind === 'STAFF' && (
              <Link to="/admin" className="btn-accent px-3 py-1.5">
                Backoffice
              </Link>
            )}
            {user ? (
              <button className="rounded-lg px-2 py-1.5 text-sm text-white/80 hover:bg-white/10" onClick={logout}>
                Salir
              </button>
            ) : (
              <>
                <Link
                  to="/login"
                  className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold whitespace-nowrap ring-1 ring-white/70 hover:bg-white/10 sm:px-5 sm:py-2.5"
                >
                  <UserIcon />
                  <span className="hidden sm:inline">Iniciar sesión</span>
                  <span className="sm:hidden">Entrar</span>
                </Link>
                <Link
                  to="/registro"
                  className="flex items-center gap-2 rounded-xl whitespace-nowrap bg-gradient-to-b from-oro-400 to-oro-600 px-3 py-2 text-sm font-bold text-selva-950 shadow-[0_0_18px_rgba(217,170,75,.45)] hover:brightness-105 sm:px-5 sm:py-2.5"
                >
                  <span className="hidden sm:inline">
                    <UserIcon />
                  </span>
                  Registrarse
                </Link>
              </>
            )}
          </div>
        </div>
        <SiteNav sports={sports} className="no-scrollbar flex gap-5 overflow-x-auto border-t border-white/10 px-4 sm:px-6 lg:px-10 xl:hidden" />
        <DemoBanner />
      </header>

      {home && <HomeHero signedIn={!!user} />}

      <main className={`mx-auto w-full flex-1 ${home ? 'px-4 sm:px-6 lg:px-10 2xl:px-14 py-7 lg:py-9' : 'max-w-6xl px-4 py-5'}`}>
        <Outlet />
      </main>

      {home && <HomeExtras />}

      <SiteFooter license={platform.data?.licenseLabel} />

      <nav className={`fixed inset-x-0 bottom-0 z-40 grid ${hideFutures ? 'grid-cols-5' : 'grid-cols-6'} border-t border-white/10 bg-selva-950/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden`}>
        {nav.map((n) => (
          <NavLink
            key={n.to}
            to={n.to}
            end={n.end}
            className={({ isActive }) => `flex h-14 flex-col items-center justify-center gap-0.5 text-[10px] leading-tight ${isActive ? 'font-semibold text-oro-400' : 'text-white/55'}`}
          >
            <span className="text-lg leading-none">{n.icon}</span>
            {n.label}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}

/** Redes sociales: íconos sin enlace hasta que existan las cuentas. */
const SOCIAL: { label: string; path: string }[] = [
  { label: 'Instagram', path: 'M7.5 3h9A4.5 4.5 0 0 1 21 7.5v9a4.5 4.5 0 0 1-4.5 4.5h-9A4.5 4.5 0 0 1 3 16.5v-9A4.5 4.5 0 0 1 7.5 3Zm4.5 5a4 4 0 1 0 0 8 4 4 0 0 0 0-8Zm5-1.5a1 1 0 1 0 0 2 1 1 0 0 0 0-2Z' },
  { label: 'Facebook', path: 'M13.5 21v-7.5h2.6l.4-3h-3V8.6c0-.9.3-1.5 1.6-1.5h1.6V4.4a21 21 0 0 0-2.4-.1c-2.4 0-4 1.5-4 4.1v2.1H7.7v3h2.6V21Z' },
  { label: 'X', path: 'M4 4h4.6l3.6 5 4.2-5H19l-5.6 6.5L20 20h-4.6l-3.9-5.4L6.8 20H4.3l6-7Z' },
  { label: 'YouTube', path: 'M21.6 7.2a2.6 2.6 0 0 0-1.8-1.8C18.2 5 12 5 12 5s-6.2 0-7.8.4A2.6 2.6 0 0 0 2.4 7.2 27 27 0 0 0 2 12a27 27 0 0 0 .4 4.8 2.6 2.6 0 0 0 1.8 1.8C5.8 19 12 19 12 19s6.2 0 7.8-.4a2.6 2.6 0 0 0 1.8-1.8A27 27 0 0 0 22 12a27 27 0 0 0-.4-4.8ZM10 15V9l5.2 3Z' },
];

const FOOTER_LINKS = [
  { label: 'Nosotros', to: '/nosotros' },
  { label: 'Manuales', to: '/manuales-juegos' },
  { label: 'Juego Responsable', to: '/cuenta' },
  { label: 'Soporte', to: '/soporte' },
  { label: 'Preguntas Frecuentes', to: '/preguntas-frecuentes' },
  { label: 'Contacto', to: '/contacto' },
];

function SiteFooter({ license }: { license?: string }) {
  return (
    <footer className="relative overflow-hidden border-t border-white/10 bg-gradient-to-b from-selva-900 to-selva-950 text-white">
      <div className="flex flex-col items-center gap-8 px-4 py-10 text-center sm:px-6 lg:px-10 lg:py-12 xl:flex-row xl:justify-between xl:gap-12 xl:text-left 2xl:px-14">
        <div className="flex flex-wrap items-center justify-center gap-5">
          <Logo />
          <InstituteMark />
        </div>
        <nav aria-label="Información" className="grid grid-cols-2 gap-x-8 gap-y-3 text-base text-white/85 sm:grid-cols-3 xl:text-lg">
          {FOOTER_LINKS.map((l) => (
              <Link key={l.label} to={l.to} className="hover:text-oro-400">
                {l.label}
              </Link>
          ))}
        </nav>
        <ul className="flex items-center gap-6" aria-label="Redes sociales (próximamente)">
          {SOCIAL.map((x) => (
            <li key={x.label} title={`${x.label} · próximamente`}>
              <svg viewBox="0 0 24 24" className="h-9 w-9 fill-white/90" role="img" aria-label={x.label}>
                <path d={x.path} fillRule="evenodd" />
              </svg>
            </li>
          ))}
        </ul>
      </div>
      <div className="border-t border-white/10 px-4 py-5 text-center text-xs text-white/55 sm:px-6 lg:px-10">
        <DemoNotice className="mx-auto mb-3 max-w-3xl text-left" />
        <p>{license}</p>
        <p className="mt-1">Solo mayores de 18 años · Juega con responsabilidad · Horario: America/Caracas</p>
      </div>
      {/* Tricolor de Venezuela en el borde inferior. */}
      <div className="h-1.5 bg-gradient-to-r from-[#35a36a] via-[#0033a0] to-[#ce1126]" aria-hidden="true" />
    </footer>
  );
}

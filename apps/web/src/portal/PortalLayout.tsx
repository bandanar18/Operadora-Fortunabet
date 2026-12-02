import { ArrowUpRight, Menu, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useMatch } from 'react-router-dom';
import { BrandMark, InstituteMark } from '../components/Brand';
import { DEMO_SHORT } from '../components/Demo';
import { useAuth } from '../lib/auth';
import { navigation } from './catalog';
import { SupportBot } from './SupportBot';
import './portal.css';

export function ScrollToPage() {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView();
    else window.scrollTo(0, 0);
  }, [pathname, hash]);
  return null;
}

function OperatorLogo() {
  return (
    <Link to="/" className="operator-logo" aria-label="Fortuna.Bet, la suerte también juega aquí. Inicio">
      <BrandMark alt="" />
    </Link>
  );
}

export function PortalLayout() {
  const { user } = useAuth();
  const { pathname } = useLocation();
  const inGame = useMatch('/maquinitas/:gameId/jugar') !== null;
  const [menuPath, setMenuPath] = useState<string | null>(null);
  const open = menuPath === pathname;
  const toggleMenu = () => setMenuPath(open ? null : pathname);
  const staffAccess = user?.kind === 'PLAYER' ? '/login' : '/admin';

  return (
    <div className={`portal-site${inGame ? ' portal-game' : ''}`}>
      <a className="portal-skip" href="#contenido">Saltar al contenido</a>
      <div className="portal-demo"><span />{DEMO_SHORT}</div>
      <header className="portal-header" onKeyDown={(event) => event.key === 'Escape' && setMenuPath(null)}>
        <div className="portal-container portal-navbar">
          <OperatorLogo />
          <button className="portal-menu-button" type="button" aria-label={open ? 'Cerrar menú' : 'Abrir menú'} aria-expanded={open} aria-controls="portal-navigation" onClick={toggleMenu}>
            {open ? <X size={23} /> : <Menu size={23} />}
          </button>
          <nav id="portal-navigation" className={`portal-nav ${open ? 'is-open' : ''}`} aria-label="Navegación principal">
            {navigation.map(({ label, to }) => (
              <NavLink key={to} to={to} end={to === '/'} onClick={() => setMenuPath(null)}>{label}</NavLink>
            ))}
          </nav>
          <Link className="portal-access" to="/contacto?interes=demo" onClick={() => setMenuPath(null)}>Solicitar demo <ArrowUpRight size={16} /></Link>
        </div>
      </header>
      <main id="contenido" tabIndex={-1} className="portal-main">
        <Outlet />
      </main>
      {!inGame && <footer className="portal-footer">
        <div className="portal-container portal-footer-grid">
          <div>
            <OperatorLogo />
            <p>Operadora de maquinitas de videolotería para salas y puntos de atención.</p>
            <InstituteMark />
          </div>
          <nav aria-label="Información">
            <h2>Explorar</h2>
            {navigation.filter(({ to }) => to !== '/').map(({ label, to }) => <Link key={to} to={to}>{label}</Link>)}
          </nav>
          <nav aria-label="Productos del catálogo">
            <h2>Maquinitas</h2>
            <Link to="/productos#juegos">Juegos demo</Link>
            <Link to="/productos/vlt">Ficha de terminales VLT</Link>
            <Link to="/documentacion">Manual de terminales</Link>
            <Link to="/contacto?interes=demo">Solicitar demostración</Link>
          </nav>
          <div>
            <h2>Operación</h2>
            <Link to={staffAccess}>Acceso al backoffice <ArrowUpRight size={14} /></Link>
            <Link to="/contacto?interes=soporte">Enviar una consulta</Link>
            <Link to="/nosotros#creditos">Créditos fotográficos</Link>
          </div>
        </div>
        <div className="portal-container portal-footer-note">
          <span>Fortuna.Bet · Mérida, Venezuela</span>
          <span>Solo mayores de 18 años · DEMO sin licencia</span>
        </div>
      </footer>}
      {!inGame && <SupportBot />}
    </div>
  );
}

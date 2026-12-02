import { ArrowRight, ArrowUpRight, BookOpen, Check, ChevronRight, ClipboardCheck, Headphones, Monitor, Power, Settings2 } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link, Navigate, useLocation, useParams, useSearchParams } from 'react-router-dom';
import { InstituteMark } from '../components/Brand';
import { DOCUMENT_BASE, MANUALS, PORTAL_IMAGES, TERMINAL } from './catalog';
import { VltGallery } from './VltGames';

const DEMO_LINK = '/contacto?interes=demo';
const TERMINAL_LINK = '/productos/vlt';

export function PageIntro({ label, title, children }: { label: string; title: string; children: ReactNode }) {
  return (
    <section className="portal-intro">
      <div className="portal-container">
        <p className="portal-kicker"><span />{label}</p>
        <h1>{title}</h1>
        <p className="portal-lead">{children}</p>
      </div>
    </section>
  );
}

function FeaturedTerminal() {
  return (
    <article className="operator-terminal">
      <div className="operator-terminal-photo">
        <img {...TERMINAL.image} alt="Terminal de autoservicio roja con pantalla táctil" loading="lazy" decoding="async" />
        <img {...PORTAL_IMAGES.cloverCabinet} alt="Maquinita ilustrada con tréboles y monedas doradas" loading="lazy" decoding="async" />
      </div>
      <div className="operator-terminal-copy">
        <span className="portal-quick-icon"><Monitor size={21} /></span>
        <h2>{TERMINAL.name}</h2>
        <p>{TERMINAL.description}</p>
        <Link className="portal-text-link" to={TERMINAL_LINK}>Ver ficha de terminales <ArrowUpRight size={17} /></Link>
      </div>
    </article>
  );
}

export function PortalHome() {
  return (
    <>
      <section className="operator-hero">
        <div className="portal-container operator-hero-grid">
          <div className="operator-hero-copy">
            <p className="portal-kicker"><span /> Operadora Fortuna.Bet</p>
            <h1>Maquinitas <em>de videolotería.</em></h1>
            <p className="portal-lead">Prueba las maquinitas Fortuna.Bet y conoce la propuesta de terminales VLT para salas y puntos de atención.</p>
            <div className="portal-actions">
              <Link className="portal-button" to="/productos#juegos">Explorar maquinitas <ArrowRight size={18} /></Link>
              <Link className="portal-button portal-secondary" to={DEMO_LINK}>Solicitar demostración <ArrowUpRight size={17} /></Link>
            </div>
          </div>
          <figure className="operator-hero-art">
            <img className="operator-hero-room" {...PORTAL_IMAGES.room} alt="" decoding="async" />
            <img className="operator-hero-cabinets" {...PORTAL_IMAGES.cabinets} alt="Tres maquinitas con pantallas iluminadas y marquesina compartida" fetchPriority="high" decoding="async" />
            <figcaption><Link to="/nosotros#creditos">Equipos de referencia <ArrowUpRight size={13} /></Link></figcaption>
          </figure>
        </div>
      </section>

      <div className="operator-quick">
        <div className="portal-container operator-quick-grid">
          <Link to={TERMINAL_LINK}><span className="portal-quick-icon"><Monitor size={20} /></span><span><strong>Ficha VLT</strong><small>Equipo y sesiones de sala</small></span><ArrowUpRight size={17} /></Link>
          <Link to="/documentacion"><span className="portal-quick-icon"><BookOpen size={20} /></span><span><strong>Manual de terminales</strong><small>Consulta y descarga en PDF</small></span><ArrowUpRight size={17} /></Link>
          <Link to="/soporte"><span className="portal-quick-icon"><Headphones size={20} /></span><span><strong>Soporte técnico</strong><small>Orientación e incidencias</small></span><ArrowUpRight size={17} /></Link>
        </div>
      </div>

      <section className="portal-container portal-section">
        <FeaturedTerminal />
      </section>

      <section className="portal-container portal-section">
        <div className="portal-section-heading"><div><p className="portal-kicker"><span /> Operación de sala</p><h2>De la instalación al cierre</h2></div><Link className="portal-text-link" to={TERMINAL_LINK + '?vista=operacion'}>Ver flujo operativo <ArrowRight size={17} /></Link></div>
        <div className="operator-process">
          <article><Settings2 size={24} /><h3>Puesta en marcha</h3><p>Revisa el equipo, la conectividad y el catálogo de la sala antes de abrir una sesión.</p></article>
          <article><Power size={24} /><h3>Sesiones de prueba</h3><p>Identifica la terminal y registra la apertura, el uso y el cierre.</p></article>
          <article><ClipboardCheck size={24} /><h3>Control de sala</h3><p>Registra incidencias y concilia los movimientos de prueba según el manual.</p></article>
        </div>
      </section>
      <PortalCallout title="Evalúa las terminales para tu sala" text="Cuéntanos cuántos equipos quieres evaluar y qué flujo necesitas revisar." />
    </>
  );
}

export function ProductsPage() {
  return (
    <>
      <PageIntro label="Catálogo VLT" title="Juegos de maquinitas">
        Explora las fichas, los manuales y las demostraciones de tragamonedas, ruletas y carreras.
      </PageIntro>
      <VltGallery />
      <section className="portal-container portal-section" aria-label="Catálogo de maquinitas"><FeaturedTerminal /></section>
      <PortalCallout title="Coordina una demostración de terminales" text="Indica el tipo de sala y la cantidad de terminales que quieres evaluar." />
    </>
  );
}

const LEGACY_PRODUCTS = ['deportes', 'golden-bets', 'virtuales', 'animalitos', 'animalitos-express', 'hipica'];

export function ProductPage() {
  const { slug } = useParams();
  if (slug === 'vlt') return <TerminalDetails />;
  if (slug && LEGACY_PRODUCTS.includes(slug)) return <Navigate to="/productos" replace />;
  return <PortalNotFound />;
}

const PRODUCT_VIEWS = [
  { id: 'funciones', title: 'Características', icon: Monitor },
  { id: 'operacion', title: 'Flujo operativo', icon: ClipboardCheck },
  { id: 'manuales', title: 'Documentación', icon: BookOpen },
] as const;

function TerminalDetails() {
  const [params, setParams] = useSearchParams();
  const view = PRODUCT_VIEWS.find(({ id }) => id === params.get('vista')) ?? PRODUCT_VIEWS[0];
  const doc = MANUALS.vlt;

  return (
    <>
      <section className="portal-container portal-section portal-product-detail">
        <nav className="portal-breadcrumb" aria-label="Ruta de navegación">
          <Link to="/">Inicio</Link><ChevronRight size={15} /><Link to="/productos">Maquinitas</Link><ChevronRight size={15} /><span aria-current="page">{TERMINAL.name}</span>
        </nav>
        <div className="portal-detail-grid">
          <div>
            <p className="portal-kicker"><span /> Equipo de sala</p>
            <h1>{TERMINAL.name}</h1>
            <p className="portal-lead">{TERMINAL.description}</p>
            <p className="portal-availability"><span /> Propuesta en evaluación</p>
            <div className="portal-actions">
              <Link className="portal-button" to="/contacto?interes=vlt">Consultar terminales <ArrowUpRight size={17} /></Link>
              <Link className="portal-button portal-secondary" to="/documentacion">Ver manual <BookOpen size={17} /></Link>
            </div>
          </div>
          <figure className="portal-detail-art portal-terminal-art">
            <img {...TERMINAL.image} alt="Terminal de autoservicio roja con pantalla táctil" decoding="async" />
          </figure>
        </div>
      </section>
      <section className="portal-pane-section">
        <div className="portal-container portal-views">
          <div className="portal-switches" role="group" aria-label="Información de terminales VLT">
            {PRODUCT_VIEWS.map(({ id, title, icon: Icon }) => (
              <button key={id} type="button" aria-pressed={view.id === id} onClick={() => setParams({ vista: id }, { replace: true })}><Icon size={19} />{title}<ChevronRight size={16} /></button>
            ))}
          </div>
          <div className="portal-view-content">
            <h2>{view.title}</h2>
            {view.id === 'funciones' && <ul className="portal-feature-list">{TERMINAL.features.map(({ title, text }) => <li key={title}><Check size={20} /><div><h3>{title}</h3><p>{text}</p></div></li>)}</ul>}
            {view.id === 'operacion' && <ol className="portal-steps">{TERMINAL.steps.map((step) => <li key={step}>{step}</li>)}</ol>}
            {view.id === 'manuales' && (
              <div className="portal-view-doc">
                <h3>{doc.title}</h3><p>{doc.description}</p>
                <a className="portal-text-link" href={DOCUMENT_BASE + doc.file} target="_blank" rel="noopener noreferrer">Abrir PDF <ArrowUpRight size={16} /></a>
                <Link className="portal-text-link" to="/documentacion">Ver documentación <ArrowRight size={16} /></Link>
              </div>
            )}
          </div>
        </div>
      </section>
      <section className="portal-container portal-section portal-detail-links">
        <Link className="portal-resource-link" to="/soporte"><Headphones size={22} /><span>Soporte de sala<small>Incidencias y consultas técnicas</small></span></Link>
        <Link className="portal-resource-link" to={DEMO_LINK}><Monitor size={22} /><span>Solicitar demostración<small>Evaluación de una terminal VLT</small></span></Link>
      </section>
    </>
  );
}

export function AboutPage() {
  const { hash } = useLocation();
  return (
    <>
      <PageIntro label="Nosotros" title="Operadora Fortuna.Bet">
        División de maquinitas de videolotería para salas y puntos de atención.
      </PageIntro>
      <section className="portal-container portal-section portal-about">
        <div className="portal-detail-art">
          <img {...PORTAL_IMAGES.room} alt="Sala de referencia con una fila de maquinitas iluminadas" decoding="async" />
        </div>
        <div>
          <h2>Operación de terminales</h2>
          <p className="portal-lead">Fortuna.Bet reúne la ficha de los equipos, el flujo propuesto para una sesión y los recursos de soporte. El manual cubre la puesta en marcha, el registro de incidencias y el cierre.</p>
          <Link className="portal-text-link" to="/documentacion">Consultar el manual VLT <ArrowUpRight size={17} /></Link>
          <InstituteMark />
        </div>
      </section>
      <div className="portal-container portal-credits">
        <details id="creditos" open={hash === '#creditos'}>
          <summary>Créditos fotográficos</summary>
          <p>Las imágenes de la portada muestran equipos y una sala de referencia.</p>
          <p>Fotografías de referencia de Lchung9779 utilizadas en la documentación de la operadora:</p>
          <ul>
            <li><a href="https://commons.wikimedia.org/wiki/File:Slot_Machines_at_the_Rio_Casino_in_Las_Vegas_1.jpg">Fotografía de sala</a></li>
            <li><a href="https://commons.wikimedia.org/wiki/File:Slot_Machines_at_the_Rio_Casino_in_Las_Vegas_2.jpg">Fotografía de terminal</a></li>
            <li><a href="https://creativecommons.org/licenses/by/4.0/">Licencia CC BY 4.0</a></li>
          </ul>
        </details>
      </div>
    </>
  );
}

export function PortalCallout({ title, text, to = DEMO_LINK, action = 'Solicitar demostración' }: { title: string; text: string; to?: string; action?: string }) {
  return (
    <section className="portal-callout">
      <div className="portal-container"><div><h2>{title}</h2><p>{text}</p></div><Link className="portal-button" to={to}>{action} <ArrowRight size={18} /></Link></div>
    </section>
  );
}

export function PortalNotFound() {
  return (
    <div className="portal-container portal-section">
      <h1>Página no encontrada</h1><p className="portal-lead">Revisa la dirección o regresa al inicio.</p>
      <Link className="portal-button" to="/">Volver a inicio <ArrowRight size={18} /></Link>
    </div>
  );
}

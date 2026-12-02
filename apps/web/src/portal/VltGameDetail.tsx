import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, ArrowRight, ArrowUpRight, BookOpen, Camera, Download, Gamepad2, Headphones, Monitor, Play, Sparkles } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { get } from '../lib/api';
import { gameGuide, type VltGameInfo } from './vltDetails';
import { gameCategory, gamePage, MANUAL_BASE, useVltGames, VltGameCard, type VltGame } from './VltGames';
import './vlt-detail.css';

const CATALOG = '/productos#juegos';
const SECTIONS = [
  ['caracteristicas', 'Características'],
  ['capturas', 'Capturas'],
  ['ayuda', 'Ayuda y documentación'],
] as const;
const CAPTURES = [
  { label: 'Pantalla de juego', suffix: '' },
  { label: 'Menú de ayuda', suffix: '-ayuda' },
] as const;

export function VltGameDetailPage() {
  const { gameId } = useParams();
  const games = useVltGames();
  const catalog = games.data ?? [];
  const index = catalog.findIndex((game) => game.id === gameId);
  const game = catalog[index];

  if (game) {
    const otherGames = [...catalog.slice(index + 1), ...catalog.slice(0, index)];
    const related = [
      ...otherGames.filter((item) => item.category === game.category),
      ...otherGames.filter((item) => item.category !== game.category),
    ].slice(0, 4);
    return <VltGameDetail key={game.id} game={game} related={related} />;
  }

  return (
    <section className="portal-container portal-section vlt-detail">
      <Link to={CATALOG} className="portal-text-link"><ArrowLeft size={17} /> Volver a maquinitas</Link>
      {games.isPending && <p className="vlt-catalog-feedback" role="status">Cargando ficha…</p>}
      {games.isError && <div className="vlt-catalog-feedback" role="alert">No se pudo cargar la ficha. <button type="button" className="portal-text-link" onClick={() => games.refetch()}>Reintentar</button></div>}
      {games.isSuccess && <h1>Juego no disponible</h1>}
    </section>
  );
}

function VltGameDetail({ game, related }: { game: VltGame; related: VltGame[] }) {
  const { hash } = useLocation();
  const config = useQuery({
    queryKey: ['vlt-game-info', game.id],
    queryFn: () => get<VltGameInfo>(`/vlt/games/${game.id}`),
    staleTime: 60_000,
  });
  const { features, steps, format, payment } = gameGuide(game, config.data);
  const manual = `${MANUAL_BASE}${game.id}.pdf`;

  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView();
  }, [hash]);

  return (
    <article className="portal-container vlt-detail">
      <Link to={CATALOG} className="portal-text-link vlt-detail-back"><ArrowLeft size={17} /> Volver a maquinitas</Link>
      <header className="vlt-detail-hero">
        <div className="vlt-detail-hero-art" aria-hidden="true">
          {game.image ? <img src={game.image} alt="" fetchPriority="high" /> : <Gamepad2 size={80} />}
        </div>
        <div className="vlt-detail-hero-copy">
          <p className="portal-kicker"><span />{gameCategory(game)}</p>
          <h1>{game.name}</h1>
          <p className="vlt-detail-tag">{game.tag}</p>
          <div className="portal-actions">
            <Link to={`${gamePage(game.id)}/jugar`} className="portal-button"><Play size={17} /> Jugar demo</Link>
            <Link to="#ayuda" className="portal-button portal-secondary"><BookOpen size={17} /> Ver ayuda</Link>
          </div>
        </div>
      </header>

      <dl className="vlt-detail-specs">
        <div><dt>Plataforma</dt><dd><Monitor size={17} /> Navegador web</dd></div>
        <div><dt>Formato</dt><dd>{format ?? gameCategory(game)}</dd></div>
        <div><dt>Modalidad de pago</dt><dd>{payment ?? 'Consulta el manual'}</dd></div>
      </dl>

      <nav className="vlt-detail-navigation" aria-label="Secciones de la ficha">
        {SECTIONS.map(([id, label]) => <Link key={id} to={`#${id}`}>{label}</Link>)}
      </nav>

      <section className="vlt-detail-about" aria-labelledby="vlt-about-heading">
        <h2 id="vlt-about-heading">Sobre el juego</h2>
        <p>{game.description}</p>
      </section>

      <section className="vlt-detail-section" id="caracteristicas" aria-labelledby="vlt-features-heading">
        <h2 id="vlt-features-heading">Características</h2>
        {config.isError && <p className="vlt-detail-note">No se pudo cargar toda la ficha técnica. <button type="button" className="portal-text-link" onClick={() => config.refetch()}>Reintentar</button></p>}
        <ul className="vlt-detail-features">
          {features.map(({ title, text }) => <li key={title}><Sparkles size={19} aria-hidden="true" /><h3>{title}</h3><p>{text}</p></li>)}
        </ul>
      </section>

      <VltCaptures game={game} />

      <section className="vlt-detail-section" id="ayuda" aria-labelledby="vlt-help-heading">
        <h2 id="vlt-help-heading">Ayuda y documentación</h2>
        <div className="vlt-detail-help">
          <div>
            <h3>Cómo jugar</h3>
            <ol className="portal-steps">{steps.map((step) => <li key={step}>{step}</li>)}</ol>
          </div>
          <div>
            <h3>Manual y reglamento</h3>
            <p>Consulta los controles, las reglas y la tabla de pagos de {game.name}.</p>
            <div className="portal-actions">
              <a className="portal-button portal-secondary" href={manual} target="_blank" rel="noopener noreferrer">Abrir PDF <ArrowUpRight size={17} /></a>
              <a className="portal-button portal-secondary" href={manual} download>Descargar PDF <Download size={17} /></a>
            </div>
            <Link to="/soporte" className="portal-text-link"><Headphones size={17} /> Soporte técnico</Link>
          </div>
        </div>
      </section>

      {related.length > 0 && <section className="vlt-detail-section" aria-labelledby="vlt-related-heading">
        <div className="portal-section-heading">
          <h2 id="vlt-related-heading">Más maquinitas</h2>
          <Link to={CATALOG} className="portal-text-link">Ver catálogo <ArrowRight size={17} /></Link>
        </div>
        <ul className="vlt-detail-related">
          {related.map((item) => <li key={item.id}><VltGameCard game={item} /></li>)}
        </ul>
      </section>}
    </article>
  );
}

function VltCaptures({ game }: { game: VltGame }) {
  const [active, setActive] = useState(0);
  const { label, suffix } = CAPTURES[active];
  const image = `/capturas/juegos/${game.id}${suffix}.jpg`;
  return (
    <section className="vlt-detail-section vlt-detail-gallery" id="capturas" aria-labelledby="vlt-captures-heading">
      <div>
        <h2 id="vlt-captures-heading">Capturas de pantalla</h2>
        <div className="portal-filters vlt-detail-capture-options" role="group" aria-label="Capturas del juego">
          {CAPTURES.map((capture, index) => (
            <button key={capture.label} type="button" aria-pressed={active === index} aria-controls="vlt-capture" onClick={() => setActive(index)}>
              <Camera size={16} aria-hidden="true" /> {capture.label}
            </button>
          ))}
        </div>
      </div>
      <figure id="vlt-capture">
        <img key={image} src={image} width={1280} height={800} alt={`${label} de ${game.name}`} loading="lazy" decoding="async" />
        <figcaption>
          <span>{label}</span>
          <a href={image} target="_blank" rel="noopener noreferrer" className="portal-text-link">Abrir captura <ArrowUpRight size={16} /></a>
        </figcaption>
      </figure>
    </section>
  );
}

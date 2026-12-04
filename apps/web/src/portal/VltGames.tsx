import { useMutation, useQuery } from '@tanstack/react-query';
import { ArrowLeft, ArrowRight, ArrowUpRight, BookOpen, Coins, Gamepad2, Search } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { get, post } from '../lib/api';

const CATEGORIES = {
  tragamonedas: 'Tragamonedas',
  ruleta: 'Ruleta',
  zoo: 'FortunaZoo',
  carreras: 'Carreras',
};

type GameCategory = keyof typeof CATEGORIES;

export type VltGame = {
  id: string;
  name: string;
  category: GameCategory;
  tag: string;
  description: string;
  image?: string;
};

export const GAME_API = '/api/v1/vlt';
/** Manuales generados con scripts/generate-game-manuals.mjs, uno por juego. */
export const MANUAL_BASE = '/manuales/juegos/';
export const gamePage = (id: string) => `/maquinitas/${id}`;
export const gameCategory = (game: VltGame) => CATEGORIES[game.category];
const normalize = (text: string) => text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim();

export function useVltGames() {
  return useQuery({
    queryKey: ['vlt-games'],
    queryFn: () => get<VltGame[]>('/vlt/games'),
    staleTime: 60_000,
  });
}

export function VltGameCard({ game }: { game: VltGame }) {
  return (
    <Link to={gamePage(game.id)} className="vlt-game-card">
      <div className="vlt-cover">
        {game.image ? <img src={game.image} alt="" width="480" height="270" loading="lazy" decoding="async" /> : <Gamepad2 size={38} />}
      </div>
      <div className="vlt-card-content">
        <span className="vlt-card-kind">{gameCategory(game)}</span>
        <h3>{game.name}</h3>
        <p>{game.tag}</p>
        <span className="vlt-card-action">Ver ficha <ArrowRight size={16} /></span>
      </div>
    </Link>
  );
}

export function VltGallery() {
  const games = useVltGames();
  const [category, setCategory] = useState<GameCategory | 'todas'>('todas');
  const [search, setSearch] = useState('');
  const term = normalize(search);
  const matches = (games.data ?? []).filter((game) =>
    (category === 'todas' || game.category === category) && normalize(game.name).includes(term),
  );

  return (
    <section className="portal-container portal-section vlt-catalog" id="juegos" aria-labelledby="vlt-games-heading">
      <div className="portal-section-heading">
        <h2 id="vlt-games-heading">Juegos disponibles</h2>
        <label className="vlt-search">
          <Search size={19} aria-hidden="true" />
          <span className="sr-only">Buscar juego por nombre</span>
          <input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Buscar juego" />
        </label>
      </div>
      <div className="vlt-catalog-filters">
        <div className="portal-filters" role="group" aria-label="Tipo de juego">
          <button type="button" aria-pressed={category === 'todas'} onClick={() => setCategory('todas')}>Todos</button>
          {(Object.keys(CATEGORIES) as GameCategory[]).map((id) => (
            <button type="button" key={id} aria-pressed={category === id} onClick={() => setCategory(id)}>{CATEGORIES[id]}</button>
          ))}
        </div>
        {games.data && <p role="status">{matches.length} {matches.length === 1 ? 'juego' : 'juegos'}</p>}
      </div>
      {games.isPending && <p className="vlt-catalog-feedback" role="status">Cargando juegos…</p>}
      {games.isError && <div className="vlt-catalog-feedback" role="alert">El catálogo no está disponible en este momento. <button type="button" className="portal-text-link" onClick={() => games.refetch()}>Reintentar</button></div>}
      {games.data && !matches.length && <p className="vlt-catalog-feedback">No hay juegos que coincidan con la búsqueda.</p>}
      <ul className="vlt-game-grid">
        {matches.map((game) => (
          <li key={game.id}>
            <VltGameCard game={game} />
          </li>
        ))}
      </ul>
    </section>
  );
}

export function VltPlayPage() {
  const { gameId } = useParams();
  const games = useVltGames();
  const game = games.data?.find(({ id }) => id === gameId);

  return (
    <section className="portal-container vlt-play">
      <Link className="portal-text-link vlt-back" to={gameId ? gamePage(gameId) : '/productos#juegos'}><ArrowLeft size={17} /> Volver a la ficha</Link>
      {games.isPending && <p className="vlt-catalog-feedback" role="status">Cargando juego…</p>}
      {games.isError && <div className="vlt-catalog-feedback" role="alert">No se pudo abrir el juego. <button type="button" className="portal-text-link" onClick={() => games.refetch()}>Reintentar</button></div>}
      {games.isSuccess && !game && <h1>Juego no disponible</h1>}
      {game && <VltDemo key={game.id} game={game} />}
    </section>
  );
}

type DemoBalance = { balance: number };
let activation: Promise<DemoBalance> | undefined;

function activateDemo(refill: boolean) {
  if (refill) return post<DemoBalance>('/vlt/auth/demo', { refill: true });
  activation ??= post<DemoBalance>('/vlt/auth/demo').finally(() => { activation = undefined; });
  return activation;
}

function VltDemo({ game }: { game: VltGame }) {
  const [classic, setClassic] = useState(false);
  const gameUrl = `${GAME_API}/play/${game.id}${classic ? '?gabinete=clasico' : ''}`;
  const [frame, setFrame] = useState(0);
  const started = useRef(false);
  const { mutate, isPending, isError, data, variables } = useMutation({
    mutationFn: activateDemo,
    onSuccess: () => setFrame((value) => value + 1),
  });

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    mutate(false);
  }, [mutate]);

  return (
    <>
      <div className="vlt-play-heading">
        <div>
          <h1>{game.name}</h1>
          <p>{game.description}</p>
        </div>
        <div className="vlt-play-actions">
          {frame > 0 && (
            <button type="button" className="portal-button" disabled={isPending} onClick={() => mutate(true)}>
              <Coins size={17} /> {isPending ? 'Recargando…' : 'Recargar créditos demo'}
            </button>
          )}
          <Link className="portal-button portal-secondary" to={`${gamePage(game.id)}#ayuda`}><BookOpen size={17} /> Ayuda y manual</Link>
          {frame > 0 && game.category === 'tragamonedas' && game.id !== 'club-frutal' && (
            <button className="portal-button portal-secondary" type="button" onClick={() => setClassic(!classic)}>
              {classic ? 'Gabinete arcade' : 'Gabinete clásico · Retener'}
            </button>
          )}
          {frame > 0 && <a className="portal-button portal-secondary" href={gameUrl} target="_blank" rel="noopener noreferrer">Abrir en otra pestaña <ArrowUpRight size={17} /></a>}
        </div>
      </div>
      {isError && (
        <p className="vlt-demo-status" role="alert">
          No se pudieron cargar los créditos demo. <button type="button" className="portal-text-link" onClick={() => mutate(frame > 0)}>Reintentar</button>
        </p>
      )}
      {frame === 0 && !isError && <p className="vlt-demo-status" role="status">Cargando créditos demo…</p>}
      {data && variables && <p className="vlt-demo-status" role="status">Saldo tras la recarga: {data.balance.toLocaleString('es-VE')} créditos ficticios.</p>}
      {frame > 0 && <iframe key={frame} title={`Juego demo de ${game.name}`} src={gameUrl} allowFullScreen />}
    </>
  );
}

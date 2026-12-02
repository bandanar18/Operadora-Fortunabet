import { lazy, Suspense, type ReactNode } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { Spinner } from './components/ui';
import { useAuth } from './lib/auth';
import { usePlatform } from './lib/queries';
import { AccountPage } from './pages/Account';
import { GameFaqPage } from './pages/GameFaq';
import { AdminLayout } from './pages/admin/AdminLayout';
import { AuditPage } from './pages/admin/Audit';
import { KycPage } from './pages/admin/Kyc';
import { PaymentsPage } from './pages/admin/Payments';
import { AgenciesPage } from './pages/admin/Agencies';
import { PlayersPage } from './pages/admin/Players';
import { RiskPage } from './pages/admin/Risk';
import { LoginPage, ReferralLanding, RegisterPage } from './pages/Auth';
import { ResultsPage } from './pages/Results';
import { RequestsPage } from './pages/admin/Requests';
import { ContactPage, FaqPage, SupportPage } from './portal/Assistance';
import { PortalLayout, ScrollToPage } from './portal/PortalLayout';
import { AboutPage, PortalHome, PortalNotFound, ProductPage, ProductsPage } from './portal/Products';
import { VltPlayPage } from './portal/VltGames';
import { VltGameDetailPage } from './portal/VltGameDetail';
import { Snowfall } from './portal/HolidayDecor';
import type { SessionUser } from './lib/api';

const PlayerLayout = lazy(() => import('./components/PlayerLayout').then(({ PlayerLayout }) => ({ default: PlayerLayout })));
const PlayPage = lazy(() => import('./pages/Play').then(({ PlayPage }) => ({ default: PlayPage })));
const SimulatorPage = lazy(() => import('./pages/Simulator').then(({ SimulatorPage }) => ({ default: SimulatorPage })));
const WalletPage = lazy(() => import('./pages/Wallet').then(({ WalletPage }) => ({ default: WalletPage })));
const TicketsPage = lazy(() => import('./pages/Tickets').then(({ TicketsPage }) => ({ default: TicketsPage })));
const FuturesPage = lazy(() => import('./pages/Futures').then(({ FuturesPage }) => ({ default: FuturesPage })));
const SportsPage = lazy(() => import('./pages/Sports').then(({ SportsPage }) => ({ default: SportsPage })));
const DrawsPage = lazy(() => import('./pages/admin/Draws').then(({ DrawsPage }) => ({ default: DrawsPage })));
const MarketPage = lazy(() => import('./pages/admin/Market').then(({ MarketPage }) => ({ default: MarketPage })));
const SettingsPage = lazy(() => import('./pages/admin/Settings').then(({ SettingsPage }) => ({ default: SettingsPage })));
const FuturesAdminPage = lazy(() => import('./pages/admin/Futures').then(({ FuturesAdminPage }) => ({ default: FuturesAdminPage })));
const SportsTradingPage = lazy(() => import('./pages/admin/Sports').then(({ SportsTradingPage }) => ({ default: SportsTradingPage })));
const DashboardPage = lazy(() => import('./pages/admin/Dashboard').then(({ DashboardPage }) => ({ default: DashboardPage })));
const DocumentationPage = lazy(() => import('./portal/Documentation').then(({ DocumentationPage }) => ({ default: DocumentationPage })));
const GameDocumentationPage = lazy(() => import('./portal/Documentation').then(({ GameDocumentationPage }) => ({ default: GameDocumentationPage })));

function Require({ kind, roles, children }: { kind: 'PLAYER' | 'STAFF'; roles?: SessionUser['role'][]; children: ReactNode }) {
  const { user, ready } = useAuth();
  const location = useLocation();
  if (!ready) return <Spinner />;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  if (user.kind !== kind) return <Navigate to={user.kind === 'STAFF' ? '/admin' : '/jugar'} replace />;
  if (roles && user.role !== 'ADMIN' && !roles.includes(user.role)) return <Navigate to="/admin" replace />;
  return <>{children}</>;
}

function ModuleRoute({ children, fallback, module }: { children: ReactNode; fallback: string; module: 'futuresEnabled' | 'sportsEnabled' }) {
  const platform = usePlatform();
  if (platform.isPending) return <Spinner />;
  return platform.data?.[module] ? children : <Navigate to={fallback} replace />;
}

export function App() {
  return (
    <Suspense fallback={<Spinner />}>
      <Snowfall />
      <ScrollToPage />
      <Routes>
        <Route element={<PortalLayout />}>
          <Route index element={<PortalHome />} />
          <Route path="productos" element={<ProductsPage />} />
          <Route path="productos/:slug" element={<ProductPage />} />
          <Route path="maquinitas/:gameId" element={<VltGameDetailPage />} />
          <Route path="maquinitas/:gameId/jugar" element={<VltPlayPage />} />
          <Route path="nosotros" element={<AboutPage />} />
          <Route path="faq" element={<FaqPage />} />
          <Route path="soporte" element={<SupportPage />} />
          <Route path="contacto" element={<ContactPage />} />
          <Route path="documentacion" element={<DocumentationPage />} />
          <Route path="*" element={<PortalNotFound />} />
        </Route>
        <Route path="r/:code" element={<ReferralLanding />} />
        <Route element={<PlayerLayout />}>
          <Route path="jugar" element={<PlayPage />} />
          <Route path="resultados" element={<ResultsPage />} />
          <Route path="futuros" element={<ModuleRoute module="futuresEnabled" fallback="/jugar"><FuturesPage /></ModuleRoute>} />
          <Route path="deportes" element={<ModuleRoute module="sportsEnabled" fallback="/jugar"><SportsPage /></ModuleRoute>} />
          <Route path="manuales-juegos" element={<GameDocumentationPage />} />
          <Route path="preguntas-frecuentes" element={<GameFaqPage />} />
          <Route path="login" element={<LoginPage />} />
          <Route path="registro" element={<RegisterPage />} />
          <Route path="tickets" element={<Require kind="PLAYER"><TicketsPage /></Require>} />
          <Route path="simulador" element={<Require kind="PLAYER"><SimulatorPage /></Require>} />
          <Route path="billetera" element={<Require kind="PLAYER"><WalletPage /></Require>} />
          <Route path="cuenta" element={<Require kind="PLAYER"><AccountPage /></Require>} />
        </Route>
        <Route path="admin" element={<Require kind="STAFF"><AdminLayout /></Require>}>
          <Route index element={<DashboardPage />} />
          <Route path="sorteos" element={<DrawsPage />} />
          <Route path="riesgo" element={<RiskPage />} />
          <Route path="mercado" element={<MarketPage />} />
          <Route path="configuracion" element={<SettingsPage />} />
          <Route path="futuros" element={<ModuleRoute module="futuresEnabled" fallback="/admin"><FuturesAdminPage /></ModuleRoute>} />
          <Route path="deportes" element={<Require kind="STAFF" roles={['SPORTS_TRADER', 'AUDITOR']}><ModuleRoute module="sportsEnabled" fallback="/admin"><SportsTradingPage /></ModuleRoute></Require>} />
          <Route path="solicitudes" element={<Require kind="STAFF" roles={['ADMIN']}><RequestsPage /></Require>} />
          <Route path="pagos" element={<PaymentsPage />} />
          <Route path="agencias" element={<AgenciesPage />} />
          <Route path="kyc" element={<KycPage />} />
          <Route path="jugadores" element={<PlayersPage />} />
          <Route path="auditoria" element={<AuditPage />} />
        </Route>
      </Routes>
    </Suspense>
  );
}

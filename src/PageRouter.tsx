import { lazy, Suspense } from 'react';
import LandingPage from './components/landing/LandingPage';

const Home = lazy(() => import('./App'));
const NotFoundPage = lazy(() => import('./components/not-found/NotFoundPage'));

export default function PageRouter() {
  const path = window.location.pathname;
  const landing = path === '/' || path === '/index.html';
  const home = path === '/home' || path === '/home/';
  if (landing) return <LandingPage />;
  return (
    <Suspense fallback={<main className="min-h-dvh bg-canvas" aria-label="Loading page" />}>
      {home ? <Home /> : <NotFoundPage />}
    </Suspense>
  );
}

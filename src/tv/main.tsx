import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { live } from '../live';
import { Tv } from './Tv';
import './tv.css';

/*
 * Noctorium on a television: the same connection and commands as the player page (live.ts), in screens made for a
 * remote. Shown by Noctorium's Samsung app from the hosted player, and by Noctorium TV OS from the Noctorium on it.
 */

// A TV has no second tab: a sign-in's page is shown as a code for the phone instead (Tv.tsx), and never opened here.
window.open = () => null;

live.start();

// The Samsung app, whose frame this is in, shows its own message until it hears that the page runs.
if (window.parent !== window) window.parent.postMessage({ noctorium: 'ready' }, '*');

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Tv />
  </StrictMode>,
);

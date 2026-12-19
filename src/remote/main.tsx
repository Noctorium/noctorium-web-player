import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { live } from '../live';
import { Remote } from './Remote';
import './remote.css';

/*
 * Noctorium Remote (Remote control v2): the player's controls in a window of their own, opened from Noctorium's
 * Settings › Remote control. The same connection as the player page (live.ts) to the same Noctorium on this
 * computer, so every button here is Noctorium's own command and every part is Noctorium's own state.
 */
live.start();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Remote />
  </StrictMode>,
);

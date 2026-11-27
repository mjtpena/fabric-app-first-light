/**
 * App configuration. No React imports here: tools/seed-fabric.mjs loads this file in Node to export seed rows.
 */
import type { Persona } from '@x10/shared/identity';
import type { AppConfig } from '@x10/shared/runtime';

import { defs, type Schema } from './model';
import { seed } from './seed';

export const personas: Persona[] = [
  { sub: 'demo-admin', name: 'Maren Solberg', email: 'maren@firstlight.example', isAdmin: true, role: 'Duty manager' },
  { sub: 'demo-coord', name: 'Callum Reid', email: 'callum@firstlight.example', isAdmin: false, role: 'Site coordinator' },
];

export const config: AppConfig<Schema> = {
  appId: 'first-light',
  title: 'First Light',
  tagline: 'Commute Window',
  accent: 'orange',
  logoPaths: [
    'M12 3a9 9 0 1 0 9 9',
    'M12 12L19 5',
    'M12 7v5l3 2',
    'M4 19h16',
  ],
  defs,
  personas,
  seed,
  nav: [
    { to: '/', label: 'Sundial', end: true },
    { to: '/gnomon', label: 'Gnomon' },
    { to: '/hour-book', label: 'Hour book' },
    { to: '/wayside', label: 'Wayside notes' },
    { to: '/notice-board', label: 'Notice board' },
    { to: '/about', label: 'About' },
  ],
};

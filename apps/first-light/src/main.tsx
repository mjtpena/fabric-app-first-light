import { BookOpen, Compass, Info, Megaphone, NotebookPen, Sun } from 'lucide-react';

import { mountApp } from '@x10/shared/runtime';

import { App } from './App';
import { config } from './app.config';
import './index.css';

const ICONS = [
  <Sun key="sun" className="size-4" />,
  <Compass key="gnomon" className="size-4" />,
  <BookOpen key="book" className="size-4" />,
  <NotebookPen key="wayside" className="size-4" />,
  <Megaphone key="notice" className="size-4" />,
  <Info key="about" className="size-4" />,
];
const nav = config.nav.map((item, i) => ({ ...item, icon: ICONS[i] }));

mountApp({ ...config, nav }, <App />);

import { Navigate, Route, Routes } from 'react-router-dom';

import { AppShell } from '@x10/shared/runtime';

import { AboutPage } from './pages/AboutPage';
import { GnomonPage } from './pages/GnomonPage';
import { HomePage } from './pages/HomePage';
import { HourBookPage } from './pages/HourBookPage';
import { NoticeBoardPage } from './pages/NoticeBoardPage';
import { WaysidePage } from './pages/WaysidePage';

export function App() {
  return (
    <Routes>
      <Route path="/" element={<AppShell immersive><HomePage /></AppShell>} />
      <Route path="/gnomon" element={<AppShell><GnomonPage /></AppShell>} />
      <Route path="/hour-book" element={<AppShell><HourBookPage /></AppShell>} />
      <Route path="/wayside" element={<AppShell><WaysidePage /></AppShell>} />
      <Route path="/notice-board" element={<AppShell><NoticeBoardPage /></AppShell>} />
      <Route path="/about" element={<AppShell><AboutPage /></AppShell>} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

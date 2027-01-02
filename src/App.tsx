/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { Sparkles } from 'lucide-react';
import { AppProvider, useApp } from './context/AppContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Navbar } from './components/Navbar';
import { Footer } from './components/Footer';
import { GlobalSearchModal } from './components/GlobalSearchModal';
import { AiAssistantDrawer } from './components/AiAssistantDrawer';
import { ToastContainer } from './components/ToastContainer';
import { DashboardPage } from './pages/DashboardPage';
import { MateriPage } from './pages/MateriPage';
import { KuisPage } from './pages/KuisPage';
import { AsesmenPage } from './pages/AsesmenPage';
import { NewsPage } from './pages/NewsPage';
import { EkskulPage } from './pages/EkskulPage';
import { SportSciencePage } from './pages/SportSciencePage';
import { AdminPage } from './pages/AdminPage';

function AppShell() {
  const { activeNav, openAiDrawer } = useApp();

  return (
    <div className="min-h-screen flex flex-col bg-[#F5F8FC] text-[#142B4A]">
      <Navbar />
      <main className="flex-1">
        {activeNav === 'dashboard' && <DashboardPage />}
        {activeNav === 'materi' && <MateriPage />}
        {activeNav === 'kuis' && <KuisPage />}
        {activeNav === 'asesmen' && <AsesmenPage />}
        {activeNav === 'news' && <NewsPage />}
        {activeNav === 'ekskul' && <EkskulPage />}
        {activeNav === 'science' && <SportSciencePage />}
        {activeNav === 'admin' && <AdminPage />}
      </main>
      <Footer />

      {/* Floating AI Assistant shortcut on desktop/tablet */}
      <button
        onClick={() => openAiDrawer({ mode: activeNav === 'science' ? 'science' : 'learning' })}
        className="hidden sm:inline-flex items-center gap-2 fixed bottom-6 left-6 z-30 px-4 py-3 rounded-2xl bg-[#142B4A] hover:bg-[#1769FF] text-white text-xs font-semibold shadow-lg transition-colors cursor-pointer no-print"
        aria-label="Buka Asisten AI PJOK"
      >
        <Sparkles className="w-4 h-4 text-[#FFC83D]" />
        Asisten AI
      </button>

      <GlobalSearchModal />
      <AiAssistantDrawer />
      <ToastContainer />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppProvider>
        <AppShell />
      </AppProvider>
    </ErrorBoundary>
  );
}

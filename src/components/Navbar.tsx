import React, { useEffect, useRef, useState } from 'react';
import {
  Bell,
  BookOpen,
  ClipboardCheck,
  Compass,
  FlaskConical,
  Home,
  LogIn,
  LogOut,
  Menu,
  Newspaper,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { NavSection } from '../types/pjok';

const NAV_ITEMS: Array<{ id: NavSection; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: 'dashboard', label: 'Dashboard', icon: Home },
  { id: 'materi', label: 'Materi', icon: BookOpen },
  { id: 'kuis', label: 'Kuis', icon: Trophy },
  { id: 'asesmen', label: 'Asesmen', icon: ClipboardCheck },
  { id: 'news', label: 'News', icon: Newspaper },
  { id: 'ekskul', label: 'Ekstrakurikuler', icon: Users },
  { id: 'science', label: 'Sport Science', icon: FlaskConical },
];

export function Navbar() {
  const {
    activeNav,
    setActiveNav,
    siteSettings,
    user,
    profile,
    isGuruOrAdmin,
    isCustomAdmin,
    adminUsername,
    loginWithGoogle,
    logout,
    logoutAdmin,
    setSearchOpen,
    openAiDrawer,
    notifications,
  } = useApp();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const notifRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) setNotifOpen(false);
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) setProfileOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const handleNav = (id: NavSection) => {
    setActiveNav(id);
    setMobileOpen(false);
  };

  return (
    <>
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-[#E2EAF5]">
        <div className="max-w-[1340px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4 lg:gap-8">
          {/* Zone 1: Brand wordmark (clean single-line) */}
          <button
            onClick={() => handleNav('dashboard')}
            className="flex items-center gap-2.5 shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1769FF] rounded-lg"
            aria-label="Kembali ke Dashboard"
          >
            <span
              className="w-8 h-8 rounded-xl flex items-center justify-center text-white shrink-0"
              style={{ backgroundColor: siteSettings.primaryColor || '#1769FF' }}
            >
              <Compass className="w-4.5 h-4.5" />
            </span>
            <span className="font-display font-extrabold text-[17px] tracking-tight text-[#142B4A] whitespace-nowrap">
              {siteSettings.logoText || 'PJOK DIGITAL'}
            </span>
          </button>

          {/* Zone 2: Primary horizontal navigation */}
          <nav className="hidden lg:flex items-center gap-6" aria-label="Navigasi utama">
            {NAV_ITEMS.map((item) => {
              const active = activeNav === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => handleNav(item.id)}
                  className={`relative py-1 text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    active ? 'text-[#1769FF] font-semibold' : 'text-[#4F6583] hover:text-[#142B4A]'
                  }`}
                >
                  {item.label}
                  {active && (
                    <span
                      className="absolute left-0 right-0 -bottom-[21px] h-[2.5px] rounded-full"
                      style={{ backgroundColor: siteSettings.primaryColor || '#1769FF' }}
                    />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Functional compact actions */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              onClick={() => setSearchOpen(true)}
              className="w-9 h-9 rounded-xl flex items-center justify-center text-[#4F6583] hover:text-[#142B4A] hover:bg-[#E9F4FF] transition-colors cursor-pointer"
              aria-label="Cari materi, kuis, atau berita"
              title="Pencarian"
            >
              <Search className="w-4.5 h-4.5" />
            </button>

            <div className="relative" ref={notifRef}>
              <button
                onClick={() => setNotifOpen((v) => !v)}
                className="relative w-9 h-9 rounded-xl flex items-center justify-center text-[#4F6583] hover:text-[#142B4A] hover:bg-[#E9F4FF] transition-colors cursor-pointer"
                aria-label="Notifikasi"
                title="Notifikasi"
              >
                <Bell className="w-4.5 h-4.5" />
                {notifications.length > 0 && (
                  <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[#FF8A26]" />
                )}
              </button>
              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 bg-white rounded-2xl border border-[#DCE6F4] shadow-xl p-4 z-50 animate-badge-pop">
                  <div className="flex items-center justify-between mb-3">
                    <h3 className="font-display font-bold text-sm text-[#142B4A]">Notifikasi</h3>
                    <button
                      onClick={() => setNotifOpen(false)}
                      className="text-xs text-[#647A96] hover:text-[#142B4A] cursor-pointer"
                    >
                      Tutup
                    </button>
                  </div>
                  <div className="space-y-2.5 max-h-72 overflow-y-auto">
                    {notifications.slice(0, 6).map((n) => (
                      <button
                        key={n.id}
                        onClick={() => {
                          if (n.linkView) handleNav(n.linkView);
                          setNotifOpen(false);
                        }}
                        className="w-full text-left p-2.5 rounded-xl hover:bg-[#F5F8FC] transition-colors cursor-pointer block"
                      >
                        <div className="text-xs text-[#647A96] mb-0.5">{n.category || 'Info'}</div>
                        <div className="text-sm font-semibold text-[#142B4A] leading-snug">{n.title}</div>
                        <p className="text-xs text-[#4F6583] mt-0.5 line-clamp-2">{n.message}</p>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <button
              onClick={() => openAiDrawer({ mode: activeNav === 'science' ? 'science' : 'learning' })}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold text-[#1769FF] bg-[#E9F4FF] hover:bg-[#D6EBFF] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Asisten AI
            </button>

            {isCustomAdmin ? (
              <div className="relative" ref={profileRef}>
                <button
                  onClick={() => setProfileOpen((v) => !v)}
                  className="flex items-center gap-2 pl-1 pr-2.5 py-1 rounded-xl border border-[#1769FF]/30 hover:border-[#1769FF] bg-[#E9F4FF]/70 transition-colors cursor-pointer"
                  aria-label="Menu admin"
                >
                  <span className="w-7 h-7 rounded-lg bg-[#142B4A] text-white text-xs font-bold flex items-center justify-center">
                    {(adminUsername || 'A').charAt(0).toUpperCase()}
                  </span>
                  <span className="hidden md:inline text-xs font-semibold text-[#142B4A] max-w-[96px] truncate">
                    Admin
                  </span>
                </button>
                {profileOpen && (
                  <div className="absolute right-0 mt-2 w-60 bg-white rounded-2xl border border-[#DCE6F4] shadow-xl p-2 z-50 animate-badge-pop">
                    <div className="px-3 py-2.5 border-b border-[#EDF2F8] mb-1">
                      <div className="font-display font-bold text-sm text-[#142B4A] truncate">
                        {adminUsername || 'admin'}
                      </div>
                      <div className="text-xs text-[#647A96] mt-0.5">
                        Akun Admin Mandiri
                      </div>
                    </div>
                    <button
                      onClick={() => {
                        handleNav('admin');
                        setProfileOpen(false);
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 text-sm font-medium text-[#142B4A] hover:bg-[#E9F4FF] rounded-xl transition-colors cursor-pointer"
                    >
                      <Settings className="w-4 h-4 text-[#1769FF]" />
                      Admin CMS
                    </button>
                    <button
                      onClick={() => {
                        openAiDrawer({ mode: 'learning' });
                        setProfileOpen(false);
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 text-sm font-medium text-[#142B4A] hover:bg-[#F5F8FC] rounded-xl transition-colors cursor-pointer"
                    >
                      <Sparkles className="w-4 h-4 text-[#FF8A26]" />
                      Tanya Asisten AI
                    </button>
                    <button
                      onClick={() => {
                        logoutAdmin();
                        setProfileOpen(false);
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 text-sm font-medium text-[#D93850] hover:bg-[#FF647C]/10 rounded-xl transition-colors cursor-pointer"
                    >
                      <LogOut className="w-4 h-4" />
                      Keluar Admin
                    </button>
                  </div>
                )}
              </div>
            ) : user ? (
              <div className="relative" ref={profileRef}>
                <button
                  onClick={() => setProfileOpen((v) => !v)}
                  className="flex items-center gap-2 pl-1 pr-2.5 py-1 rounded-xl border border-[#DCE6F4] hover:border-[#1769FF]/40 bg-white transition-colors cursor-pointer"
                  aria-label="Menu profil"
                >
                  {user.photoURL ? (
                    <img
                      src={user.photoURL}
                      alt={profile?.displayName || 'Profil'}
                      referrerPolicy="no-referrer"
                      className="w-7 h-7 rounded-lg object-cover"
                    />
                  ) : (
                    <span className="w-7 h-7 rounded-lg bg-[#142B4A] text-white text-xs font-bold flex items-center justify-center">
                      {(profile?.displayName || 'P').charAt(0).toUpperCase()}
                    </span>
                  )}
                  <span className="hidden md:inline text-xs font-semibold text-[#142B4A] max-w-[96px] truncate">
                    {profile?.displayName?.split(' ')[0] || 'Akun'}
                  </span>
                </button>
                {profileOpen && (
                  <div className="absolute right-0 mt-2 w-60 bg-white rounded-2xl border border-[#DCE6F4] shadow-xl p-2 z-50 animate-badge-pop">
                    <div className="px-3 py-2.5 border-b border-[#EDF2F8] mb-1">
                      <div className="font-display font-bold text-sm text-[#142B4A] truncate">
                        {profile?.displayName}
                      </div>
                      <div className="text-xs text-[#647A96] mt-0.5 tabular-nums">
                        {profile?.role === 'super_admin'
                          ? 'Super Admin'
                          : profile?.role === 'guru'
                            ? 'Guru PJOK'
                            : 'Peserta Didik'}{' '}
                        · {profile?.points || 0} poin
                      </div>
                    </div>
                    <button
                      onClick={() => {
                        handleNav('admin');
                        setProfileOpen(false);
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 text-sm font-medium text-[#142B4A] hover:bg-[#E9F4FF] rounded-xl transition-colors cursor-pointer"
                    >
                      <Settings className="w-4 h-4 text-[#1769FF]" />
                      {isGuruOrAdmin ? 'Admin CMS' : 'Login Admin CMS'}
                    </button>
                    <button
                      onClick={() => {
                        openAiDrawer({ mode: 'learning' });
                        setProfileOpen(false);
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 text-sm font-medium text-[#142B4A] hover:bg-[#F5F8FC] rounded-xl transition-colors cursor-pointer"
                    >
                      <Sparkles className="w-4 h-4 text-[#FF8A26]" />
                      Tanya Asisten AI
                    </button>
                    <button
                      onClick={() => {
                        logout();
                        setProfileOpen(false);
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 text-sm font-medium text-[#D93850] hover:bg-[#FF647C]/10 rounded-xl transition-colors cursor-pointer"
                    >
                      <LogOut className="w-4 h-4" />
                      Keluar
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <>
                <button
                  onClick={() => handleNav('admin')}
                  className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold text-[#142B4A] border border-[#DCE6F4] hover:border-[#1769FF]/50 hover:bg-[#F5F8FC] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  title="Masuk ke Admin CMS"
                >
                  <ShieldCheck className="w-3.5 h-3.5 text-[#1769FF]" />
                  Admin
                </button>
                <button
                  onClick={loginWithGoogle}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold text-white bg-[#1769FF] hover:bg-[#0E50CC] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  Masuk
                </button>
              </>
            )}

            <button
              onClick={() => setMobileOpen((v) => !v)}
              className="lg:hidden w-9 h-9 rounded-xl flex items-center justify-center text-[#142B4A] hover:bg-[#E9F4FF] transition-colors cursor-pointer"
              aria-label="Menu navigasi"
            >
              {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileOpen && (
          <div className="lg:hidden border-t border-[#E2EAF5] bg-white px-4 py-3 space-y-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeNav === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => handleNav(item.id)}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium cursor-pointer ${
                    active ? 'bg-[#E9F4FF] text-[#1769FF] font-semibold' : 'text-[#4F6583] hover:bg-[#F5F8FC]'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  {item.label}
                </button>
              );
            })}
            <button
              onClick={() => handleNav('admin')}
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium cursor-pointer ${
                activeNav === 'admin'
                  ? 'bg-[#E9F4FF] text-[#1769FF] font-semibold'
                  : 'text-[#142B4A] hover:bg-[#F5F8FC]'
              }`}
            >
              <Settings className="w-4 h-4" />
              {isGuruOrAdmin ? 'Admin CMS' : 'Login Admin CMS'}
            </button>
            <button
              onClick={() => {
                setMobileOpen(false);
                openAiDrawer({ mode: 'learning' });
              }}
              className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold text-[#1769FF] bg-[#E9F4FF]/60 cursor-pointer"
            >
              <Sparkles className="w-4 h-4" />
              Asisten AI PJOK
            </button>
          </div>
        )}
      </header>

      {/* Mobile Bottom Navigation Bar (compact height <= 56px, total sticky < 15% viewport) */}
      <nav
        aria-label="Navigasi bawah mobile"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-30 bg-white/95 backdrop-blur-md border-t border-[#E2EAF5] h-14 px-1 flex items-center justify-around no-print"
      >
        {[
          { id: 'dashboard' as NavSection, label: 'Home', icon: Home },
          { id: 'materi' as NavSection, label: 'Materi', icon: BookOpen },
          { id: 'kuis' as NavSection, label: 'Kuis', icon: Trophy },
          { id: 'asesmen' as NavSection, label: 'Asesmen', icon: ClipboardCheck },
          { id: 'science' as NavSection, label: 'Lab', icon: FlaskConical },
        ].map((item) => {
          const Icon = item.icon;
          const active = activeNav === item.id;
          return (
            <button
              key={item.id}
              onClick={() => handleNav(item.id)}
              className={`flex flex-col items-center justify-center gap-0.5 px-2.5 py-1 rounded-lg min-w-[54px] cursor-pointer ${
                active ? 'text-[#1769FF]' : 'text-[#647A96]'
              }`}
            >
              <Icon className="w-4.5 h-4.5" />
              <span className="text-[10.5px] font-medium whitespace-nowrap">{item.label}</span>
            </button>
          );
        })}
      </nav>
    </>
  );
}

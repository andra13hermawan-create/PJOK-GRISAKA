import { Compass, Instagram, Mail, MapPin, Phone, Youtube } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { safeUrl } from '../lib/firebase';

export function Footer() {
  const { siteSettings, setActiveNav, openAiDrawer } = useApp();

  const ig = safeUrl(siteSettings.socialInstagram);
  const yt = safeUrl(siteSettings.socialYoutube);
  const tt = safeUrl(siteSettings.socialTiktok);

  return (
    <footer className="bg-[#142B4A] text-white mt-16 pb-16 lg:pb-0">
      <div className="max-w-[1340px] mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-10">
          {/* Brand */}
          <div className="lg:col-span-4 space-y-4">
            <div className="flex items-center gap-2.5">
              <span
                className="w-9 h-9 rounded-xl flex items-center justify-center text-white"
                style={{ backgroundColor: siteSettings.primaryColor || '#1769FF' }}
              >
                <Compass className="w-5 h-5" />
              </span>
              <span className="font-display font-extrabold text-xl tracking-tight">
                {siteSettings.siteName || 'PJOK DIGITAL'}
              </span>
            </div>
            <p className="text-sm text-[#B8CBE4] leading-relaxed max-w-sm">
              {siteSettings.footerDescription}
            </p>
            <p className="text-xs font-medium text-[#FFC83D] tracking-wide">
              Move More. Learn Better. Live Healthier.
            </p>
          </div>

          {/* Quick Links */}
          <div className="lg:col-span-2">
            <h4 className="font-display font-semibold text-sm text-white mb-4">Quick Links</h4>
            <ul className="space-y-2.5 text-sm text-[#B8CBE4]">
              <li>
                <button onClick={() => setActiveNav('dashboard')} className="hover:text-white transition-colors cursor-pointer">
                  Dashboard
                </button>
              </li>
              <li>
                <button onClick={() => setActiveNav('materi')} className="hover:text-white transition-colors cursor-pointer">
                  Materi PJOK
                </button>
              </li>
              <li>
                <button onClick={() => setActiveNav('kuis')} className="hover:text-white transition-colors cursor-pointer">
                  Kuis Interaktif
                </button>
              </li>
              <li>
                <button onClick={() => setActiveNav('asesmen')} className="hover:text-white transition-colors cursor-pointer">
                  Asesmen Digital
                </button>
              </li>
              <li>
                <button onClick={() => setActiveNav('news')} className="hover:text-white transition-colors cursor-pointer">
                  Berita Olahraga
                </button>
              </li>
            </ul>
          </div>

          {/* Learning & Sport Science */}
          <div className="lg:col-span-3">
            <h4 className="font-display font-semibold text-sm text-white mb-4">Learning & Lab</h4>
            <ul className="space-y-2.5 text-sm text-[#B8CBE4]">
              <li>
                <button onClick={() => setActiveNav('ekskul')} className="hover:text-white transition-colors cursor-pointer">
                  Ekstrakurikuler Olahraga
                </button>
              </li>
              <li>
                <button onClick={() => setActiveNav('science')} className="hover:text-white transition-colors cursor-pointer">
                  Sport Science Lab
                </button>
              </li>
              <li>
                <button
                  onClick={() => openAiDrawer({ mode: 'learning' })}
                  className="hover:text-white transition-colors cursor-pointer"
                >
                  Asisten AI Pembelajaran
                </button>
              </li>
              <li>
                <button onClick={() => setActiveNav('admin')} className="hover:text-[#FFC83D] transition-colors cursor-pointer">
                  Admin CMS
                </button>
              </li>
            </ul>
          </div>

          {/* Contact */}
          <div className="lg:col-span-3">
            <h4 className="font-display font-semibold text-sm text-white mb-4">Kontak & Sekolah</h4>
            <ul className="space-y-3 text-sm text-[#B8CBE4]">
              <li className="font-medium text-white">{siteSettings.schoolName}</li>
              <li className="flex items-start gap-2.5">
                <MapPin className="w-4 h-4 text-[#FF8A26] shrink-0 mt-0.5" />
                <span>{siteSettings.contactAddress}</span>
              </li>
              <li className="flex items-center gap-2.5">
                <Mail className="w-4 h-4 text-[#32C7C5] shrink-0" />
                <span>{siteSettings.contactEmail}</span>
              </li>
              <li className="flex items-center gap-2.5">
                <Phone className="w-4 h-4 text-[#38B66B] shrink-0" />
                <span className="tabular-nums">{siteSettings.contactPhone}</span>
              </li>
            </ul>
            <div className="flex items-center gap-3 mt-5">
              {ig && (
                <a
                  href={ig}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="Instagram"
                  className="w-9 h-9 rounded-xl bg-white/10 hover:bg-[#1769FF] flex items-center justify-center transition-colors"
                >
                  <Instagram className="w-4 h-4" />
                </a>
              )}
              {yt && (
                <a
                  href={yt}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="YouTube"
                  className="w-9 h-9 rounded-xl bg-white/10 hover:bg-[#FF647C] flex items-center justify-center transition-colors"
                >
                  <Youtube className="w-4 h-4" />
                </a>
              )}
              {tt && (
                <a
                  href={tt}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label="TikTok"
                  className="px-3 h-9 rounded-xl bg-white/10 hover:bg-[#FF8A26] flex items-center justify-center text-xs font-semibold transition-colors"
                >
                  TikTok
                </a>
              )}
            </div>
          </div>
        </div>

        <div className="mt-12 pt-6 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#9BB2D0]">
          <span>
            © {new Date().getFullYear()} {siteSettings.siteName} · {siteSettings.schoolName}
          </span>
          <span>{siteSettings.tagline}</span>
        </div>
      </div>
    </footer>
  );
}

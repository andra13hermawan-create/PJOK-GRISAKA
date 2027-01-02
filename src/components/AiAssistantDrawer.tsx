import { useEffect, useRef, useState } from 'react';
import { Bot, Check, Copy, Loader2, RefreshCw, Send, Sparkles, Trash2, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { buildSimulatedReply, checkAiHealth, sendAiChat } from '../lib/aiClient';
import { SafeRichText } from '../lib/safeContent';
import type { ChatMessage } from '../types/pjok';

const SUGGESTED_PROMPTS = {
  learning: [
    'Jelaskan teknik passing sepak bola dengan bahasa sederhana.',
    'Apa perbedaan kekuatan dan daya tahan otot?',
    'Buat rangkuman singkat teknik passing bawah bola voli.',
    'Apa manfaat pemanasan sebelum olahraga?',
  ],
  science: [
    'Jelaskan prinsip FITT dengan contoh latihan siswa SMP.',
    'Mengapa jantung berdetak lebih cepat saat berlari?',
    'Bagaimana cara menjaga keseimbangan tubuh secara biomekanika?',
    'Mengapa tidur 8–10 jam penting untuk pemulihan?',
  ],
  material: [
    'Jelaskan bagian tersulit materi ini dengan contoh mudah.',
    'Sebutkan 3 kesalahan umum yang harus dihindari saat praktik.',
    'Buatkan 2 latihan mandiri yang aman dilakukan di rumah.',
  ],
};

export function AiAssistantDrawer() {
  const { aiDrawer, closeAiDrawer, pushToast } = useApp();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [aiConfigured, setAiConfigured] = useState<boolean | null>(null);
  const [useSimulation, setUseSimulation] = useState(false);
  const [lastError, setLastError] = useState<string | null>(null);
  const [lastPrompt, setLastPrompt] = useState<string | null>(null);
  const [activeMode, setActiveMode] = useState<'learning' | 'science' | 'material'>('learning');
  const endRef = useRef<HTMLDivElement>(null);

  const verifyHealth = () => {
    checkAiHealth().then((ok) => {
      setAiConfigured(ok);
      if (ok) {
        setUseSimulation(false);
        setLastError(null);
      }
    });
  };

  useEffect(() => {
    if (aiDrawer.open) {
      setActiveMode(aiDrawer.mode);
      verifyHealth();
      if (aiDrawer.prefill) {
        setInput(aiDrawer.prefill);
      }
    }
  }, [aiDrawer.open, aiDrawer.mode, aiDrawer.prefill]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  if (!aiDrawer.open) return null;

  const handleSend = async (customText?: string, forceLive = false) => {
    const text = (customText ?? input).trim();
    if (!text || loading) return;
    setLastError(null);
    setLastPrompt(text);

    if (!customText) {
      const userMsg: ChatMessage = {
        id: `u-${Date.now()}`,
        role: 'user',
        text,
        timestamp: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
      };
      setMessages((prev) => [...prev, userMsg]);
      setInput('');
    } else if (!forceLive) {
      const userMsg: ChatMessage = {
        id: `u-${Date.now()}`,
        role: 'user',
        text,
        timestamp: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
      };
      setMessages((prev) => [...prev, userMsg]);
      setInput('');
    }

    setLoading(true);

    try {
      if (useSimulation && !forceLive) {
        await new Promise((r) => setTimeout(r, 350));
        const reply = buildSimulatedReply(text, activeMode);
        setMessages((prev) => [
          ...prev,
          {
            id: `a-${Date.now()}`,
            role: 'assistant',
            text: reply,
            source: 'simulation',
            timestamp: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
          },
        ]);
      } else {
        const res = await sendAiChat({
          message: text,
          mode: activeMode,
          context: aiDrawer.context,
          history: messages,
        });
        setAiConfigured(true);
        setUseSimulation(false);
        setMessages((prev) => [
          ...prev,
          {
            id: `a-${Date.now()}`,
            role: 'assistant',
            text: res.reply,
            source: 'gemini',
            timestamp: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
          },
        ]);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Koneksi AI sedang bermasalah.';
      setLastError(msg);
      pushToast('error', msg);
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1500);
    } catch {
      pushToast('info', 'Tidak dapat menyalin teks otomatis.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-[#142B4A]/35 backdrop-blur-xs" onClick={closeAiDrawer}>
      <div
        className="w-full max-w-md bg-white h-full flex flex-col shadow-2xl border-l border-[#DCE6F4] animate-fade-up"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 bg-[#142B4A] text-white flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-10 h-10 rounded-2xl bg-[#1769FF] flex items-center justify-center shrink-0">
              <Bot className="w-5 h-5" />
            </span>
            <div className="min-w-0">
              <div className="font-display font-bold text-base truncate">
                {activeMode === 'science' ? 'AI Sport Science' : 'AI Learning Assistant'}
              </div>
              <div className="text-xs text-[#B8CBE4] truncate">
                {aiDrawer.contextTitle
                  ? `Konteks: ${aiDrawer.contextTitle}`
                  : useSimulation
                    ? 'Mode Simulasi Edukatif'
                    : aiConfigured === false
                      ? 'Menunggu koneksi Gemini AI'
                      : 'Terhubung ke Gemini AI'}
              </div>
            </div>
          </div>
          <button
            onClick={closeAiDrawer}
            className="w-8 h-8 rounded-lg hover:bg-white/10 flex items-center justify-center cursor-pointer"
            aria-label="Tutup asisten AI"
          >
            <X className="w-4.5 h-4.5" />
          </button>
        </div>

        {/* Mode Switcher */}
        <div className="px-5 py-2.5 bg-[#F5F8FC] border-b border-[#E2EAF5] flex items-center justify-between gap-2">
          <div className="flex items-center gap-1 p-0.5 bg-[#E9F4FF] rounded-lg">
            {(
              [
                ['learning', 'Belajar'],
                ['science', 'Sport Science'],
                ...(aiDrawer.context ? [['material', 'Materi Ini'] as const] : []),
              ] as Array<['learning' | 'science' | 'material', string]>
            ).map(([m, label]) => (
              <button
                key={m}
                onClick={() => setActiveMode(m)}
                className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  activeMode === m ? 'bg-white text-[#1769FF] shadow-sm' : 'text-[#4F6583] hover:text-[#142B4A]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          {messages.length > 0 && (
            <button
              onClick={() => {
                setMessages([]);
                setLastError(null);
              }}
              className="inline-flex items-center gap-1 text-xs text-[#647A96] hover:text-[#D93850] cursor-pointer"
              title="Bersihkan percakapan"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Hapus
            </button>
          )}
        </div>

        {/* Info banner only when genuinely offline/unconfigured */}
        {aiConfigured === false && !useSimulation && (
          <div className="px-5 py-2.5 bg-[#FFC83D]/15 border-b border-[#FFC83D]/30 text-xs text-[#142B4A] flex items-center justify-between gap-2">
            <span>
              Koneksi server AI sedang dicek. Pastikan server aktif dan kunci tersedia di{' '}
              <strong>Settings &gt; Secrets</strong>.
            </span>
            <button
              type="button"
              onClick={verifyHealth}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-[#DCE6F4] text-[11px] font-semibold text-[#1769FF] shrink-0 cursor-pointer"
            >
              <RefreshCw className="w-3 h-3" />
              Cek
            </button>
          </div>
        )}

        {useSimulation && (
          <div className="px-5 py-2 bg-[#E9F4FF] border-b border-[#DCE6F4] text-xs text-[#142B4A] flex items-center justify-between gap-2">
            <span>Mode Simulasi Edukatif aktif sementara.</span>
            <button
              type="button"
              onClick={() => {
                setUseSimulation(false);
                verifyHealth();
              }}
              className="text-[11px] font-bold text-[#1769FF] hover:underline shrink-0 cursor-pointer"
            >
              Kembali ke Gemini AI
            </button>
          </div>
        )}

        {/* Messages */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          {messages.length === 0 && (
            <div className="space-y-4">
              <div className="bg-[#E9F4FF]/70 rounded-2xl p-4 text-sm text-[#142B4A] leading-relaxed">
                <div className="flex items-center gap-2 font-display font-bold mb-1">
                  <Sparkles className="w-4 h-4 text-[#1769FF]" />
                  Halo! Siap belajar PJOK hari ini?
                </div>
                <p className="text-xs text-[#4F6583]">
                  Tanyakan teknik dasar olahraga, peraturan permainan, rangkuman materi, atau konsep Sport Science.
                  Untuk keluhan medis atau cedera serius, selalu konsultasikan dengan guru PJOK, UKS, atau tenaga kesehatan.
                </p>
              </div>
              <div>
                <div className="text-xs font-semibold text-[#647A96] mb-2">Contoh pertanyaan cepat</div>
                <div className="space-y-2">
                  {SUGGESTED_PROMPTS[activeMode].map((prompt) => (
                    <button
                      key={prompt}
                      onClick={() => handleSend(prompt)}
                      className="w-full text-left px-3.5 py-2.5 rounded-xl border border-[#DCE6F4] hover:border-[#1769FF] hover:bg-[#E9F4FF]/40 text-xs text-[#142B4A] font-medium transition-colors cursor-pointer"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {messages.map((m) => (
            <div
              key={m.id}
              className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}
            >
              <div
                className={`max-w-[90%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                  m.role === 'user'
                    ? 'bg-[#1769FF] text-white rounded-br-md'
                    : 'bg-[#F5F8FC] text-[#142B4A] border border-[#E2EAF5] rounded-bl-md'
                }`}
              >
                {m.role === 'user' ? (
                  <p className="whitespace-pre-wrap">{m.text}</p>
                ) : (
                  <SafeRichText content={m.text} className="text-sm [&_p]:text-sm [&_p]:mb-2" />
                )}
              </div>
              <div className="flex items-center gap-2 mt-1 px-1 text-[11px] text-[#647A96]">
                <span className="tabular-nums">{m.timestamp}</span>
                {m.role === 'assistant' && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{m.source === 'simulation' ? 'Simulasi' : 'Gemini AI'}</span>
                    <button
                      onClick={() => handleCopy(m.id, m.text)}
                      className="inline-flex items-center gap-1 hover:text-[#1769FF] cursor-pointer"
                    >
                      {copiedId === m.id ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                      {copiedId === m.id ? 'Disalin' : 'Salin'}
                    </button>
                  </>
                )}
              </div>
            </div>
          ))}

          {loading && (
            <div className="flex items-center gap-2 text-xs text-[#647A96] bg-[#F5F8FC] px-4 py-3 rounded-2xl w-fit border border-[#E2EAF5]">
              <Loader2 className="w-4 h-4 animate-spin text-[#1769FF]" />
              Menyusun jawaban dari Gemini AI…
            </div>
          )}

          {lastError && (
            <div className="bg-[#FF647C]/10 border border-[#FF647C]/25 rounded-2xl p-3.5 text-xs text-[#142B4A] space-y-2">
              <p>{lastError}</p>
              <div className="flex flex-wrap items-center gap-3">
                {lastPrompt && (
                  <button
                    type="button"
                    onClick={() => handleSend(lastPrompt, true)}
                    className="font-semibold text-[#1769FF] hover:underline cursor-pointer"
                  >
                    Coba Lagi
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setUseSimulation(true);
                    setLastError(null);
                  }}
                  className="font-semibold text-[#4F6583] hover:text-[#142B4A] underline underline-offset-2 cursor-pointer"
                >
                  Pakai Mode Simulasi Sementara
                </button>
              </div>
            </div>
          )}
          <div ref={endRef} />
        </div>

        {/* Input */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSend();
          }}
          className="p-4 border-t border-[#E2EAF5] bg-white flex items-end gap-2"
        >
          <textarea
            rows={1}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleSend();
              }
            }}
            placeholder="Tulis pertanyaan PJOK kamu…"
            className="flex-1 resize-none rounded-xl border border-[#DCE6F4] px-3.5 py-2.5 text-sm text-[#142B4A] placeholder:text-[#8499B5] focus:outline-none focus:border-[#1769FF]"
          />
          <button
            type="submit"
            disabled={!input.trim() || loading}
            className="w-10 h-10 rounded-xl bg-[#FF8A26] hover:bg-[#E87615] disabled:opacity-45 text-white flex items-center justify-center shrink-0 transition-colors cursor-pointer"
            aria-label="Kirim pertanyaan"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
}

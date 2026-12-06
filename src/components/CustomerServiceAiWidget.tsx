'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useShop } from '@/context/ShopContext';
import { formatIDR, Product } from '@/data/products';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
}

interface QuotaState {
  limit: number;
  used: number;
  remaining: number;
  resetAt: number | null;
  unlimited?: boolean;
}

const INITIAL_GREETING: ChatMessage = {
  id: 'welcome-msg',
  role: 'assistant',
  text: 'Halo! Saya CS & Stylist MayurienShop.\nAda yang bisa saya bantu seputar rekomendasi produk stationery, cek stok, varian, atau promo aktif?',
};

const QUICK_PROMPTS = [
  'Rekomendasi produk best seller',
  'Rekomendasi kado stationery di bawah Rp 50.000',
  'Info voucher & promo aktif',
];

function getAuthHeaders(): Record<string, string> {
  try {
    const token = localStorage.getItem('mayurien_token');
    return token ? { Authorization: `Bearer ${token}` } : {};
  } catch {
    return {};
  }
}

export const CustomerServiceAiWidget: React.FC = () => {
  const pathname = usePathname();
  const { currentUser, products } = useShop();

  const [isOpen, setIsOpen] = useState(false);
  const [isConfirmClearOpen, setIsConfirmClearOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([INITIAL_GREETING]);
  const [input, setInput] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [quota, setQuota] = useState<QuotaState>({
    limit: 5,
    used: 0,
    remaining: 5,
    resetAt: null,
  });

  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const [hasLoadedHistory, setHasLoadedHistory] = useState(false);

  const isAdminRoute = pathname?.startsWith('/admin');
  const storageKey = `mayurien_cs_chat_history_${currentUser?.id || 'guest'}`;

  // Load saved chat history on mount / user change
  useEffect(() => {
    try {
      const saved = localStorage.getItem(storageKey);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          setMessages(parsed);
        } else {
          setMessages([INITIAL_GREETING]);
        }
      } else {
        setMessages([INITIAL_GREETING]);
      }
    } catch {
      setMessages([INITIAL_GREETING]);
    } finally {
      setHasLoadedHistory(true);
    }
  }, [storageKey]);

  // Persist chat history whenever messages change
  useEffect(() => {
    if (!hasLoadedHistory) return;
    try {
      localStorage.setItem(storageKey, JSON.stringify(messages));
    } catch {
      // ignore storage quota errors
    }
  }, [messages, storageKey, hasLoadedHistory]);

  const handleClearChat = () => {
    setMessages([INITIAL_GREETING]);
    setErrorMsg(null);
    setIsConfirmClearOpen(false);
    try {
      localStorage.removeItem(storageKey);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    if (isAdminRoute) return;
    fetch('/api/ai/chat', {
      method: 'GET',
      headers: { ...getAuthHeaders() },
      credentials: 'same-origin',
    })
      .then((r) => r.json())
      .then((res) => {
        if (res?.success && res?.quota) {
          setQuota(res.quota);
        }
      })
      .catch(() => {});
  }, [isAdminRoute, currentUser?.id]);

  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isOpen, isSending]);

  if (isAdminRoute) return null;

  const isSuperAdmin = Boolean(
    currentUser &&
      (currentUser.role === 'super_admin' ||
        (currentUser.role === 'admin' &&
          currentUser.tier?.toLowerCase() === 'super admin'))
  );
  const isUnlimited = Boolean(quota.unlimited || isSuperAdmin);
  const isLimitReached = !isUnlimited && quota.remaining <= 0;

  const formatResetTime = (resetAt: number | null): string => {
    if (!resetAt) return '';
    return new Date(resetAt).toLocaleTimeString('id-ID', {
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const sendMessage = async (textToSend?: string) => {
    const cleanText = (textToSend ?? input).trim();
    if (!cleanText || isSending || isLimitReached) return;

    setErrorMsg(null);
    if (!textToSend) setInput('');

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: cleanText,
    };

    const nextMessages = [...messages, userMsg];
    setMessages(nextMessages);
    setIsSending(true);

    try {
      const historyPayload = nextMessages
        .filter((m) => m.id !== 'welcome-msg')
        .slice(-8, -1)
        .map((m) => ({ role: m.role, text: m.text }));

      const res = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...getAuthHeaders(),
        },
        credentials: 'same-origin',
        body: JSON.stringify({
          message: cleanText,
          history: historyPayload,
        }),
      });

      const data = await res.json().catch(() => null);

      if (data?.quota) {
        setQuota(data.quota);
      }

      if (!res.ok || !data?.success) {
        const msg =
          data?.message || 'Maaf, terjadi kendala saat menghubungi CS AI.';
        setErrorMsg(msg);
        setMessages((prev) => [
          ...prev,
          {
            id: `err-${Date.now()}`,
            role: 'assistant',
            text: msg,
          },
        ]);
        return;
      }

      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          text: data.reply,
        },
      ]);
    } catch {
      const fallback = 'Koneksi terputus. Silakan periksa internet Anda dan coba lagi.';
      setErrorMsg(fallback);
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'assistant',
          text: fallback,
        },
      ]);
    } finally {
      setIsSending(false);
    }
  };

  const productLinkMatchers = useMemo(() => {
    const entries: { name: string; slug: string }[] = [];
    for (const p of products) {
      if (p.title) entries.push({ name: p.title, slug: p.slug });
      if (p.shortTitle && p.shortTitle !== p.title) {
        entries.push({ name: p.shortTitle, slug: p.slug });
      }
    }
    return entries.sort((a, b) => b.name.length - a.name.length);
  }, [products]);

  const renderTextWithProductNames = (
    segment: string,
    keyPrefix: string
  ): React.ReactNode => {
    if (!segment || productLinkMatchers.length === 0) return segment;

    const escaped = productLinkMatchers.map((m) =>
      m.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    );
    const nameRegex = new RegExp(`(${escaped.join('|')})`, 'gi');
    const parts = segment.split(nameRegex);

    return parts.map((part, idx) => {
      const matched = productLinkMatchers.find(
        (m) => m.name.toLowerCase() === part.toLowerCase()
      );
      if (!matched) {
        return <React.Fragment key={`${keyPrefix}-t-${idx}`}>{part}</React.Fragment>;
      }
      return (
        <Link
          key={`${keyPrefix}-n-${idx}`}
          href={`/product/${matched.slug}`}
          className="font-bold text-[#674ba7] dark:text-[#d0bcff] underline decoration-2 underline-offset-2 hover:opacity-80"
        >
          {part}
        </Link>
      );
    });
  };

  const extractRecommendedProducts = (text: string): Product[] => {
    const found: Product[] = [];
    const seenIds = new Set<string>();

    const addIfMatch = (prod?: Product) => {
      if (prod && !seenIds.has(prod.id)) {
        seenIds.add(prod.id);
        found.push(prod);
      }
    };

    // 1. Match explicit /product/<slug> paths in order
    const slugMatches = text.matchAll(/\/product\/([a-zA-Z0-9_-]+)/g);
    for (const m of slugMatches) {
      const slug = m[1];
      addIfMatch(products.find((p) => p.slug === slug));
    }

    // 2. Match exact product titles / shortTitles mentioned in text
    const lowerText = text.toLowerCase();
    for (const matcher of productLinkMatchers) {
      if (lowerText.includes(matcher.name.toLowerCase())) {
        addIfMatch(products.find((p) => p.slug === matcher.slug));
      }
    }

    return found;
  };

  const cleanBubbleText = (text: string): string => {
    return text
      .replace(/\s*\(\/product\/[a-zA-Z0-9_-]+\)/g, '')
      .replace(/\s*(?:->|→|:)?\s*\/product\/[a-zA-Z0-9_-]+/g, '')
      .replace(/[ \t]+\n/g, '\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
  };

  const renderAssistantMessage = (text: string): React.ReactNode => {
    return renderTextWithProductNames(cleanBubbleText(text), 'msg');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    sendMessage();
  };

  return (
    <div className="fixed bottom-20 md:bottom-6 right-4 sm:right-6 z-40 flex flex-col items-end gap-3">
      {/* Chat Window */}
      {isOpen && (
        <div
          role="dialog"
          aria-label="Customer Service & Stylist AI MayurienShop"
          className="relative w-[calc(100vw-2rem)] sm:w-[390px] h-[520px] max-h-[75vh] rounded-3xl bg-[#ffffff] dark:bg-[#25242d] border-2 border-[#1c1b1b] dark:border-[#484554] neo-shadow-lg flex flex-col overflow-hidden animate-in fade-in slide-in-from-bottom-3 duration-200"
        >
          {/* Header */}
          <div className="px-4 py-3.5 bg-gradient-to-r from-[#eaddff] via-[#ffffff] to-[#ffd9e3] dark:from-[#362b54] dark:via-[#25242d] dark:to-[#422337] border-b-2 border-[#1c1b1b] dark:border-[#484554] flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-[#674ba7] dark:bg-[#d0bcff] text-white dark:text-[#22055d] border-2 border-[#1c1b1b] flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-lg">support_agent</span>
              </div>
              <div className="min-w-0">
                <h3 className="font-headline font-bold text-sm text-[#1c1b1b] dark:text-[#f5f3f7] truncate">
                  Tanya CS AI
                </h3>
                <p className="text-[11px] font-bold text-[#494551] dark:text-[#cbc4d1] truncate">
                  {isUnlimited
                    ? 'Super Admin · Chat Tak Terbatas'
                    : `Sisa ${quota.remaining}/${quota.limit} chat (24 jam)${
                        quota.resetAt && quota.used > 0
                          ? ` · Reset ${formatResetTime(quota.resetAt)}`
                          : ''
                      }`}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {messages.length > 1 && (
                <button
                  type="button"
                  onClick={() => setIsConfirmClearOpen(true)}
                  disabled={isSending}
                  title="Hapus riwayat chat"
                  aria-label="Hapus riwayat chat"
                  className="px-2 h-8 rounded-xl bg-rose-100 hover:bg-rose-200 dark:bg-rose-950/60 dark:hover:bg-rose-900/70 border border-[#1c1b1b] flex items-center gap-1 text-rose-800 dark:text-rose-200 text-[11px] font-bold cursor-pointer disabled:opacity-50"
                >
                  <span className="material-symbols-outlined text-sm">delete</span>
                  <span className="hidden sm:inline">Hapus</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                aria-label="Tutup chat CS AI"
                className="w-8 h-8 rounded-xl bg-white/80 dark:bg-[#1b1a22] border border-[#1c1b1b] flex items-center justify-center hover:bg-[#ffd9e3] text-[#1c1b1b] dark:text-[#f5f3f7] cursor-pointer"
              >
                <span className="material-symbols-outlined text-base">close</span>
              </button>
            </div>
          </div>

          {/* Messages Area */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#fcf9f8] dark:bg-[#1b1a22]">
            {messages.map((msg) => {
              const isUser = msg.role === 'user';
              const recommendedProducts = !isUser
                ? extractRecommendedProducts(msg.text)
                : [];

              return (
                <div key={msg.id} className="space-y-2">
                  <div className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}>
                    <div
                      className={`max-w-[85%] px-3.5 py-2.5 rounded-2xl text-xs sm:text-[13px] leading-relaxed whitespace-pre-line border-2 border-[#1c1b1b] ${
                        isUser
                          ? 'bg-[#674ba7] dark:bg-[#d0bcff] text-white dark:text-[#22055d] font-semibold rounded-br-sm'
                          : 'bg-white dark:bg-[#25242d] text-[#1c1b1b] dark:text-[#f5f3f7] font-medium rounded-bl-sm neo-shadow-sm'
                      }`}
                    >
                      {isUser ? msg.text : renderAssistantMessage(msg.text)}
                    </div>
                  </div>

                  {recommendedProducts.length > 0 && (
                    <div className="space-y-2 pr-2">
                      {recommendedProducts.map((prod) => (
                        <Link
                          key={`${msg.id}-card-${prod.id}`}
                          href={`/product/${prod.slug}`}
                          className="neo-btn flex items-center justify-between gap-3 p-2.5 rounded-2xl bg-white dark:bg-[#25242d] hover:bg-[#f6f3f2] dark:hover:bg-[#32303d] border-2 border-[#1c1b1b] dark:border-[#484554] neo-shadow-sm transition-colors group"
                        >
                          <div className="flex items-center gap-2.5 min-w-0 flex-1">
                            <img
                              src={prod.imageUrl}
                              alt={prod.shortTitle}
                              referrerPolicy="no-referrer"
                              className="w-11 h-11 rounded-xl object-cover border border-[#1c1b1b] shrink-0 bg-[#f6f3f2]"
                            />
                            <div className="min-w-0 flex-1">
                              <p className="font-headline font-bold text-xs text-[#1c1b1b] dark:text-[#f5f3f7] truncate">
                                {prod.shortTitle}
                              </p>
                              <p className="text-[11px] font-extrabold text-[#494551] dark:text-[#cbc4d1] tabular-nums">
                                {formatIDR(prod.price)}
                              </p>
                            </div>
                          </div>
                          <span className="shrink-0 text-[10px] font-extrabold tracking-wide text-[#674ba7] dark:text-[#d0bcff] group-hover:translate-x-0.5 transition-transform">
                            DETAIL →
                          </span>
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}

            {messages.length === 1 && !isLimitReached && (
              <div className="pt-1 flex flex-wrap gap-1.5">
                {QUICK_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    disabled={isSending}
                    onClick={() => sendMessage(prompt)}
                    className="px-2.5 py-1.5 rounded-xl bg-[#eaddff] dark:bg-[#362b54] text-[#22055d] dark:text-[#eaddff] border border-[#1c1b1b] text-[11px] font-bold hover:bg-[#d0bcff] dark:hover:bg-[#4f348d] transition-colors cursor-pointer text-left"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            )}

            {isSending && (
              <div className="flex justify-start">
                <div className="px-3.5 py-2 rounded-2xl rounded-bl-sm bg-white dark:bg-[#25242d] border-2 border-[#1c1b1b] text-xs font-bold text-[#494551] dark:text-[#cbc4d1] flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-[#674ba7] animate-bounce" />
                  <span>Mengetik jawaban...</span>
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Input / Limit Notice */}
          <div className="p-3 bg-white dark:bg-[#25242d] border-t-2 border-[#1c1b1b] dark:border-[#484554] shrink-0">
            {isLimitReached ? (
              <div className="p-2.5 rounded-xl bg-[#ffd9e3] text-[#3e0020] border border-[#1c1b1b] text-[11px] font-bold text-center">
                Batas 5 chat per 24 jam sudah tercapai.
                {quota.resetAt
                  ? ` Kuota reset otomatis pukul ${formatResetTime(quota.resetAt)}.`
                  : ''}
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="flex items-center gap-2">
                <input
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  disabled={isSending}
                  maxLength={600}
                  placeholder="Tanya produk, stok, varian, atau promo..."
                  className="flex-1 px-3 py-2 rounded-xl bg-[#f6f3f2] dark:bg-[#1b1a22] border-2 border-[#1c1b1b] dark:border-[#484554] text-xs font-semibold text-[#1c1b1b] dark:text-[#f5f3f7] focus:outline-none focus:ring-2 focus:ring-[#674ba7]"
                />
                <button
                  type="submit"
                  disabled={isSending || !input.trim()}
                  aria-label="Kirim pesan"
                  className="neo-btn px-3 py-2 rounded-xl bg-[#674ba7] dark:bg-[#d0bcff] text-white dark:text-[#22055d] border-2 border-[#1c1b1b] font-bold text-xs flex items-center justify-center cursor-pointer disabled:opacity-50 shrink-0"
                >
                  <span className="material-symbols-outlined text-base">send</span>
                </button>
              </form>
            )}
            {errorMsg && !isLimitReached && (
              <p className="text-[10px] font-bold text-rose-600 dark:text-rose-400 mt-1 px-1">
                {errorMsg}
              </p>
            )}
          </div>

          {/* Clear Chat Confirmation Pop-up */}
          {isConfirmClearOpen && (
            <div
              onClick={() => setIsConfirmClearOpen(false)}
              className="absolute inset-0 z-10 bg-black/55 backdrop-blur-xs flex items-center justify-center p-5"
            >
              <div
                onClick={(e) => e.stopPropagation()}
                className="w-full max-w-xs rounded-2xl bg-white dark:bg-[#25242d] border-2 border-[#1c1b1b] dark:border-[#484554] neo-shadow p-4 space-y-3 text-center"
              >
                <div className="w-10 h-10 mx-auto rounded-xl bg-rose-100 dark:bg-rose-950/70 text-rose-600 dark:text-rose-300 border border-[#1c1b1b] flex items-center justify-center">
                  <span className="material-symbols-outlined text-xl">delete_forever</span>
                </div>
                <div className="space-y-1">
                  <h4 className="font-headline font-bold text-sm text-[#1c1b1b] dark:text-[#f5f3f7]">
                    Hapus Riwayat Chat?
                  </h4>
                  <p className="text-[11px] text-[#494551] dark:text-[#cbc4d1] leading-relaxed">
                    Semua percakapan di jendela ini akan dihapus. Sisa kuota chat Anda tetap terjaga.
                  </p>
                </div>
                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setIsConfirmClearOpen(false)}
                    className="flex-1 py-2 rounded-xl bg-[#f6f3f2] dark:bg-[#1b1a22] text-[#1c1b1b] dark:text-[#f5f3f7] border-2 border-[#1c1b1b] text-xs font-bold cursor-pointer hover:bg-[#eaddff] dark:hover:bg-[#32303d]"
                  >
                    Batal
                  </button>
                  <button
                    type="button"
                    onClick={handleClearChat}
                    className="flex-1 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white border-2 border-[#1c1b1b] text-xs font-bold cursor-pointer neo-shadow-sm"
                  >
                    Ya, Hapus
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Floating Button */}
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-label={isOpen ? 'Tutup Customer Service AI' : 'Buka Customer Service AI'}
        className="neo-btn px-4 py-3 rounded-2xl bg-[#674ba7] dark:bg-[#d0bcff] text-white dark:text-[#22055d] border-2 border-[#1c1b1b] neo-shadow-lg flex items-center gap-2 font-headline font-bold text-xs sm:text-sm cursor-pointer"
      >
        <span className="material-symbols-outlined text-xl">
          {isOpen ? 'close' : 'support_agent'}
        </span>
        <span className="hidden sm:inline">Tanya CS AI</span>
        <span className="px-1.5 py-0.5 rounded-full bg-[#ffe081] text-[#231b00] border border-[#1c1b1b] text-[10px] font-extrabold tabular-nums">
          {isUnlimited ? '∞' : `${quota.remaining}/${quota.limit}`}
        </span>
      </button>
    </div>
  );
};

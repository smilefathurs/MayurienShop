'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useShop } from '../context/ShopContext';
import { formatIDR } from '../data/products';

export const AuthModal: React.FC = () => {
  const router = useRouter();
  const {
    isAuthModalOpen,
    setIsAuthModalOpen,
    currentUser,
    login,
    register,
    logout,
    userOrders,
    showToast,
  } = useShop();

  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  if (!isAuthModalOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);

    try {
      if (mode === 'login') {
        const ok = await login(email, password);
        if (ok) {
          setIsAuthModalOpen(false);
        }
      } else {
        const ok = await register(fullName, email, password, phone);
        if (ok) {
          setIsAuthModalOpen(false);
        }
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div
      onClick={() => setIsAuthModalOpen(false)}
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="max-w-md w-full bg-[#ffffff] dark:bg-[#25242d] rounded-3xl border-2 border-[#1c1b1b] dark:border-[#484554] neo-shadow-lg p-6 sm:p-7 space-y-5 relative my-8"
      >
        {/* Close Button */}
        <button
          type="button"
          onClick={() => setIsAuthModalOpen(false)}
          className="absolute top-4 right-4 w-9 h-9 rounded-full bg-[#f6f3f2] dark:bg-[#1b1a22] border-2 border-[#1c1b1b] flex items-center justify-center hover:bg-[#ffd9e3] transition-colors cursor-pointer"
        >
          <span className="material-symbols-outlined text-lg">close</span>
        </button>

        {currentUser ? (
          /* Profile & Order History View */
          <div className="space-y-5">
            <div className="text-center space-y-1">
              <div className="w-16 h-16 mx-auto rounded-2xl bg-[#eaddff] dark:bg-[#4f348d] text-[#22055d] dark:text-[#eaddff] border-2 border-[#1c1b1b] flex items-center justify-center font-headline font-bold text-2xl neo-shadow-sm">
                {currentUser.fullName.slice(0, 1)}
              </div>
              <h2 className="font-headline text-xl font-bold text-[#1c1b1b] dark:text-[#f5f3f7]">
                {currentUser.fullName}
              </h2>
              <p className="text-xs text-[#494551] dark:text-[#cbc4d1]">
                {currentUser.email}
              </p>
              <div className="flex items-center justify-center gap-2 pt-1 flex-wrap">
                <span
                  className={`px-2.5 py-0.5 rounded-full text-xs font-bold border border-[#1c1b1b] uppercase ${
                    currentUser.role === 'admin' || currentUser.role === 'super_admin'
                      ? 'bg-[#674ba7] text-white'
                      : 'bg-[#eaddff] text-[#22055d]'
                  }`}
                >
                  Role: {currentUser.role}
                </span>
                <span className="px-2.5 py-0.5 rounded-full bg-[#ffd9e3] text-[#3e0020] text-xs font-bold border border-[#1c1b1b]">
                  {currentUser.tier}
                </span>
                <span className="px-2.5 py-0.5 rounded-full bg-[#ffe081] text-[#231b00] text-xs font-bold border border-[#1c1b1b] tabular-nums">
                  ✨ {currentUser.points.toLocaleString('id-ID')} Poin
                </span>
              </div>
              {(currentUser.role === 'admin' ||
                currentUser.role === 'super_admin' ||
                currentUser.tier?.toLowerCase() === 'super admin') && (
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setIsAuthModalOpen(false);
                      router.push('/admin');
                    }}
                    className="neo-btn w-full py-2.5 rounded-xl bg-[#674ba7] text-white font-headline font-bold text-xs border-2 border-[#1c1b1b] neo-shadow-sm flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-base">
                      admin_panel_settings
                    </span>
                    Buka Admin Dashboard
                  </button>
                </div>
              )}
            </div>

            {/* Riwayat Pesanan */}
            <div className="space-y-3 pt-2">
              <h3 className="font-headline font-bold text-sm text-[#1c1b1b] dark:text-[#f5f3f7] flex items-center justify-between">
                <span>
                  {currentUser.role === 'admin' || currentUser.role === 'super_admin'
                    ? 'Pesanan Masuk Toko'
                    : 'Riwayat Pesanan Terakhir'}
                </span>
                <span className="text-xs text-[#674ba7] dark:text-[#d0bcff]">
                  ({userOrders.length} Pesanan)
                </span>
              </h3>

              {userOrders.length > 0 ? (
                <div className="max-h-56 overflow-y-auto space-y-2.5 pr-1">
                  {userOrders.map((ord) => (
                    <div
                      key={ord.orderId}
                      className="p-3 rounded-xl bg-[#f6f3f2] dark:bg-[#1b1a22] border border-[#1c1b1b]/20 dark:border-[#484554] space-y-1.5"
                    >
                      <div className="flex items-center justify-between text-xs">
                        <strong className="font-headline font-bold text-[#674ba7] dark:text-[#d0bcff]">
                          {ord.orderId}
                        </strong>
                        <span className="px-2 py-0.5 rounded-full bg-[#eaddff] text-[#22055d] text-[10px] font-bold uppercase">
                          {ord.status || 'paid'}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#494551] dark:text-[#cbc4d1]">
                        {ord.items.length} Barang · Total: <strong>{formatIDR(ord.grandTotal)}</strong>
                      </p>
                      <p className="text-[10px] text-[#494551]/80 dark:text-[#cbc4d1]/70">
                        Resi: {ord.trackingNumber}
                      </p>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="p-4 rounded-xl bg-[#f6f3f2] dark:bg-[#1b1a22] text-center text-xs text-[#494551] dark:text-[#cbc4d1]">
                  Belum ada riwayat pesanan. Yuk mulai belanja! 🛍️
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={logout}
              className="neo-btn w-full py-2.5 rounded-xl bg-[#f0eded] dark:bg-[#353440] text-[#1c1b1b] dark:text-[#f5f3f7] font-headline font-bold text-xs border-2 border-[#1c1b1b] flex items-center justify-center gap-1.5 hover:bg-[#ffd9e3] cursor-pointer"
            >
              <span className="material-symbols-outlined text-base">logout</span>
              Keluar Akun (Logout)
            </button>
          </div>
        ) : (
          /* Login / Register Form */
          <div className="space-y-4">
            <div className="text-center space-y-1">
              <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#eaddff] text-[#22055d] text-xs font-bold border border-[#1c1b1b]">
                Mayurien ID 💜
              </span>
              <h2 className="font-headline text-2xl font-bold text-[#1c1b1b] dark:text-[#f5f3f7] pt-1">
                {mode === 'login' ? 'Masuk ke Akunmu' : 'Daftar Akun Baru'}
              </h2>
              <p className="text-xs text-[#494551] dark:text-[#cbc4d1]">
                {mode === 'login'
                  ? 'Kumpulkan poin cashback & tracking pesananmu'
                  : 'Dapatkan 100 poin selamat datang gratis!'}
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-3 pt-1">
              {mode === 'register' && (
                <div>
                  <label className="block text-xs font-bold text-[#1c1b1b] dark:text-[#f5f3f7] mb-1">
                    Nama Lengkap
                  </label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Contoh: Nadia Putri"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#f6f3f2] dark:bg-[#1b1a22] border-2 border-[#1c1b1b] dark:border-[#484554] text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-[#674ba7]"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-[#1c1b1b] dark:text-[#f5f3f7] mb-1">
                  Alamat Email
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nama@email.com"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#f6f3f2] dark:bg-[#1b1a22] border-2 border-[#1c1b1b] dark:border-[#484554] text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-[#674ba7]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#1c1b1b] dark:text-[#f5f3f7] mb-1">
                  Password
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimal 6 karakter"
                    className="w-full pl-3.5 pr-10 py-2.5 rounded-xl bg-[#f6f3f2] dark:bg-[#1b1a22] border-2 border-[#1c1b1b] dark:border-[#484554] text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-[#674ba7]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Sembunyikan password' : 'Lihat password'}
                    title={showPassword ? 'Sembunyikan password' : 'Lihat password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#494551] dark:text-[#cbc4d1] hover:text-[#674ba7] dark:hover:text-[#d0bcff] flex items-center justify-center p-1 cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-lg leading-none">
                      {showPassword ? 'visibility_off' : 'visibility'}
                    </span>
                  </button>
                </div>
              </div>

              {mode === 'register' && (
                <div>
                  <label className="block text-xs font-bold text-[#1c1b1b] dark:text-[#f5f3f7] mb-1">
                    Nomor WhatsApp / HP (Opsional)
                  </label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="08xx-xxxx-xxxx"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#f6f3f2] dark:bg-[#1b1a22] border-2 border-[#1c1b1b] dark:border-[#484554] text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-[#674ba7]"
                  />
                </div>
              )}

              <button
                type="submit"
                disabled={isLoading}
                className="neo-btn w-full py-3 rounded-xl bg-[#674ba7] dark:bg-[#d0bcff] text-white dark:text-[#22055d] font-headline font-bold text-sm border-2 border-[#1c1b1b] neo-shadow flex items-center justify-center gap-2 mt-4 cursor-pointer disabled:opacity-50"
              >
                {isLoading ? (
                  <span>Memproses...</span>
                ) : (
                  <span>{mode === 'login' ? 'Masuk Sekarang' : 'Daftar Akun Baru'}</span>
                )}
              </button>
            </form>

            <div className="pt-2 text-center text-xs font-semibold text-[#494551] dark:text-[#cbc4d1]">
              {mode === 'login' ? (
                <p>
                  Belum punya akun?{' '}
                  <button
                    type="button"
                    onClick={() => setMode('register')}
                    className="text-[#674ba7] dark:text-[#d0bcff] font-bold underline cursor-pointer"
                  >
                    Daftar di sini
                  </button>
                </p>
              ) : (
                <p>
                  Sudah punya akun?{' '}
                  <button
                    type="button"
                    onClick={() => setMode('login')}
                    className="text-[#674ba7] dark:text-[#d0bcff] font-bold underline cursor-pointer"
                  >
                    Masuk di sini
                  </button>
                </p>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

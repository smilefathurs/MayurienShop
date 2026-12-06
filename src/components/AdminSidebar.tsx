'use client';

import React from 'react';
import { useRouter } from 'next/navigation';
import { UserProfile } from '@/services/api';

export type AdminSidebarTab =
  | 'overview'
  | 'orders'
  | 'products'
  | 'vouchers'
  | 'customers'
  | 'admins'
  | 'reports';

interface AdminSidebarProps {
  activeTab: AdminSidebarTab;
  onSelectTab?: (
    tab: 'overview' | 'orders' | 'products' | 'vouchers' | 'customers' | 'admins'
  ) => void;
  isSuperAdmin: boolean;
  currentUser: UserProfile;
  badges?: {
    orders?: number;
    products?: number;
    vouchers?: number;
    customers?: number;
    admins?: number;
  };
  onLogout: () => void;
}

export const AdminSidebar: React.FC<AdminSidebarProps> = ({
  activeTab,
  onSelectTab,
  isSuperAdmin,
  currentUser,
  badges,
  onLogout,
}) => {
  const router = useRouter();

  const navItems: {
    id: Exclude<AdminSidebarTab, 'reports'>;
    label: string;
    icon: string;
    badge?: number;
  }[] = [
    { id: 'overview', label: 'Ringkasan', icon: 'dashboard' },
    { id: 'orders', label: 'Pesanan', icon: 'receipt_long', badge: badges?.orders },
    { id: 'products', label: 'Produk & Stok', icon: 'inventory_2', badge: badges?.products },
    {
      id: 'vouchers',
      label: 'Voucher & Promo',
      icon: 'confirmation_number',
      badge: badges?.vouchers,
    },
    { id: 'customers', label: 'Pelanggan', icon: 'group', badge: badges?.customers },
    ...(isSuperAdmin
      ? [
          {
            id: 'admins' as const,
            label: 'Pengelola / Admin',
            icon: 'admin_panel_settings',
            badge: badges?.admins,
          },
        ]
      : []),
  ];

  const handleTabClick = (
    id: 'overview' | 'orders' | 'products' | 'vouchers' | 'customers' | 'admins'
  ) => {
    if (onSelectTab) {
      onSelectTab(id);
    } else {
      router.push(id === 'overview' ? '/admin' : `/admin?tab=${id}`);
    }
  };

  const isReportsActive = activeTab === 'reports';

  return (
    <aside className="w-full lg:w-68 shrink-0 flex flex-col print:hidden">
      <div className="flex-1 flex flex-col justify-between p-2.5 sm:p-3 rounded-3xl bg-white dark:bg-[#25242d] border-2 border-[#1c1b1b] dark:border-[#484554] neo-shadow-sm gap-4">
        <nav
          aria-label="Menu Dashboard Admin"
          className="flex flex-row lg:flex-col gap-1.5 overflow-x-auto lg:overflow-x-visible"
        >
          {navItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleTabClick(item.id)}
                className={`neo-btn shrink-0 lg:w-full px-3.5 py-2.5 rounded-2xl border-2 font-headline font-bold text-xs sm:text-sm flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                  active
                    ? 'bg-[#674ba7] dark:bg-[#d0bcff] text-white dark:text-[#22055d] border-[#1c1b1b] neo-shadow-sm'
                    : 'bg-transparent border-transparent hover:border-[#1c1b1b]/25 dark:hover:border-[#484554] text-[#1c1b1b] dark:text-[#f5f3f7] hover:bg-[#f6f3f2] dark:hover:bg-[#32303d]'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <span className="material-symbols-outlined text-lg shrink-0">
                    {item.icon}
                  </span>
                  <span className="truncate">{item.label}</span>
                </span>
                {item.badge !== undefined && item.badge > 0 && (
                  <span className="px-2 py-0.5 rounded-full bg-[#ffd9e3] text-[#3e0020] border border-[#1c1b1b] text-[10px] font-extrabold tabular-nums shrink-0">
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => router.push('/admin/reports')}
            className={`neo-btn shrink-0 lg:w-full px-3.5 py-2.5 rounded-2xl border-2 font-headline font-bold text-xs sm:text-sm flex items-center justify-between gap-2 cursor-pointer transition-colors ${
              isReportsActive
                ? 'bg-[#674ba7] dark:bg-[#d0bcff] text-white dark:text-[#22055d] border-[#1c1b1b] neo-shadow-sm'
                : 'bg-transparent border-transparent hover:border-[#1c1b1b]/25 dark:hover:border-[#484554] text-[#1c1b1b] dark:text-[#f5f3f7] hover:bg-[#f6f3f2] dark:hover:bg-[#32303d]'
            }`}
          >
            <span className="flex items-center gap-2.5 min-w-0">
              <span className="material-symbols-outlined text-lg shrink-0">
                bar_chart
              </span>
              <span className="truncate">Laporan Penjualan</span>
            </span>
          </button>
        </nav>

        {/* Bottom Account Info + Logout Button */}
        <div className="hidden lg:flex flex-col gap-3 pt-3 border-t-2 border-[#1c1b1b]/15 dark:border-[#484554] mt-auto">
          <div className="p-3 rounded-2xl bg-[#f6f3f2] dark:bg-[#1b1a22] border border-[#1c1b1b]/20 dark:border-[#484554] space-y-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-[#eaddff] dark:bg-[#4f348d] text-[#22055d] dark:text-[#eaddff] border-2 border-[#1c1b1b] flex items-center justify-center font-headline font-bold text-sm shrink-0">
                {(currentUser.fullName || 'A').slice(0, 1).toUpperCase()}
              </div>
              <div className="min-w-0 flex-1">
                <p className="font-headline font-bold text-xs text-[#1c1b1b] dark:text-[#f5f3f7] truncate">
                  {currentUser.fullName}
                </p>
                <p className="text-[11px] text-[#494551] dark:text-[#cbc4d1] truncate">
                  {currentUser.email}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="px-2 py-0.5 rounded-full bg-[#674ba7] text-white border border-[#1c1b1b] text-[10px] font-bold">
                {currentUser.tier || (isSuperAdmin ? 'Super Admin' : 'Admin Toko')}
              </span>
              <span className="px-2 py-0.5 rounded-full bg-[#eaddff] text-[#22055d] border border-[#1c1b1b] text-[10px] font-bold uppercase">
                {currentUser.role}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              onLogout();
              router.push('/');
            }}
            className="neo-btn w-full py-2.5 px-3 rounded-2xl bg-rose-600 hover:bg-rose-700 text-white border-2 border-[#1c1b1b] neo-shadow-sm font-headline font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <span className="material-symbols-outlined text-base">logout</span>
            Keluar / Logout
          </button>
        </div>
      </div>
    </aside>
  );
};

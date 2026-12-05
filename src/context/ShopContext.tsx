'use client';

import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import {
  PRODUCTS,
  Product,
  SHIPPING_OPTIONS,
  PAYMENT_OPTIONS,
  formatIDR,
} from '../data/products';
import { api, UserProfile } from '../services/api';
import { createClient } from '@/lib/supabase/client';

export type ScreenName =
  | 'home'
  | 'catalog'
  | 'product-detail'
  | 'cart'
  | 'checkout'
  | 'order-confirmation';

export interface CartItem {
  id: string;
  productId: string;
  slug: string;
  title: string;
  categoryLabel: string;
  variantLabel: string;
  layoutLabel?: string;
  price: number;
  compareAtPrice?: number;
  quantity: number;
  imageUrl: string;
  badgeText?: string;
  stockNote?: string;
}

export interface CustomerInfo {
  fullName: string;
  email: string;
  phone: string;
  address: string;
  province: string;
  city: string;
  district: string;
  postalCode: string;
  courierNote: string;
}

export interface OrderRecord {
  orderId: string;
  createdAt: string;
  estimatedArrival: string;
  trackingNumber: string;
  customer: CustomerInfo;
  shippingMethodId: string;
  paymentMethodId: string;
  items: CartItem[];
  subtotal: number;
  voucherCode: string;
  voucherDiscount: number;
  shippingCost: number;
  serviceFee: number;
  grandTotal: number;
  status?: string;
}

interface ToastMessage {
  id: string;
  title: string;
  subtitle?: string;
  type?: 'success' | 'info' | 'warning';
}

interface ShopContextValue {
  screen: ScreenName;
  navigateTo: (screen: ScreenName, productSlug?: string) => void;
  selectedProduct: Product;
  setSelectedProductBySlug: (slug: string) => void;
  isDark: boolean;
  toggleTheme: () => void;
  cart: CartItem[];
  addToCart: (
    product: Product,
    quantity?: number,
    variantLabel?: string,
    layoutLabel?: string
  ) => void;
  updateCartQuantity: (itemId: string, delta: number) => void;
  removeFromCart: (itemId: string) => void;
  clearCart: () => void;
  restoreDemoCart: () => void;
  wishlist: string[];
  toggleWishlist: (productId: string) => void;
  voucherCode: string;
  appliedVoucher: { code: string; discount: number } | null;
  applyVoucherCode: (code: string) => void;
  removeVoucher: () => void;
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  selectedCategoryFilter: string;
  setSelectedCategoryFilter: (cat: string) => void;
  customerInfo: CustomerInfo;
  setCustomerInfo: React.Dispatch<React.SetStateAction<CustomerInfo>>;
  selectedShippingId: string;
  setSelectedShippingId: (id: string) => void;
  selectedPaymentId: string;
  setSelectedPaymentId: (id: string) => void;
  lastOrder: OrderRecord;
  placeOrder: () => void;
  isQrisModalOpen: boolean;
  setIsQrisModalOpen: (open: boolean) => void;
  toasts: ToastMessage[];
  showToast: (title: string, subtitle?: string, type?: 'success' | 'info' | 'warning') => void;
  dismissToast: (id: string) => void;
  cartSubtotal: number;
  cartCompareSubtotal: number;
  storeAutomaticDiscount: number;
  cartItemCount: number;
  currentUser: UserProfile | null;
  isAuthModalOpen: boolean;
  setIsAuthModalOpen: (open: boolean) => void;
  userOrders: OrderRecord[];
  login: (email: string, pass: string) => Promise<boolean>;
  loginWithGoogle: () => Promise<boolean>;
  register: (fullName: string, email: string, pass: string, phone?: string) => Promise<boolean>;
  logout: () => void;
  updateOrderStatus: (orderId: string, status: string) => Promise<boolean>;
  products: Product[];
  refreshProducts: () => Promise<void>;
}

const DEFAULT_CART: CartItem[] = [
  {
    id: 'cart-item-1',
    productId: 'prod-1',
    slug: 'pastel-cloud-daily-planner-2025',
    title: 'Pastel Cloud Daily Planner 2025',
    categoryLabel: 'NOTEBOOK & PLANNER',
    variantLabel: 'Lilac Cloud',
    layoutLabel: 'Grid (A5)',
    price: 68000,
    compareAtPrice: 85000,
    quantity: 1,
    imageUrl:
      'https://lh3.googleusercontent.com/aida-public/AB6AXuCwlYYB18k6J3SWwb55MRofbh1UwnGICJnaz6BQt8kYrdPJunhi6Z_tMEnihIFNcSfZ1yaImahclSTiPkygvwfrmVpKTrIA1Db_adpi_SS8Mftn3suAsYH3aFxb11oOfFz0FNz9_3H-eDMQGy48qNKb5bPInViDXljcII58wNiDZaVutAPkR6dr5xhVKZ3BFYBnXotZuB6qpIWT8ysr-4ElkFG_hOxsiX9aHhaxDQ',
    badgeText: 'Hemat 20%',
  },
  {
    id: 'cart-item-2',
    productId: 'prod-2',
    slug: 'retro-click-gel-pen-set-05mm',
    title: 'Vintage Morandi Gel Pen Set (5 Pcs)',
    categoryLabel: 'PENS & HIGHLIGHTERS',
    variantLabel: '0.5mm Black Ink',
    layoutLabel: 'Sweet Macaron',
    price: 38500,
    quantity: 2,
    imageUrl:
      'https://lh3.googleusercontent.com/aida-public/AB6AXuB1oHjf0Lb9qJxkVb9HskjDO9fe-wwOYSWiSaaX-rjH740F-jYcWJK2CKwEVEfMnkPc_Vv3cv-5j6jXqgIYjpLesjQBn60JTCiWnLA1OB6yGbVmGKFYZY6HPzd46b1wu33_2MdPoiHv2humublAb4Z8SzkWlOz8SVKex8h0mBVxEibMMDialmUAEpQDwpPTNTHDS7-CBabDLPic9MJJPVMobeUw66H5MQRvMcnPaQ',
    badgeText: 'Best Seller',
  },
  {
    id: 'cart-item-3',
    productId: 'prod-3',
    slug: 'mini-tulip-ceramic-pen-holder',
    title: 'Mini Tulip Ceramic Pen Holder',
    categoryLabel: 'DESK DECOR',
    variantLabel: 'Butter Cream Yellow',
    price: 52000,
    quantity: 1,
    imageUrl:
      'https://lh3.googleusercontent.com/aida-public/AB6AXuBgwVh5siNjUX1zIsajwHuv-jH1jC-XYu6qfC1rAKp_ODUkjbwM1Mk0RK26EMY6uKFccaeM4r6f6wJ9J_USF8q2z9BZh1BEg6j5_DJiJCprYWWTo3ECi1ZnpKybE0ylaiXfMtxWIyciEHeQYIhTebfs9IHDm29mGSnQQLRzBt6Bs7kQWTi_C41FV8pFSDqjCi7fNypKgeO5T9ZOSZbpGzIWeI4q1cKvKysyncre-Q',
    stockNote: 'Sisa 4 stok!',
  },
];

const DEFAULT_CUSTOMER: CustomerInfo = {
  fullName: 'Nadia Putri',
  email: 'nadiaputri@gmail.com',
  phone: '0812-3456-7890',
  address: 'Jl. Melati No. 18, RT 04 / RW 02',
  province: 'DKI Jakarta',
  city: 'Jakarta Barat',
  district: 'Kebon Jeruk',
  postalCode: '11530',
  courierNote: 'Pagar hitam samping pos satpam.',
};

const DEFAULT_ORDER: OrderRecord = {
  orderId: '#MS-20261108-0001',
  createdAt: '8 November 2026, 14:28 WIB',
  estimatedArrival: 'Senin, 9 November 2026',
  trackingNumber: 'JP9823102448',
  customer: DEFAULT_CUSTOMER,
  shippingMethodId: 'jnt-regular',
  paymentMethodId: 'qris',
  items: [
    {
      id: 'ord-item-1',
      productId: 'prod-1',
      slug: 'pastel-cloud-daily-planner-2025',
      title: 'Pastel Dream Journal 2025',
      categoryLabel: 'NOTEBOOK & PLANNER',
      variantLabel: 'Lavender Lilac (A5 Hardcover)',
      price: 89000,
      quantity: 1,
      imageUrl:
        'https://lh3.googleusercontent.com/aida-public/AB6AXuAgVttFZvF3XJyRa3gkDE37HlAcgI5Li6i1yUc-yY7Vg2SmxornMOZMSFkrTGEGqZMkSoVwVP7FBL0yO-Du39Wo7wq-jDcUed75iVh9lJMAgiifbK36xVT2w4bfCnhzwZfMzMb-e1Rlr8uOuI1YjFH4VC1Df-LdQR2BCdOWzwnX6_qYa-d0HaF6Il_W6rkJRDRGfenY1Xzui4_TO5pi0MZmpKeuJ1atvqpjVvs73A',
    },
    {
      id: 'ord-item-2',
      productId: 'prod-5',
      slug: 'botanical-washi-tape-box-set',
      title: 'Sakura Washi Tape Set (5 Rolls)',
      categoryLabel: 'STICKY NOTES & WASHI',
      variantLabel: 'Spring Blossom (Foil Edition)',
      price: 48000,
      quantity: 1,
      imageUrl:
        'https://lh3.googleusercontent.com/aida-public/AB6AXuCwREVtv-ym16zV52c8b9r-kIkWb7NRZX3m_6ZWC40Lue4qDQunUnQUh305WJ_E8zkgpYJQNr3x73uDG_Mb5M4QRTr-WCyQoli8APVHvtRfJtPcM3AbMDeyJZKA-sBtcP2a4d_jLV-vPep6Y6zDjnrfujaT_P6XGCHxGrY8t2ZAyxgU0P_-5ptIBcPplHEiIhkCfZZKC8Pe1zO1jb3fT5HX32uXmLVxgrSJrWL88g',
    },
    {
      id: 'ord-item-3',
      productId: 'prod-3',
      slug: 'mini-tulip-ceramic-pen-holder',
      title: 'Ceramic Bear Desk Organizer',
      categoryLabel: 'DESK DECOR',
      variantLabel: 'Butter Yellow',
      price: 60000,
      quantity: 1,
      imageUrl:
        'https://lh3.googleusercontent.com/aida-public/AB6AXuCiVF9MKEywu7cO-t-kk1pt2ClF8dHpQzXB3eO5Vi4_6SWTe9xdD4XC4B7dom-GOsqY23Iny3hJCOqXhuSDgTb0H7IkdnprrflmKakwwUNe1uE5qgypX8QHVSpfnPpzNcvxYme4-K7Q1plIamMCp7uz-78Xsa5Q6UmesMxLjhoir4-Ltn3cuHg22UB-dLJOYUjBYCY_qKRGUnoPdSJT2Q3T9nA8k6udm5ivglBKPQ',
    },
  ],
  subtotal: 197000,
  voucherCode: 'GEMAS15',
  voucherDiscount: 15000,
  shippingCost: 12000,
  serviceFee: 1000,
  grandTotal: 195000,
};

const ShopContext = createContext<ShopContextValue | undefined>(undefined);

const getScreenFromPath = (pathname: string): { screen: ScreenName; slug?: string } => {
  if (!pathname || pathname === '/') return { screen: 'home' };
  if (pathname.startsWith('/catalog')) return { screen: 'catalog' };
  if (pathname.startsWith('/product/')) {
    const slug = pathname.replace('/product/', '').split('/')[0];
    return { screen: 'product-detail', slug };
  }
  if (pathname.startsWith('/cart')) return { screen: 'cart' };
  if (pathname.startsWith('/checkout')) return { screen: 'checkout' };
  if (pathname.startsWith('/order-confirmation')) return { screen: 'order-confirmation' };
  return { screen: 'home' };
};

export const ShopProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const router = useRouter();
  const pathname = usePathname() || '/';
  const routeInfo = getScreenFromPath(pathname);
  const screen = routeInfo.screen;

  const [selectedProductSlug, setSelectedProductSlug] = useState<string>(
    routeInfo.slug || PRODUCTS[0].slug
  );

  useEffect(() => {
    if (routeInfo.slug) {
      setSelectedProductSlug(routeInfo.slug);
    }
  }, [routeInfo.slug]);

  const hasHydrated = useRef(false);
  const [isDark, setIsDark] = useState<boolean>(false);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [wishlist, setWishlist] = useState<string[]>([]);

  useEffect(() => {
    try {
      const savedTheme = localStorage.getItem('mayurien_theme');
      if (savedTheme === 'dark') setIsDark(true);

      const token = localStorage.getItem('mayurien_token');
      if (token) {
        const savedCart = localStorage.getItem('mayurien_cart_v1');
        if (savedCart) {
          const parsed = JSON.parse(savedCart);
          if (Array.isArray(parsed)) setCart(parsed);
        }
      } else {
        localStorage.removeItem('mayurien_cart_v1');
        setCart([]);
      }

      const savedWishlist = localStorage.getItem('mayurien_wishlist_v1');
      if (savedWishlist) {
        const parsed = JSON.parse(savedWishlist);
        if (Array.isArray(parsed)) setWishlist(parsed);
      }
    } catch {
      // ignore storage errors
    } finally {
      hasHydrated.current = true;
    }
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (isDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    if (!hasHydrated.current) return;
    try {
      localStorage.setItem('mayurien_theme', isDark ? 'dark' : 'light');
    } catch {
      // ignore storage errors
    }
  }, [isDark]);

  const toggleTheme = () => setIsDark((prev) => !prev);

  useEffect(() => {
    if (!hasHydrated.current) return;
    try {
      if (localStorage.getItem('mayurien_token')) {
        localStorage.setItem('mayurien_cart_v1', JSON.stringify(cart));
      } else {
        localStorage.removeItem('mayurien_cart_v1');
      }
    } catch {
      // ignore
    }
  }, [cart]);

  useEffect(() => {
    if (!hasHydrated.current) return;
    try {
      localStorage.setItem('mayurien_wishlist_v1', JSON.stringify(wishlist));
    } catch {
      // ignore
    }
  }, [wishlist]);
  const [voucherCode, setVoucherCode] = useState<string>('GEMAS15');
  const [appliedVoucher, setAppliedVoucher] = useState<{
    code: string;
    discount: number;
  } | null>({
    code: 'GEMAS15',
    discount: 15000,
  });

  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState<string>('all');
  const [customerInfo, setCustomerInfo] = useState<CustomerInfo>(DEFAULT_CUSTOMER);
  const [selectedShippingId, setSelectedShippingId] = useState<string>(
    SHIPPING_OPTIONS[0].id
  );
  const [selectedPaymentId, setSelectedPaymentId] = useState<string>(
    PAYMENT_OPTIONS[0].id
  );
  const [lastOrder, setLastOrder] = useState<OrderRecord>(DEFAULT_ORDER);
  const [isQrisModalOpen, setIsQrisModalOpen] = useState<boolean>(false);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState<boolean>(false);
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
  const [userOrders, setUserOrders] = useState<OrderRecord[]>([]);
  const [products, setProducts] = useState<Product[]>(PRODUCTS);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const refreshProducts = async () => {
    try {
      const res = await api.products.list({ limit: 50 });
      if (res.success && Array.isArray(res.products)) {
        setProducts(res.products);
      }
    } catch {
      // keep fallback PRODUCTS
    }
  };

  useEffect(() => {
    refreshProducts();
  }, []);

  // Load user profile on startup from Supabase session or token, and sync auth state
  useEffect(() => {
    const supabase = createClient();

    const syncUserFromMe = async () => {
      try {
        const res = await api.auth.getMe();
        if (res.success && res.user) {
          setCurrentUser(res.user);
          if (res.orders) setUserOrders(res.orders);
          setCustomerInfo((prev) => ({
            ...prev,
            fullName: res.user!.fullName,
            email: res.user!.email,
            phone: res.user!.phone || prev.phone,
          }));
        } else {
          localStorage.removeItem('mayurien_token');
          setCurrentUser(null);
        }
      } catch {
        // offline fallback
      }
    };

    const initAuth = async () => {
      const params = new URLSearchParams(window.location.search);
      const authError = params.get('auth_error');
      if (authError) {
        showToast(
          'Login Google Gagal',
          'Pastikan provider Google aktif di Supabase & Google Cloud Console.',
          'warning'
        );
        params.delete('auth_error');
        const nextQuery = params.toString();
        const cleanUrl = `${window.location.pathname}${nextQuery ? `?${nextQuery}` : ''}`;
        window.history.replaceState({}, '', cleanUrl);
      }

      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (session?.access_token) {
        localStorage.setItem('mayurien_token', session.access_token);
        await syncUserFromMe();
        return;
      }

      const token = localStorage.getItem('mayurien_token');
      if (token) {
        await syncUserFromMe();
      }
    };

    initAuth();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (session?.access_token) {
        localStorage.setItem('mayurien_token', session.access_token);
        if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED') {
          syncUserFromMe();
        }
      } else if (event === 'SIGNED_OUT') {
        localStorage.removeItem('mayurien_token');
        setCurrentUser(null);
        setUserOrders([]);
      }
    });

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  const loginWithGoogle = async (): Promise<boolean> => {
    try {
      const supabase = createClient();
      const redirectTo = `${window.location.origin}/auth/callback`;
      const { error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo,
          queryParams: {
            access_type: 'offline',
            prompt: 'select_account',
          },
        },
      });
      if (error) {
        showToast('Gagal Masuk dengan Google', error.message, 'warning');
        return false;
      }
      return true;
    } catch {
      showToast('Koneksi Gagal', 'Tidak dapat memulai login Google.', 'warning');
      return false;
    }
  };

  const login = async (emailInput: string, passwordInput: string): Promise<boolean> => {
    try {
      const res = await api.auth.login({ email: emailInput, password: passwordInput });
      if (res.success && res.token && res.user) {
        localStorage.setItem('mayurien_token', res.token);
        localStorage.setItem('mayurien_cart_v1', JSON.stringify(cart));
        setCurrentUser(res.user);
        setCustomerInfo((prev) => ({
          ...prev,
          fullName: res.user.fullName,
          email: res.user.email,
          phone: res.user.phone || prev.phone,
        }));
        showToast(
          `Halo, ${res.user.fullName}! 💜`,
          `Status: ${res.user.tier} (${res.user.points} Poin ✨)`,
          'success'
        );
        // Fetch orders
        api.auth.getMe().then((meRes) => {
          if (meRes.success && meRes.orders) setUserOrders(meRes.orders);
        });
        const isAdminUser =
          res.user.role === 'admin' ||
          res.user.role === 'super_admin' ||
          res.user.tier?.toLowerCase() === 'super admin';
        if (isAdminUser) {
          setIsAuthModalOpen(false);
          router.push('/admin');
        }
        return true;
      } else {
        showToast('Gagal Masuk', res.message || 'Email atau password salah.', 'warning');
        return false;
      }
    } catch {
      showToast('Koneksi Gagal', 'Server sedang offline, silakan coba lagi.', 'warning');
      return false;
    }
  };

  const register = async (
    fullNameInput: string,
    emailInput: string,
    passwordInput: string,
    phoneInput?: string
  ): Promise<boolean> => {
    try {
      const res = await api.auth.register({
        fullName: fullNameInput,
        email: emailInput,
        password: passwordInput,
        phone: phoneInput,
      });
      if (res.success && res.needsEmailConfirmation) {
        showToast(
          'Pendaftaran Berhasil! 📧',
          res.message || 'Silakan cek email untuk verifikasi akun sebelum login.',
          'success'
        );
        return true;
      } else if (res.success && res.token && res.user) {
        localStorage.setItem('mayurien_token', res.token);
        localStorage.setItem('mayurien_cart_v1', JSON.stringify(cart));
        setCurrentUser(res.user);
        setCustomerInfo((prev) => ({
          ...prev,
          fullName: res.user.fullName,
          email: res.user.email,
          phone: res.user.phone || prev.phone,
        }));
        showToast('Pendaftaran Berhasil! 🎉', 'Selamat bergabung di keluarga MayurienShop!', 'success');
        return true;
      } else {
        showToast('Pendaftaran Gagal', res.message || 'Cek kembali data pendaftaranmu.', 'warning');
        return false;
      }
    } catch {
      showToast('Koneksi Gagal', 'Server sedang offline, silakan coba lagi.', 'warning');
      return false;
    }
  };

  const logout = () => {
    const supabase = createClient();
    supabase.auth.signOut().catch(() => {});
    api.auth.logout().catch(() => {});
    localStorage.removeItem('mayurien_token');
    localStorage.removeItem('mayurien_cart_v1');
    setCart([]);
    setAppliedVoucher(null);
    setVoucherCode('');
    setCurrentUser(null);
    setUserOrders([]);
    setIsAuthModalOpen(false);
    showToast('Berhasil Keluar', 'Keranjang dikosongkan. Sampai jumpa kembali di MayurienShop! 🌸', 'info');
  };

  const updateOrderStatus = async (orderId: string, status: string): Promise<boolean> => {
    try {
      const res = await api.orders.updateStatus(orderId, status);
      if (res.success) {
        setUserOrders((prev) =>
          prev.map((o) => (o.orderId === orderId ? { ...o, status } : o))
        );
        showToast('Status Diperbarui ✅', res.message || `Order ${orderId} -> ${status}`, 'success');
        return true;
      }
      showToast('Gagal Memperbarui', res.message || 'Tidak memiliki izin.', 'warning');
      return false;
    } catch {
      showToast('Koneksi Gagal', 'Gagal menghubungi server.', 'warning');
      return false;
    }
  };

  const showToast = (
    title: string,
    subtitle?: string,
    type: 'success' | 'info' | 'warning' = 'success'
  ) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-2), { id, title, subtitle, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3400);
  };

  const dismissToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  const navigateTo = (targetScreen: ScreenName, productSlug?: string) => {
    const slugToUse = productSlug || (targetScreen === 'product-detail' ? selectedProductSlug : undefined);
    if (slugToUse) {
      setSelectedProductSlug(slugToUse);
    }

    const targetPath =
      targetScreen === 'product-detail' && slugToUse
        ? `/product/${slugToUse}`
        : targetScreen === 'home'
        ? '/'
        : `/${targetScreen}`;

    router.push(targetPath);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const setSelectedProductBySlug = (slug: string) => {
    setSelectedProductSlug(slug);
  };

  const selectedProduct =
    products.find((p) => p.slug === selectedProductSlug) ||
    PRODUCTS.find((p) => p.slug === selectedProductSlug) ||
    products[0] ||
    PRODUCTS[0];

  const addToCart = (
    product: Product,
    quantity = 1,
    variantLabel?: string,
    layoutLabel?: string
  ) => {
    const chosenVariant =
      variantLabel || product.colorVariants[0]?.label || 'Standard';
    const chosenLayout = layoutLabel || product.layoutVariants?.[0];

    setCart((prev) => {
      const existingIndex = prev.findIndex(
        (item) =>
          item.productId === product.id &&
          item.variantLabel === chosenVariant &&
          item.layoutLabel === chosenLayout
      );
      if (existingIndex > -1) {
        const updated = [...prev];
        updated[existingIndex] = {
          ...updated[existingIndex],
          quantity: updated[existingIndex].quantity + quantity,
        };
        return updated;
      }
      return [
        ...prev,
        {
          id: `cart-${Date.now()}`,
          productId: product.id,
          slug: product.slug,
          title: product.shortTitle,
          categoryLabel: product.categoryLabel,
          variantLabel: chosenVariant,
          layoutLabel: chosenLayout,
          price: product.price,
          compareAtPrice: product.compareAtPrice,
          quantity,
          imageUrl: product.imageUrl,
          badgeText: product.badgeText,
          stockNote: product.stockNote,
        },
      ];
    });

    showToast(
      'Ditambahkan ke Keranjang! 🛍️',
      `${quantity}x ${product.shortTitle} (${chosenVariant}) siap di-checkout.`
    );
  };

  const updateCartQuantity = (itemId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) => {
          if (item.id !== itemId) return item;
          const nextQty = item.quantity + delta;
          return nextQty > 0 ? { ...item, quantity: nextQty } : null;
        })
        .filter(Boolean) as CartItem[]
    );
  };

  const removeFromCart = (itemId: string) => {
    const target = cart.find((c) => c.id === itemId);
    setCart((prev) => prev.filter((item) => item.id !== itemId));
    if (target) {
      showToast('Produk Dihapus', `${target.title} dihapus dari keranjang.`, 'info');
    }
  };

  const clearCart = () => {
    setCart([]);
    showToast('Keranjang Dikosongkan', 'Semua produk telah dihapus dari keranjang.', 'info');
  };

  const restoreDemoCart = () => {
    setCart(DEFAULT_CART);
    showToast('Keranjang Dipulihkan ✨', '3 produk favorit berhasil dimasukkan kembali!');
  };

  const toggleWishlist = (productId: string) => {
    const prod = PRODUCTS.find((p) => p.id === productId);
    setWishlist((prev) => {
      const exists = prev.includes(productId);
      if (exists) {
        showToast(
          'Dihapus dari Wishlist',
          prod ? `${prod.shortTitle} dihapus dari favoritmu.` : undefined,
          'info'
        );
        return prev.filter((id) => id !== productId);
      } else {
        showToast(
          'Disimpan ke Wishlist! 💖',
          prod ? `${prod.shortTitle} masuk daftar impianmu.` : undefined,
          'success'
        );
        return [...prev, productId];
      }
    });
  };

  const applyVoucherCode = async (rawCode: string) => {
    const code = rawCode.trim().toUpperCase();
    setVoucherCode(code);
    if (!code) {
      showToast('Kode Voucher Kosong', 'Masukkan kode promo seperti GEMAS15 atau GEMAS.', 'warning');
      return;
    }

    try {
      const res = await api.vouchers.validate(code, cartSubtotal);
      if (res.success && res.voucher) {
        setAppliedVoucher({ code: res.voucher.code, discount: res.voucher.discount });
        showToast(
          `Voucher ${res.voucher.code} Terpasang! 🎉`,
          `Hore! Kamu hemat ${formatIDR(res.voucher.discount)} untuk pesanan ini.`
        );
        return;
      } else if (res.message) {
        showToast('Voucher Tidak Berlaku', res.message, 'warning');
        return;
      }
    } catch {
      // offline fallback
      if (code === 'GEMAS15' || code === 'GEMAS' || code === 'MAYURIEN') {
        const discount = code === 'GEMAS' ? 12000 : 15000;
        setAppliedVoucher({ code, discount });
        showToast(
          `Voucher ${code} Terpasang! 🎉`,
          `Hore! Kamu hemat ${formatIDR(discount)} untuk pesanan ini.`
        );
        return;
      }
    }

    showToast(
      'Voucher Tidak Ditemukan',
      'Coba gunakan kode promo aktif: GEMAS15 atau GEMAS ✨',
      'warning'
    );
  };

  const removeVoucher = () => {
    setAppliedVoucher(null);
    setVoucherCode('');
    showToast('Voucher Dilepas', 'Kode voucher telah dihapus dari rincian belanja.', 'info');
  };

  const cartSubtotal = cart.reduce((acc, item) => acc + item.price * item.quantity, 0);
  const cartCompareSubtotal = cart.reduce(
    (acc, item) => acc + (item.compareAtPrice || item.price) * item.quantity,
    0
  );
  const storeAutomaticDiscount = Math.max(0, cartCompareSubtotal - cartSubtotal);
  const cartItemCount = cart.reduce((acc, item) => acc + item.quantity, 0);

  const placeOrder = async () => {
    const shippingOption =
      SHIPPING_OPTIONS.find((s) => s.id === selectedShippingId) ||
      SHIPPING_OPTIONS[0];
    const shippingCost = shippingOption.price;

    try {
      const payload = {
        customer: customerInfo,
        items: cart.map((c) => ({
          productId: c.productId,
          quantity: c.quantity,
          variantLabel: c.variantLabel,
          layoutLabel: c.layoutLabel,
        })),
        shippingMethodId: selectedShippingId,
        shippingCost,
        paymentMethodId: selectedPaymentId,
        voucherCode: appliedVoucher?.code,
      };

      const res = await api.orders.create(payload);
      if (res.success && res.order) {
        setLastOrder(res.order);
        setCart([]);
        setIsQrisModalOpen(false);
        navigateTo('order-confirmation');
        showToast(
          'Hore! Pesanan Berhasil Dibuat! 🎉✨',
          `Nomor Pesanan ${res.order.orderId} telah terverifikasi di server.`
        );
        // Refresh orders, user points, and live product stock
        refreshProducts();
        api.auth.getMe().then((meRes) => {
          if (meRes.success) {
            if (meRes.user) setCurrentUser(meRes.user);
            if (meRes.orders) setUserOrders(meRes.orders);
          }
        });
        return;
      }
    } catch {
      // offline fallback handled below
    }

    // Client-side fallback if backend unreachable
    const subtotal = cartSubtotal > 0 ? cartSubtotal : 0;
    const voucherDiscount = appliedVoucher ? appliedVoucher.discount : 0;
    const serviceFee = 1000;
    const grandTotal = Math.max(0, subtotal - voucherDiscount + shippingCost + serviceFee);

    const now = new Date();
    const dateStr = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}`;
    const randomSuffix = String(Math.floor(Math.random() * 9000) + 1000);
    const orderId = `#MS-${dateStr}-${randomSuffix}`;

    const months = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
    const days = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
    const hours = String(now.getHours()).padStart(2, '0');
    const minutes = String(now.getMinutes()).padStart(2, '0');
    const createdAt = `${now.getDate()} ${months[now.getMonth()]} ${now.getFullYear()}, ${hours}:${minutes} WIB`;

    const etaDays = shippingOption.id.includes('instant') ? 1 : shippingOption.id.includes('express') ? 2 : 3;
    const eta = new Date(now.getTime() + etaDays * 24 * 60 * 60 * 1000);
    const estimatedArrival = `${days[eta.getDay()]}, ${eta.getDate()} ${months[eta.getMonth()]} ${eta.getFullYear()}`;

    const trackingNumber = `JP${String(Math.floor(Math.random() * 9000000000) + 1000000000)}`;

    const newOrder: OrderRecord = {
      orderId,
      createdAt,
      estimatedArrival,
      trackingNumber,
      customer: customerInfo,
      shippingMethodId: selectedShippingId,
      paymentMethodId: selectedPaymentId,
      items: cart.length > 0 ? [...cart] : [],
      subtotal,
      voucherCode: appliedVoucher?.code || '',
      voucherDiscount,
      shippingCost,
      serviceFee,
      grandTotal,
    };

    setLastOrder(newOrder);
    setCart([]);
    setIsQrisModalOpen(false);
    navigateTo('order-confirmation');
    showToast(
      'Hore! Pesanan Berhasil Dibuat! 🎉✨',
      `Nomor Pesanan ${newOrder.orderId} sedang disiapkan Min-Mayu.`
    );
  };

  return (
    <ShopContext.Provider
      value={{
        screen,
        navigateTo,
        selectedProduct,
        setSelectedProductBySlug,
        isDark,
        toggleTheme,
        cart,
        addToCart,
        updateCartQuantity,
        removeFromCart,
        clearCart,
        restoreDemoCart,
        wishlist,
        toggleWishlist,
        voucherCode,
        appliedVoucher,
        applyVoucherCode,
        removeVoucher,
        searchQuery,
        setSearchQuery,
        selectedCategoryFilter,
        setSelectedCategoryFilter,
        customerInfo,
        setCustomerInfo,
        selectedShippingId,
        setSelectedShippingId,
        selectedPaymentId,
        setSelectedPaymentId,
        lastOrder,
        placeOrder,
        isQrisModalOpen,
        setIsQrisModalOpen,
        toasts,
        showToast,
        dismissToast,
        cartSubtotal,
        cartCompareSubtotal,
        storeAutomaticDiscount,
        cartItemCount,
        currentUser,
        isAuthModalOpen,
        setIsAuthModalOpen,
        userOrders,
        login,
        loginWithGoogle,
        register,
        logout,
        updateOrderStatus,
        products,
        refreshProducts,
      }}
    >
      {children}
    </ShopContext.Provider>
  );
};

export const useShop = () => {
  const ctx = useContext(ShopContext);
  if (!ctx) throw new Error('useShop must be used within ShopProvider');
  return ctx;
};

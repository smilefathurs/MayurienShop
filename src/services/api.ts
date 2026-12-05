import { Product, CategoryInfo } from '../data/products';
import { CustomerInfo, CartItem, OrderRecord } from '../context/ShopContext';

const API_BASE = '/api';

function getAuthHeader(): Record<string, string> {
  try {
    const token = localStorage.getItem('mayurien_token');
    return token ? { Authorization: `Bearer ${token}` } : {};
  } catch {
    return {};
  }
}

export interface UserProfile {
  id: string;
  email: string;
  fullName: string;
  phone: string;
  role: string;
  points: number;
  tier: string;
  createdAt?: string;
}

export const api = {
  auth: {
    async register(data: { fullName: string; email: string; password: string; phone?: string }) {
      const res = await fetch(`${API_BASE}/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      return res.json();
    },

    async login(data: { email: string; password: string }) {
      const res = await fetch(`${API_BASE}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      return res.json();
    },

    async getMe(): Promise<{ success: boolean; user?: UserProfile; orders?: OrderRecord[]; message?: string }> {
      const res = await fetch(`${API_BASE}/auth/me`, {
        headers: { ...getAuthHeader() },
      });
      return res.json();
    },

    async logout() {
      const res = await fetch(`${API_BASE}/auth/logout`, {
        method: 'POST',
        headers: { ...getAuthHeader() },
      });
      return res.json();
    },
  },

  products: {
    async list(params?: {
      category?: string;
      q?: string;
      minPrice?: number;
      maxPrice?: number;
      readyStockOnly?: boolean;
      highRating?: boolean;
      sort?: string;
      status?: string;
      includeAll?: boolean;
      page?: number;
      limit?: number;
    }): Promise<{ success: boolean; products: Product[]; pagination: { total: number; page: number; limit: number; totalPages: number } }> {
      const query = new URLSearchParams();
      if (params) {
        if (params.category && params.category !== 'all') query.set('category', params.category);
        if (params.q) query.set('q', params.q);
        if (params.minPrice) query.set('minPrice', String(params.minPrice));
        if (params.maxPrice) query.set('maxPrice', String(params.maxPrice));
        if (params.readyStockOnly) query.set('readyStockOnly', 'true');
        if (params.highRating) query.set('highRating', 'true');
        if (params.sort) query.set('sort', params.sort);
        if (params.status) query.set('status', params.status);
        if (params.includeAll) query.set('includeAll', 'true');
        if (params.page) query.set('page', String(params.page));
        if (params.limit) query.set('limit', String(params.limit));
      }

      const res = await fetch(`${API_BASE}/products?${query.toString()}`, {
        headers: { ...getAuthHeader() },
      });
      return res.json();
    },

    async getBySlug(slug: string): Promise<{ success: boolean; product?: Product; message?: string }> {
      const res = await fetch(`${API_BASE}/products/${slug}`);
      return res.json();
    },

    async updateStock(id: string, stock: number) {
      const res = await fetch(`${API_BASE}/products/${id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          ...getAuthHeader(),
        },
        body: JSON.stringify({ stock }),
      });
      return res.json();
    },

    async create(data: Partial<Product>) {
      const res = await fetch(`${API_BASE}/products`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...getAuthHeader(),
        },
        body: JSON.stringify(data),
      });
      return res.json();
    },

    async update(id: string, data: Partial<Product>) {
      const res = await fetch(`${API_BASE}/products/${id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          ...getAuthHeader(),
        },
        body: JSON.stringify(data),
      });
      return res.json();
    },

    async remove(id: string, permanent = false) {
      const res = await fetch(
        `${API_BASE}/products/${id}${permanent ? '?permanent=true' : ''}`,
        {
          method: 'DELETE',
          headers: { ...getAuthHeader() },
        }
      );
      return res.json();
    },

    async updateStatus(id: string, status: 'published' | 'draft' | 'trash') {
      const res = await fetch(`${API_BASE}/products/${id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          ...getAuthHeader(),
        },
        body: JSON.stringify({ status }),
      });
      return res.json();
    },
  },

  categories: {
    async list(): Promise<{ success: boolean; categories: CategoryInfo[] }> {
      const res = await fetch(`${API_BASE}/categories`);
      return res.json();
    },

    async create(data: {
      title: string;
      slug?: string;
      catalogLabel?: string;
      subtitle?: string;
      imageUrl?: string;
    }): Promise<{ success: boolean; category?: CategoryInfo; message?: string }> {
      const res = await fetch(`${API_BASE}/categories`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...getAuthHeader() },
        body: JSON.stringify(data),
      });
      return res.json();
    },
  },

  vouchers: {
    async validate(code: string, subtotal: number): Promise<{ success: boolean; voucher?: { code: string; discount: number; minSpend: number }; message?: string }> {
      const res = await fetch(`${API_BASE}/vouchers/validate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code, subtotal }),
      });
      return res.json();
    },

    async listAll() {
      const res = await fetch(`${API_BASE}/vouchers?all=true`, {
        headers: { ...getAuthHeader() },
      });
      return res.json();
    },

    async create(data: { code: string; discount: number; min_spend: number }) {
      const res = await fetch(`${API_BASE}/vouchers`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...getAuthHeader(),
        },
        body: JSON.stringify(data),
      });
      return res.json();
    },

    async toggle(id: string, is_active: boolean) {
      const res = await fetch(`${API_BASE}/vouchers/${id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          ...getAuthHeader(),
        },
        body: JSON.stringify({ is_active }),
      });
      return res.json();
    },

    async remove(id: string) {
      const res = await fetch(`${API_BASE}/vouchers/${id}`, {
        method: 'DELETE',
        headers: { ...getAuthHeader() },
      });
      return res.json();
    },
  },

  admin: {
    async listUsers() {
      const res = await fetch(`${API_BASE}/admin/users`, {
        headers: { ...getAuthHeader() },
      });
      return res.json();
    },

    async createUser(data: {
      fullName: string;
      email: string;
      password: string;
      phone?: string;
      role: 'customer' | 'admin';
      tier?: string;
      points?: number;
    }) {
      const res = await fetch(`${API_BASE}/admin/users`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...getAuthHeader(),
        },
        body: JSON.stringify(data),
      });
      return res.json();
    },

    async updateUser(data: { id: string; tier?: string; points?: number; role?: string }) {
      const res = await fetch(`${API_BASE}/admin/users`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          ...getAuthHeader(),
        },
        body: JSON.stringify(data),
      });
      return res.json();
    },

    async deleteUser(id: string): Promise<{ success: boolean; message?: string }> {
      const res = await fetch(`${API_BASE}/admin/users?id=${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: { ...getAuthHeader() },
      });
      return res.json();
    },
  },

  orders: {
    async create(data: {
      customer: CustomerInfo;
      items: { productId: string; quantity: number; variantLabel?: string; layoutLabel?: string }[];
      shippingMethodId: string;
      shippingCost: number;
      paymentMethodId: string;
      voucherCode?: string;
    }): Promise<{ success: boolean; order?: OrderRecord; message?: string }> {
      const res = await fetch(`${API_BASE}/orders`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...getAuthHeader(),
        },
        body: JSON.stringify(data),
      });
      return res.json();
    },

    async list(): Promise<{ success: boolean; orders: OrderRecord[]; message?: string }> {
      const res = await fetch(`${API_BASE}/orders`, {
        headers: { ...getAuthHeader() },
      });
      return res.json();
    },

    async getById(orderId: string): Promise<{ success: boolean; order?: OrderRecord; message?: string }> {
      const res = await fetch(`${API_BASE}/orders/${orderId}`, {
        headers: { ...getAuthHeader() },
      });
      return res.json();
    },

    async updateStatus(orderId: string, status: string): Promise<{ success: boolean; message?: string }> {
      const res = await fetch(`${API_BASE}/orders/${encodeURIComponent(orderId)}/status`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          ...getAuthHeader(),
        },
        body: JSON.stringify({ status }),
      });
      return res.json();
    },
  },
};

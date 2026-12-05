-- ============================================================================
-- MayurienShop — Complete Supabase PostgreSQL Schema, RLS, Triggers & RPC
-- ============================================================================

-- 1. Extensions & Custom Types
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

DO $$ BEGIN
  CREATE TYPE public.user_role AS ENUM ('customer', 'admin');
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE public.order_status AS ENUM (
    'pending_payment',
    'paid',
    'processing',
    'shipped',
    'delivered',
    'cancelled'
  );
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

-- 2. Profiles Table (1-to-1 with auth.users)
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT UNIQUE NOT NULL,
  full_name TEXT NOT NULL,
  phone TEXT,
  role public.user_role NOT NULL DEFAULT 'customer',
  points INTEGER NOT NULL DEFAULT 100,
  tier TEXT NOT NULL DEFAULT 'Member Reguler',
  default_address JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Categories Table
CREATE TABLE IF NOT EXISTS public.categories (
  slug TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  catalog_label TEXT NOT NULL,
  subtitle TEXT,
  image_url TEXT,
  accent_bg TEXT,
  hover_text TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Products Table
CREATE TABLE IF NOT EXISTS public.products (
  id TEXT PRIMARY KEY,
  slug TEXT UNIQUE NOT NULL,
  title TEXT NOT NULL,
  short_title TEXT NOT NULL,
  category_slug TEXT NOT NULL REFERENCES public.categories(slug) ON UPDATE CASCADE,
  category_label TEXT NOT NULL,
  badge_text TEXT,
  badge_style TEXT,
  second_badge_text TEXT,
  price INTEGER NOT NULL CHECK (price >= 0),
  compare_at_price INTEGER CHECK (compare_at_price IS NULL OR compare_at_price >= 0),
  rating NUMERIC(3, 2) NOT NULL DEFAULT 5.0,
  review_count INTEGER NOT NULL DEFAULT 0,
  sold_count INTEGER NOT NULL DEFAULT 0,
  stock INTEGER NOT NULL DEFAULT 0 CHECK (stock >= 0),
  stock_note TEXT,
  short_subtitle TEXT,
  description TEXT NOT NULL,
  highlights JSONB NOT NULL DEFAULT '[]'::jsonb,
  image_url TEXT NOT NULL,
  gallery JSONB NOT NULL DEFAULT '[]'::jsonb,
  color_variants JSONB NOT NULL DEFAULT '[]'::jsonb,
  layout_variants JSONB,
  specs JSONB NOT NULL DEFAULT '[]'::jsonb,
  is_trending BOOLEAN NOT NULL DEFAULT FALSE,
  is_new_arrival BOOLEAN NOT NULL DEFAULT FALSE,
  is_pre_order BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Product Reviews Table
CREATE TABLE IF NOT EXISTS public.product_reviews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id TEXT NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  author TEXT NOT NULL,
  avatar_initials TEXT NOT NULL,
  rating INTEGER NOT NULL CHECK (rating >= 1 AND rating <= 5),
  variant_purchased TEXT,
  comment TEXT NOT NULL,
  helpful_count INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. Wishlists Table
CREATE TABLE IF NOT EXISTS public.wishlists (
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  product_id TEXT NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, product_id)
);

-- 7. Vouchers Table
CREATE TABLE IF NOT EXISTS public.vouchers (
  id TEXT PRIMARY KEY,
  code TEXT UNIQUE NOT NULL,
  discount INTEGER NOT NULL CHECK (discount > 0),
  min_spend INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  expires_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 8. Orders & Order Items Tables
CREATE TABLE IF NOT EXISTS public.orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id TEXT UNIQUE NOT NULL,
  user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  customer_info JSONB NOT NULL,
  shipping_method_id TEXT NOT NULL,
  shipping_cost INTEGER NOT NULL DEFAULT 0,
  payment_method_id TEXT NOT NULL,
  subtotal INTEGER NOT NULL,
  voucher_code TEXT,
  voucher_discount INTEGER NOT NULL DEFAULT 0,
  service_fee INTEGER NOT NULL DEFAULT 1000,
  grand_total INTEGER NOT NULL,
  status public.order_status NOT NULL DEFAULT 'paid',
  tracking_number TEXT,
  estimated_arrival TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.order_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_uuid UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  product_id TEXT NOT NULL REFERENCES public.products(id),
  slug TEXT NOT NULL,
  title TEXT NOT NULL,
  category_label TEXT NOT NULL,
  variant_label TEXT NOT NULL,
  layout_label TEXT,
  unit_price INTEGER NOT NULL,
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  image_url TEXT NOT NULL
);

-- 9. Indexes for Performance
CREATE INDEX IF NOT EXISTS idx_products_category_slug ON public.products(category_slug);
CREATE INDEX IF NOT EXISTS idx_products_slug ON public.products(slug);
CREATE INDEX IF NOT EXISTS idx_orders_user_id ON public.orders(user_id);
CREATE INDEX IF NOT EXISTS idx_orders_order_id ON public.orders(order_id);
CREATE INDEX IF NOT EXISTS idx_order_items_order_uuid ON public.order_items(order_uuid);
CREATE INDEX IF NOT EXISTS idx_product_reviews_product_id ON public.product_reviews(product_id);

-- 10. Helper Functions & Triggers
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE id = auth.uid() AND role = 'admin'
  );
$$;

CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_profiles_updated_at ON public.profiles;
CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS trg_products_updated_at ON public.products;
CREATE TRIGGER trg_products_updated_at
  BEFORE UPDATE ON public.products
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

DROP TRIGGER IF EXISTS trg_orders_updated_at ON public.orders;
CREATE TRIGGER trg_orders_updated_at
  BEFORE UPDATE ON public.orders
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- Auto-create profile when a new auth user signs up
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name, phone, role, points, tier)
  VALUES (
    NEW.id,
    LOWER(NEW.email),
    COALESCE(NEW.raw_user_meta_data->>'full_name', SPLIT_PART(NEW.email, '@', 1)),
    NEW.raw_user_meta_data->>'phone',
    'customer',
    100,
    'Member Reguler'
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- 11. Atomic Server-Side Order Creation RPC (Prevents Price Spoofing & Race Conditions)
CREATE OR REPLACE FUNCTION public.create_order_secure(
  p_customer_info JSONB,
  p_items JSONB,
  p_shipping_method_id TEXT,
  p_shipping_cost INTEGER,
  p_payment_method_id TEXT,
  p_voucher_code TEXT DEFAULT NULL
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_item JSONB;
  v_product RECORD;
  v_subtotal INTEGER := 0;
  v_voucher RECORD;
  v_voucher_discount INTEGER := 0;
  v_clean_voucher TEXT := '';
  v_service_fee INTEGER := 1000;
  v_grand_total INTEGER;
  v_order_uuid UUID;
  v_order_id TEXT;
  v_tracking_number TEXT;
  v_eta_days INTEGER;
  v_estimated_arrival TEXT;
  v_user_id UUID := auth.uid();
  v_qty INTEGER;
  v_verified_items JSONB := '[]'::jsonb;
BEGIN
  IF p_items IS NULL OR jsonb_array_length(p_items) = 0 THEN
    RAISE EXCEPTION 'Pesanan harus berisi minimal 1 item';
  END IF;

  -- 1. Verify products, lock stock rows, and compute authentic subtotal
  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items)
  LOOP
    v_qty := COALESCE((v_item->>'quantity')::INTEGER, 1);
    IF v_qty <= 0 THEN
      RAISE EXCEPTION 'Jumlah item harus minimal 1';
    END IF;

    SELECT * INTO v_product
    FROM public.products
    WHERE id = (v_item->>'productId')
    FOR UPDATE;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Produk % tidak ditemukan', (v_item->>'productId');
    END IF;

    IF v_product.stock < v_qty THEN
      RAISE EXCEPTION 'Stok untuk "%" tidak mencukupi (sisa % pcs)', v_product.short_title, v_product.stock;
    END IF;

    v_subtotal := v_subtotal + (v_product.price * v_qty);

    UPDATE public.products
    SET stock = stock - v_qty,
        sold_count = sold_count + v_qty
    WHERE id = v_product.id;

    v_verified_items := v_verified_items || jsonb_build_object(
      'productId', v_product.id,
      'slug', v_product.slug,
      'title', v_product.short_title,
      'categoryLabel', v_product.category_label,
      'variantLabel', COALESCE(v_item->>'variantLabel', 'Standard'),
      'layoutLabel', v_item->>'layoutLabel',
      'price', v_product.price,
      'quantity', v_qty,
      'imageUrl', v_product.image_url
    );
  END LOOP;

  -- 2. Validate voucher server-side
  IF p_voucher_code IS NOT NULL AND TRIM(p_voucher_code) <> '' THEN
    SELECT * INTO v_voucher
    FROM public.vouchers
    WHERE code = UPPER(TRIM(p_voucher_code))
      AND is_active = TRUE
      AND (expires_at IS NULL OR expires_at > NOW());

    IF FOUND AND (v_voucher.min_spend = 0 OR v_subtotal >= v_voucher.min_spend) THEN
      v_voucher_discount := v_voucher.discount;
      v_clean_voucher := v_voucher.code;
    END IF;
  END IF;

  v_grand_total := GREATEST(0, v_subtotal - v_voucher_discount + COALESCE(p_shipping_cost, 12000) + v_service_fee);

  -- 3. Generate Order ID, Tracking Number, and ETA
  v_order_id := '#MS-' || TO_CHAR(NOW() AT TIME ZONE 'Asia/Jakarta', 'YYYYMMDD') || '-' || (FLOOR(RANDOM() * 9000 + 1000))::INTEGER::TEXT;
  v_tracking_number := 'JP' || (FLOOR(RANDOM() * 9000000000 + 1000000000))::BIGINT::TEXT;

  IF p_shipping_method_id ILIKE '%instant%' THEN
    v_eta_days := 1;
  ELSIF p_shipping_method_id ILIKE '%express%' THEN
    v_eta_days := 2;
  ELSE
    v_eta_days := 3;
  END IF;
  v_estimated_arrival := TO_CHAR((NOW() AT TIME ZONE 'Asia/Jakarta') + (v_eta_days || ' days')::INTERVAL, 'DD Month YYYY');

  -- 4. Insert Order
  INSERT INTO public.orders (
    order_id, user_id, customer_info, shipping_method_id, shipping_cost,
    payment_method_id, subtotal, voucher_code, voucher_discount, service_fee,
    grand_total, status, tracking_number, estimated_arrival
  ) VALUES (
    v_order_id, v_user_id, p_customer_info, p_shipping_method_id, COALESCE(p_shipping_cost, 12000),
    p_payment_method_id, v_subtotal, v_clean_voucher, v_voucher_discount, v_service_fee,
    v_grand_total, 'paid', v_tracking_number, v_estimated_arrival
  )
  RETURNING id INTO v_order_uuid;

  -- 5. Insert Relational Order Items
  FOR v_item IN SELECT * FROM jsonb_array_elements(v_verified_items)
  LOOP
    INSERT INTO public.order_items (
      order_uuid, product_id, slug, title, category_label,
      variant_label, layout_label, unit_price, quantity, image_url
    ) VALUES (
      v_order_uuid,
      v_item->>'productId',
      v_item->>'slug',
      v_item->>'title',
      v_item->>'categoryLabel',
      v_item->>'variantLabel',
      v_item->>'layoutLabel',
      (v_item->>'price')::INTEGER,
      (v_item->>'quantity')::INTEGER,
      v_item->>'imageUrl'
    );
  END LOOP;

  -- 6. Award loyalty points if user is logged in
  IF v_user_id IS NOT NULL THEN
    UPDATE public.profiles
    SET points = points + (v_subtotal / 1000)
    WHERE id = v_user_id;
  END IF;

  RETURN jsonb_build_object(
    'id', v_order_uuid,
    'orderId', v_order_id,
    'trackingNumber', v_tracking_number,
    'estimatedArrival', v_estimated_arrival,
    'customer', p_customer_info,
    'shippingMethodId', p_shipping_method_id,
    'paymentMethodId', p_payment_method_id,
    'items', v_verified_items,
    'subtotal', v_subtotal,
    'voucherCode', v_clean_voucher,
    'voucherDiscount', v_voucher_discount,
    'shippingCost', COALESCE(p_shipping_cost, 12000),
    'serviceFee', v_service_fee,
    'grandTotal', v_grand_total,
    'status', 'paid',
    'createdAt', TO_CHAR(NOW() AT TIME ZONE 'Asia/Jakarta', 'DD Month YYYY, HH24:MI') || ' WIB'
  );
END;
$$;

-- 12. Row Level Security (RLS) Policies
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wishlists ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.vouchers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;

-- Profiles Policies
DROP POLICY IF EXISTS "Users can view own profile or admin can view all" ON public.profiles;
CREATE POLICY "Users can view own profile or admin can view all"
  ON public.profiles FOR SELECT
  USING (auth.uid() = id OR public.is_admin());

DROP POLICY IF EXISTS "Users can update own profile (non-role)" ON public.profiles;
CREATE POLICY "Users can update own profile (non-role)"
  ON public.profiles FOR UPDATE
  USING (auth.uid() = id OR public.is_admin())
  WITH CHECK (
    public.is_admin()
    OR (auth.uid() = id AND role = (SELECT p.role FROM public.profiles p WHERE p.id = auth.uid()))
  );

-- Categories Policies (Public read, Admin write)
DROP POLICY IF EXISTS "Public can view categories" ON public.categories;
CREATE POLICY "Public can view categories"
  ON public.categories FOR SELECT USING (TRUE);

DROP POLICY IF EXISTS "Admins can manage categories" ON public.categories;
CREATE POLICY "Admins can manage categories"
  ON public.categories FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Products Policies (Public read, Admin write)
DROP POLICY IF EXISTS "Public can view products" ON public.products;
CREATE POLICY "Public can view products"
  ON public.products FOR SELECT USING (TRUE);

DROP POLICY IF EXISTS "Admins can manage products" ON public.products;
CREATE POLICY "Admins can manage products"
  ON public.products FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Product Reviews Policies
DROP POLICY IF EXISTS "Public can view reviews" ON public.product_reviews;
CREATE POLICY "Public can view reviews"
  ON public.product_reviews FOR SELECT USING (TRUE);

DROP POLICY IF EXISTS "Authenticated users can add reviews" ON public.product_reviews;
CREATE POLICY "Authenticated users can add reviews"
  ON public.product_reviews FOR INSERT
  WITH CHECK (auth.uid() = user_id);

-- Wishlists Policies
DROP POLICY IF EXISTS "Users manage own wishlists" ON public.wishlists;
CREATE POLICY "Users manage own wishlists"
  ON public.wishlists FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Vouchers Policies
DROP POLICY IF EXISTS "Public can view active vouchers" ON public.vouchers;
CREATE POLICY "Public can view active vouchers"
  ON public.vouchers FOR SELECT USING (is_active = TRUE OR public.is_admin());

DROP POLICY IF EXISTS "Admins can manage vouchers" ON public.vouchers;
CREATE POLICY "Admins can manage vouchers"
  ON public.vouchers FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Orders Policies
DROP POLICY IF EXISTS "Users can view own orders or admin views all" ON public.orders;
CREATE POLICY "Users can view own orders or admin views all"
  ON public.orders FOR SELECT
  USING (auth.uid() = user_id OR public.is_admin());

DROP POLICY IF EXISTS "Admins can update orders" ON public.orders;
CREATE POLICY "Admins can update orders"
  ON public.orders FOR UPDATE
  USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Order Items Policies
DROP POLICY IF EXISTS "Users can view own order items or admin views all" ON public.order_items;
CREATE POLICY "Users can view own order items or admin views all"
  ON public.order_items FOR SELECT
  USING (
    public.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.orders o
      WHERE o.id = order_uuid AND o.user_id = auth.uid()
    )
  );

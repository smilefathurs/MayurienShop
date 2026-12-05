-- ============================================================================
-- Migration 002: Add Product Status (published, draft, trash)
-- ============================================================================

ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'published'
  CHECK (status IN ('published', 'draft', 'trash'));

CREATE INDEX IF NOT EXISTS idx_products_status ON public.products(status);

-- Update RLS policy so buyers only see 'published' products, while admins see all
DROP POLICY IF EXISTS "Public can view products" ON public.products;
CREATE POLICY "Public can view products"
  ON public.products FOR SELECT
  USING (status = 'published' OR public.is_admin());

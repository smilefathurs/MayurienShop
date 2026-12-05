import type { Metadata } from 'next';
import { ProductDetailPage } from '@/components/ProductDetailPage';
import { PRODUCTS } from '@/data/products';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const product = PRODUCTS.find((p) => p.slug === slug) || PRODUCTS[0];
  return {
    title: `${product.shortTitle} — MayurienShop`,
    description: product.description,
    openGraph: {
      title: `${product.shortTitle} — MayurienShop`,
      description: product.description,
      images: product.imageUrl ? [product.imageUrl] : [],
    },
  };
}

export default async function ProductDetail({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  return <ProductDetailPage slug={slug} />;
}

import bcrypt from 'bcryptjs';
import { db, initDatabase } from './db';
import { PRODUCTS, CATEGORIES } from '../data/products';

const globalForSeed = globalThis as unknown as {
  mayurienSeeded?: boolean;
};

export function ensureSeeded() {
  if (globalForSeed.mayurienSeeded) return;
  initDatabase();

  const catCountRow = db.prepare('SELECT COUNT(*) as count FROM categories').get() as { count: number };
  if (catCountRow.count === 0) {
    const insertCat = db.prepare(`
      INSERT INTO categories (slug, title, catalog_label, subtitle, image_url, accent_bg, hover_text)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);

    for (const cat of CATEGORIES) {
      insertCat.run(
        cat.slug,
        cat.title,
        cat.catalogLabel,
        cat.subtitle,
        cat.imageUrl,
        cat.accentBg,
        cat.hoverText
      );
    }
  }

  const prodCountRow = db.prepare('SELECT COUNT(*) as count FROM products').get() as { count: number };
  if (prodCountRow.count === 0) {
    const insertProd = db.prepare(`
      INSERT INTO products (
        id, slug, title, short_title, category_slug, category_label,
        badge_text, badge_style, second_badge_text, price, compare_at_price,
        rating, review_count, sold_count, stock, stock_note, short_subtitle,
        description, highlights, image_url, gallery, color_variants, layout_variants,
        specs, is_trending, is_new_arrival, is_pre_order
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    for (const p of PRODUCTS) {
      insertProd.run(
        p.id,
        p.slug,
        p.title,
        p.shortTitle,
        p.categorySlug,
        p.categoryLabel,
        p.badgeText || null,
        p.badgeStyle || null,
        p.secondBadgeText || null,
        p.price,
        p.compareAtPrice || null,
        p.rating,
        p.reviewCount,
        p.soldCount,
        p.stock,
        p.stockNote || null,
        p.shortSubtitle,
        p.description,
        JSON.stringify(p.highlights),
        p.imageUrl,
        JSON.stringify(p.gallery),
        JSON.stringify(p.colorVariants),
        p.layoutVariants ? JSON.stringify(p.layoutVariants) : null,
        JSON.stringify(p.specs),
        p.isTrending ? 1 : 0,
        p.isNewArrival ? 1 : 0,
        p.isPreOrder ? 1 : 0
      );
    }
  }

  const voucherCountRow = db.prepare('SELECT COUNT(*) as count FROM vouchers').get() as { count: number };
  if (voucherCountRow.count === 0) {
    const insertVoucher = db.prepare(`
      INSERT INTO vouchers (id, code, discount, min_spend, is_active)
      VALUES (?, ?, ?, ?, 1)
    `);

    insertVoucher.run('vouch-1', 'GEMAS15', 15000, 50000);
    insertVoucher.run('vouch-2', 'GEMAS', 12000, 0);
    insertVoucher.run('vouch-3', 'MAYURIEN', 15000, 100000);
    insertVoucher.run('vouch-4', 'WELCOME10', 10000, 30000);
  }

  const userCountRow = db.prepare('SELECT COUNT(*) as count FROM users').get() as { count: number };
  if (userCountRow.count === 0) {
    const insertUser = db.prepare(`
      INSERT INTO users (id, email, password_hash, full_name, phone, role, points, tier)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const customerHash = bcrypt.hashSync('mayurien123', 10);
    insertUser.run(
      'usr-demo-1',
      'nadia@mayurien.id',
      customerHash,
      'Nadia Putri',
      '0812-3456-7890',
      'customer',
      1250,
      'VIP Member'
    );

    const adminHash = bcrypt.hashSync('admin123', 10);
    insertUser.run(
      'usr-admin-1',
      'admin@mayurien.id',
      adminHash,
      'Admin Min-Mayu',
      '0811-9876-5432',
      'admin',
      9999,
      'Super Admin'
    );
  }

  globalForSeed.mayurienSeeded = true;
}

import { DatabaseSync } from 'node:sqlite';
import path from 'node:path';
import fs from 'node:fs';

const globalForDb = globalThis as unknown as {
  mayurienDb?: DatabaseSync;
  mayurienDbInitialized?: boolean;
};

function createDb(): DatabaseSync {
  const dataDir = path.resolve(process.cwd(), 'data');
  if (!fs.existsSync(dataDir)) {
    fs.mkdirSync(dataDir, { recursive: true });
  }
  const dbPath = path.join(dataDir, 'mayurien.db');
  const instance = new DatabaseSync(dbPath);
  instance.exec('PRAGMA foreign_keys = ON;');
  return instance;
}

export const db: DatabaseSync = globalForDb.mayurienDb ?? createDb();
if (!globalForDb.mayurienDb) {
  globalForDb.mayurienDb = db;
}

export function initDatabase() {
  if (globalForDb.mayurienDbInitialized) return;

  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      full_name TEXT NOT NULL,
      phone TEXT,
      role TEXT DEFAULT 'customer',
      points INTEGER DEFAULT 100,
      tier TEXT DEFAULT 'VIP Member',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS categories (
      slug TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      catalog_label TEXT NOT NULL,
      subtitle TEXT,
      image_url TEXT,
      accent_bg TEXT,
      hover_text TEXT
    );

    CREATE TABLE IF NOT EXISTS products (
      id TEXT PRIMARY KEY,
      slug TEXT UNIQUE NOT NULL,
      title TEXT NOT NULL,
      short_title TEXT NOT NULL,
      category_slug TEXT NOT NULL,
      category_label TEXT NOT NULL,
      badge_text TEXT,
      badge_style TEXT,
      second_badge_text TEXT,
      price INTEGER NOT NULL,
      compare_at_price INTEGER,
      rating REAL DEFAULT 5.0,
      review_count INTEGER DEFAULT 0,
      sold_count INTEGER DEFAULT 0,
      stock INTEGER DEFAULT 10,
      stock_note TEXT,
      short_subtitle TEXT,
      description TEXT NOT NULL,
      highlights TEXT NOT NULL,
      image_url TEXT NOT NULL,
      gallery TEXT NOT NULL,
      color_variants TEXT NOT NULL,
      layout_variants TEXT,
      specs TEXT NOT NULL,
      is_trending INTEGER DEFAULT 0,
      is_new_arrival INTEGER DEFAULT 0,
      is_pre_order INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (category_slug) REFERENCES categories (slug)
    );

    CREATE TABLE IF NOT EXISTS vouchers (
      id TEXT PRIMARY KEY,
      code TEXT UNIQUE NOT NULL,
      discount INTEGER NOT NULL,
      min_spend INTEGER DEFAULT 0,
      is_active INTEGER DEFAULT 1,
      expires_at DATETIME
    );

    CREATE TABLE IF NOT EXISTS orders (
      id TEXT PRIMARY KEY,
      order_id TEXT UNIQUE NOT NULL,
      user_id TEXT,
      customer_info TEXT NOT NULL,
      items TEXT NOT NULL,
      shipping_method_id TEXT NOT NULL,
      shipping_cost INTEGER NOT NULL,
      payment_method_id TEXT NOT NULL,
      subtotal INTEGER NOT NULL,
      voucher_code TEXT,
      voucher_discount INTEGER DEFAULT 0,
      service_fee INTEGER DEFAULT 1000,
      grand_total INTEGER NOT NULL,
      status TEXT DEFAULT 'pending_payment',
      tracking_number TEXT,
      estimated_arrival TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users (id)
    );
  `);

  globalForDb.mayurienDbInitialized = true;
}

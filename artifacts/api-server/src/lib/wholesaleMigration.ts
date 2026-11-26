export const wholesaleMigration = `
CREATE TABLE IF NOT EXISTS shop_wholesale_settings (
 id INTEGER PRIMARY KEY DEFAULT 1 CHECK (id=1), config JSONB NOT NULL DEFAULT '{}', version INTEGER NOT NULL DEFAULT 1
);
INSERT INTO shop_wholesale_settings(id) VALUES(1) ON CONFLICT DO NOTHING;
CREATE TABLE IF NOT EXISTS shop_wholesale_orders (
 id TEXT PRIMARY KEY,
 unified_order_id INTEGER NOT NULL UNIQUE REFERENCES orders(id),
 customer_id INTEGER REFERENCES customers(id),
 stripe_customer_id TEXT, reference TEXT NOT NULL UNIQUE,
 token_hash TEXT NOT NULL UNIQUE, session_id TEXT UNIQUE, payment_intent_id TEXT UNIQUE, refund_id TEXT UNIQUE,
 invoice_url TEXT, status TEXT NOT NULL DEFAULT 'pending', snapshot JSONB NOT NULL,
 expires_at TIMESTAMPTZ NOT NULL, recipient_name TEXT, signature_path TEXT,
 history JSONB NOT NULL DEFAULT '[]', version INTEGER NOT NULL DEFAULT 1, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS shop_wholesale_mail (
 id SERIAL PRIMARY KEY, order_id TEXT NOT NULL REFERENCES shop_wholesale_orders(id), status TEXT NOT NULL,
 state TEXT NOT NULL DEFAULT 'pending', attempts INTEGER NOT NULL DEFAULT 0,
 next_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), last_error TEXT
);
CREATE UNIQUE INDEX IF NOT EXISTS shop_wholesale_mail_order_status ON shop_wholesale_mail(order_id,status);
`;

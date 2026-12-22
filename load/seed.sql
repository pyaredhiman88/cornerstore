-- A shop that has been busy for two years: 20,000 products, 50,000 customers, 500,000 orders.
\set ON_ERROR_STOP on
SET client_min_messages = warning;
CREATE EXTENSION IF NOT EXISTS pg_stat_statements;
CREATE EXTENSION IF NOT EXISTS pgcrypto;
SELECT setseed(0.42);
TRUNCATE users, products, categories, orders, events, event_days RESTART IDENTITY CASCADE;

INSERT INTO categories (name, slug)
SELECT n, lower(n) FROM unnest(ARRAY['Bags','Lighting','Drinkware','Stationery','Garden','Textiles','Audio','Frames']) n;

INSERT INTO products (name, slug, description, price_cents, on_sale, stock, category_id, created_at)
SELECT a || ' ' || b || ' ' || i, lower(a || '-' || b || '-' || i), 'A ' || lower(a) || ' ' || lower(b) || ' for every day.',
       500 + (random() * 15000)::int, random() < 0.1, 1000000, 1 + i % 8, now() - random() * interval '730 days'
FROM (SELECT i, (ARRAY['Canvas','Travel','Desk','Garden','Kitchen','Studio','Classic','Compact'])[1 + (random() * 7)::int] a,
             (ARRAY['Tote','Lamp','Bottle','Notebook','Planter','Cushion','Speaker','Frame'])[1 + i % 8] b
      FROM generate_series(1, 20000) i) s;

-- one password for every practice customer: sunshine1
INSERT INTO users (email, name, password_hash, email_verified_at)
SELECT 'customer' || i || '@shop.example', 'Customer ' || i, h, now()
FROM generate_series(1, 50000) i, (SELECT crypt('sunshine1', gen_salt('bf', 12)) h) p;
-- and one admin, for the dashboard in the load test (Section 26): admin@shop.example, the same password
INSERT INTO users (email, name, password_hash, email_verified_at, role)
SELECT 'admin@shop.example', 'Ada Admin', password_hash, now(), 'admin' FROM users WHERE email = 'customer1@shop.example';

INSERT INTO orders (user_id, status, total_cents, created_at)
SELECT 1 + (random() * 49999)::int, (ARRAY['paid','shipped','delivered','delivered','delivered','cancelled'])[1 + (random() * 5)::int],
       0, now() - random() * interval '730 days'
FROM generate_series(1, 500000);

INSERT INTO order_items (order_id, product_id, quantity, unit_price_cents, product_name)
SELECT o.id, p.id, o.q, p.price_cents, p.name
FROM (SELECT DISTINCT ON (o.id, pid) o.id, pid, q FROM orders o,
        LATERAL (SELECT 1 + (random() * 19999 + o.id * 0)::int pid, 1 + (random() * 2)::int q FROM generate_series(1, 3)) x) o
JOIN products p ON p.id = o.pid;

UPDATE orders o SET total_cents = s.t
FROM (SELECT order_id, sum(quantity * unit_price_cents) t FROM order_items GROUP BY 1) s WHERE s.order_id = o.id;

INSERT INTO reviews (product_id, user_id, rating, body, created_at)
SELECT 1 + (random() * 19999)::int, 1 + (random() * 49999)::int, 1 + (random() * 4)::int, 'Works well, and it looks good too.',
       now() - random() * interval '730 days'
FROM generate_series(1, 100000) ON CONFLICT DO NOTHING;

-- what shoppers did in the last 92 days: about 40,000 events a day
INSERT INTO events (kind, page, product_id, device, source, visitor, at)
SELECT (ARRAY['page_view','page_view','page_view','product_view','product_view','add_to_cart','checkout_started'])[1 + (random() * 6)::int],
       '/products', 1 + (random() * 19999)::int, CASE WHEN random() < .6 THEN 'phone' ELSE 'desktop' END, NULL,
       substr(md5((random() * 30000)::int::text), 1, 16), now() - random() * interval '92 days'
FROM generate_series(1, 3700000);

VACUUM ANALYZE;

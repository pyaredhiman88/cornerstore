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

-- A shelf written by hand, with real words in it: what 26.7's searches are tried on
INSERT INTO products (name, slug, description, price_cents, on_sale, stock, category_id, created_at)
SELECT name, lower(replace(name, ' ', '-')), description, price, false, stock, (SELECT id FROM categories WHERE slug = cat), now() - interval '30 days'
FROM (VALUES
    ('Blue Coffee Mug', 'A stoneware mug with a deep blue glaze. Holds a large coffee.', 1800, 40, 'drinkware'),
    ('Speckled Tea Mug', 'Stoneware with a speckled cream glaze, for tea or coffee.', 1600, 25, 'drinkware'),
    ('Enamel Camping Mug', 'Light enamel steel mug that survives a drop. Good for travel and camping.', 1200, 60, 'drinkware'),
    ('Glass Espresso Cup', 'Double walled glass keeps an espresso hot and your fingers cool.', 1400, 30, 'drinkware'),
    ('Tall Latte Mug', 'A tall porcelain mug for lattes, with a wide handle.', 1700, 0, 'drinkware'),
    ('Travel Coffee Cup', 'Leak proof lid, keeps coffee hot for four hours.', 2400, 80, 'drinkware'),
    ('Kids Cocoa Mug', 'A small melamine mug for hot chocolate. Hard to break.', 900, 45, 'drinkware'),
    ('Stoneware Cereal Bowl', 'A wide bowl, hand glazed stoneware, safe in the dishwasher.', 2200, 20, 'drinkware'),
    ('Linen Tea Towel', 'Soft linen towel printed with a row of coffee mugs.', 1100, 70, 'textiles'),
    ('Wool Throw Blanket', 'A heavy wool blanket in forest green, for the sofa.', 6400, 12, 'textiles'),
    ('Cotton Tote Bag', 'A strong cotton bag for the market, with long handles.', 1500, 90, 'bags'),
    ('Leather Laptop Bag', 'Full grain leather bag with a padded sleeve for a laptop.', 12900, 8, 'bags'),
    ('Brass Desk Lamp', 'A brass lamp with a warm bulb and a heavy base.', 8900, 15, 'lighting'),
    ('Paper Pendant Light', 'A round paper shade that softens the light over a table.', 4200, 18, 'lighting'),
    ('Dotted Journal', 'A5 notebook, dotted pages, lies flat when open.', 1900, 55, 'stationery'),
    ('Fountain Pen', 'A steel nib fountain pen with a blue ink cartridge.', 3500, 22, 'stationery'),
    ('Terracotta Herb Pot', 'Unglazed terracotta planter for basil and mint on a kitchen sill.', 1300, 65, 'garden'),
    ('Watering Can', 'A small galvanised watering can with a long spout.', 2700, 14, 'garden'),
    ('Wireless Speaker', 'A small speaker with deep sound and a twelve hour battery.', 7900, 10, 'audio'),
    ('Oak Picture Frame', 'Solid oak frame for an A4 print, with real glass.', 3200, 26, 'frames')
) AS shelf(name, description, price, stock, cat);

-- pictures for the practice products: the store's own few, by what the product is; a plain placeholder for the rest
UPDATE products SET image = CASE
        WHEN name ~* '(mug|cup)' THEN '/images/mug.jpg'
        WHEN name ~* 'lamp|light' THEN '/images/lamp.jpg'
        WHEN name ~* '(tote|bag)' THEN '/images/backpack.jpg'
        WHEN name ~* 'speaker' THEN '/images/headphones.jpg'
        ELSE '/images/placeholder.svg' END,
    image_alt = name;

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

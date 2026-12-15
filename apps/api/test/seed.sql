-- The test shop: small and fixed, so every number in a test is known. Every password is sunshine1.
INSERT INTO categories (id, name, slug) VALUES (1, 'Tech', 'tech'), (2, 'Home', 'home'), (3, 'Travel', 'travel');

INSERT INTO products (id, name, slug, description, price_cents, on_sale, stock, image, image_alt, category_id) VALUES
  (1, 'Laptop', 'laptop', 'A light laptop.', 120000, false, 4, '/images/laptop.jpg', 'Silver laptop, open, on a dark desk', 1),
  (2, 'Headphones', 'headphones', 'Over-ear headphones.', 8900, false, 12, '/images/headphones.jpg', 'Black over-ear headphones lying on a wooden table', 1),
  (3, 'Backpack', 'backpack', 'A roomy backpack.', 4500, true, 10, '/images/backpack.jpg', 'Green canvas backpack with leather straps', 3),
  (4, 'Desk Lamp', 'desk-lamp', 'A warm desk lamp.', 3500, false, 9, '/images/lamp.jpg', 'Brass table lamp with a cream shade beside old books', 2),
  (5, 'Coffee Mug', 'coffee-mug', 'A big mug.', 1200, false, 30, '/images/mug.jpg', 'Hand-glazed blue and brown pottery mug', 2),
  (6, 'Sneakers', 'sneakers', 'Everyday sneakers.', 7000, false, 1, '/images/sneakers.jpg', 'White high-top canvas sneakers with red and yellow stripes', 3);

INSERT INTO users (id, email, name, password_hash, role, email_verified_at) VALUES
  (1, 'maya@example.com', 'Maya Patel', '$2b$10$aJFMBczjEOJJ3vBTSLyuDuWBCuudnQEqFlSvO3C7Revms2TEd4Ieu', 'customer', now()),
  (2, 'sam@example.com', 'Sam Lee', '$2b$10$aJFMBczjEOJJ3vBTSLyuDuWBCuudnQEqFlSvO3C7Revms2TEd4Ieu', 'customer', now()),
  (3, 'admin@cornerstore.example', 'Store Admin', '$2b$10$aJFMBczjEOJJ3vBTSLyuDuWBCuudnQEqFlSvO3C7Revms2TEd4Ieu', 'admin', now());

INSERT INTO addresses (id, user_id, full_name, line1, city, postcode, country, is_default) VALUES
  (1, 1, 'Maya Patel', '12 Market Street', 'Bristol', 'BS1 4DJ', 'GB', true),
  (2, 2, 'Sam Lee', '3 Harbour Road', 'Leeds', 'LS1 2AB', 'GB', true);

-- Maya: one pending order (a backpack) and one paid order. Sam: one pending order.
INSERT INTO orders (id, user_id, status, total_cents, ship_name, ship_line1, ship_city, ship_postcode, ship_country) VALUES
  (1, 1, 'pending', 5000, 'Maya Patel', '12 Market Street', 'Bristol', 'BS1 4DJ', 'GB'),
  (2, 1, 'paid', 6900, 'Maya Patel', '12 Market Street', 'Bristol', 'BS1 4DJ', 'GB'),
  (3, 2, 'pending', 1700, 'Sam Lee', '3 Harbour Road', 'Leeds', 'LS1 2AB', 'GB');
INSERT INTO order_items (order_id, product_id, quantity, unit_price_cents, product_name) VALUES
  (1, 3, 1, 4500, 'Backpack'),
  (2, 5, 2, 1200, 'Coffee Mug'), (2, 3, 1, 4500, 'Backpack'),
  (3, 5, 1, 1200, 'Coffee Mug');
-- Maya's pending order has been sent to Stripe once, so a webhook can find it
INSERT INTO payments (order_id, provider_id, amount_cents, currency) VALUES (1, 'cs_test_maya_order_1', 5000, 'usd');

INSERT INTO discount_codes (code, percent, expires_at) VALUES ('WELCOME10', 10, NULL), ('OLD20', 20, now() - interval '1 day');

-- the next ids after the fixed ones
SELECT setval(pg_get_serial_sequence('categories', 'id'), 3), setval(pg_get_serial_sequence('products', 'id'), 6),
       setval(pg_get_serial_sequence('users', 'id'), 3), setval(pg_get_serial_sequence('addresses', 'id'), 2),
       setval(pg_get_serial_sequence('orders', 'id'), 3);

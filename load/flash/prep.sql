-- The flash sale, set up before noon (practice data only). Run again to reset between runs:
--   psql ... -f load/flash/prep.sql
-- One hundred of a limited mug. Customers 1 to 5,000 have it in their cart, 5,001 to 5,100 a tote bag (the bystanders).
-- Everyone has an address.
BEGIN;
-- the last run's orders for the mug, and their stock movements, go
DELETE FROM stock_movements WHERE product_id = (SELECT id FROM products WHERE slug = 'lantern-festival-mug');
DELETE FROM orders WHERE id IN (SELECT order_id FROM order_items WHERE product_id = (SELECT id FROM products WHERE slug = 'lantern-festival-mug'));
DELETE FROM orders WHERE user_id BETWEEN (SELECT min(id) FROM users WHERE email = 'customer5001@shop.example')
                                     AND (SELECT min(id) FROM users WHERE email = 'customer5100@shop.example')
                   AND created_at > now() - interval '1 day';

INSERT INTO products (name, slug, description, price_cents, stock, category_id, image, image_alt, is_active, tax_code)
VALUES ('Lantern Festival Mug', 'lantern-festival-mug', 'A limited run of one hundred, glazed by hand.', 2400, 100, 3,
        '/images/mug.jpg', 'A deep blue mug with a painted paper lantern', true, 'txcd_99999999')
ON CONFLICT (slug) DO UPDATE SET stock = 100, is_active = true;

INSERT INTO addresses (user_id, full_name, line1, city, postcode, country, is_default)
SELECT u.id, u.name, (u.id % 200 + 1) || ' Mill Lane', 'Leeds', 'LS1 4AB', 'GB', true
FROM users u
WHERE u.email ~ '^customer[0-9]+@shop\.example$' AND substring(u.email from '[0-9]+')::int <= 5100
  AND NOT EXISTS (SELECT 1 FROM addresses a WHERE a.user_id = u.id);

DELETE FROM cart_items WHERE user_id IN (SELECT id FROM users WHERE email ~ '^customer[0-9]+@shop\.example$' AND substring(email from '[0-9]+')::int <= 5100);
INSERT INTO cart_items (user_id, product_id, quantity)
SELECT u.id, CASE WHEN substring(u.email from '[0-9]+')::int <= 5000
                  THEN (SELECT id FROM products WHERE slug = 'lantern-festival-mug')
                  ELSE (SELECT id FROM products WHERE name = 'Garden Tote 16') END, 1
FROM users u WHERE u.email ~ '^customer[0-9]+@shop\.example$' AND substring(u.email from '[0-9]+')::int <= 5100;
COMMIT;
SELECT id, stock FROM products WHERE slug = 'lantern-festival-mug';

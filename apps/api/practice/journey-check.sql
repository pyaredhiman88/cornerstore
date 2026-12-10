-- The whole purchase, for the newest customer
SELECT id, email, left(password_hash, 7) AS hash_starts FROM users ORDER BY id DESC LIMIT 1;
SELECT full_name, city FROM addresses WHERE user_id = (SELECT max(id) FROM users);
SELECT o.id, o.status, o.total_cents, p.status AS payment
    FROM orders o JOIN payments p ON p.order_id = o.id WHERE o.user_id = (SELECT max(id) FROM users);
SELECT product_name, unit_price_cents, quantity FROM order_items WHERE order_id = (SELECT max(id) FROM orders);
SELECT name, stock FROM products WHERE id IN (4, 5) ORDER BY id;
SELECT count(*) AS cart_items FROM cart_items WHERE user_id = (SELECT max(id) FROM users);

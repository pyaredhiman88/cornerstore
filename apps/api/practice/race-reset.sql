-- One pair of sneakers left, and one pair in Maya's cart and in Sam's. Earlier races' orders go.
DELETE FROM orders WHERE id > 4;
UPDATE products SET stock = 1 WHERE id = 6;
DELETE FROM cart_items WHERE user_id IN (SELECT id FROM users WHERE email IN ('maya@example.com', 'sam@example.com'));
INSERT INTO cart_items (user_id, product_id, quantity)
    SELECT id, 6, 1 FROM users WHERE email IN ('maya@example.com', 'sam@example.com');

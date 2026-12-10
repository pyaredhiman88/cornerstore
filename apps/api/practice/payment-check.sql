-- Order 5: its status, its payment, its history, and the webhook events we've handled
SELECT id, status FROM orders WHERE id = 5;
SELECT status, amount_cents FROM payments WHERE order_id = 5;
SELECT from_status, to_status FROM order_events WHERE order_id = 5;
SELECT count(*) AS webhook_events FROM webhook_events;

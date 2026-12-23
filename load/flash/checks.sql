-- After every flash-sale run: the first promise, in numbers. Exactly 100 sold, the stock at 0, nothing anywhere below 0.
--   docker compose -f compose.scale.yaml exec -T db psql -U cornerstore < load/flash/checks.sql
-- "Sold" counts paid and pending orders: an order waiting for its payment still holds its mug.
select 'sold (paid + pending)' as promise, coalesce(sum(oi.quantity), 0) as n
  from order_items oi
  join orders o on o.id = oi.order_id
  join products p on p.id = oi.product_id
 where p.slug = 'lantern-festival-mug' and o.status in ('pending', 'paid')
union all
select 'stock now', stock from products where slug = 'lantern-festival-mug'
union all
select 'products below zero', count(*) from products where stock < 0;

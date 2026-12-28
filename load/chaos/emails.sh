#!/bin/bash
# Experiment five (28.13): two hundred order confirmations queued at once, then counted.
# bash load/chaos/emails.sh queue     Mailpit emptied, 200 paid orders with no confirmation yet, a job for each
# bash load/chaos/emails.sh count     how many the emails table says were sent, how many reached Mailpit, how many twice
DC="docker compose -f compose.scale.yaml"
sql() { $DC exec -T db psql -U cornerstore -d cornerstore -Atc "$1"; }
case $1 in
  queue)
    $DC exec -T api node -e "fetch('http://mailpit:8025/api/v1/messages', { method: 'DELETE' })"
    sql "SELECT id FROM orders o WHERE status = 'paid' AND NOT EXISTS (SELECT 1 FROM emails e WHERE e.order_id = o.id)
         ORDER BY id LIMIT 200" > /tmp/chaos-orders.txt
    $DC exec -T api node -e "import('./src/queues/email.js').then(async ({ enqueueOrderConfirmation }) => {
      for (const id of process.argv[1].split(' ')) await enqueueOrderConfirmation(Number(id)); console.log('queued', process.argv[1].split(' ').length); process.exit(0) })" "$(tr '\n' ' ' < /tmp/chaos-orders.txt | xargs)" ;;
  count)
    IDS=$(paste -sd, /tmp/chaos-orders.txt)
    echo "emails table: $(sql "SELECT count(*) FROM emails WHERE kind = 'order_confirmation' AND status = 'sent' AND order_id IN ($IDS)")"
    echo "Mailpit: $($DC exec -T api node -e "fetch('http://mailpit:8025/api/v1/messages?limit=1').then(r => r.json()).then(j => console.log(j.messages_count))")"
    echo "sent twice: $(sql "SELECT count(*) FROM (SELECT order_id FROM emails WHERE kind = 'order_confirmation' AND order_id IN ($IDS) GROUP BY 1 HAVING count(*) > 1) twice")" ;;
esac

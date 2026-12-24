#!/bin/bash
# Experiment six (28.13): change a product's price as the admin, or read it the way a customer does.
# bash load/chaos/price.sh change 7     raise product 7's price by a dollar
# bash load/chaos/price.sh read 7       the price a customer sees right now
SHOP=${SHOP:-http://localhost:4000}/api/v1; ID=${2:-7}; JAR=$(mktemp)
price() { curl -s -H "X-Forwarded-For: 10.66.2.$((RANDOM % 250))" $SHOP/products/$ID | jq -r '(.price | tostring) as $p | "\(.name): $" + $p[:-2] + "." + $p[-2:]'; }
case $1 in
  change)
    curl -s -o /dev/null -c $JAR -H 'X-Forwarded-For: 10.66.2.1' -H 'Content-Type: application/json' \
      -d '{"email":"admin@shop.example","password":"sunshine1"}' $SHOP/auth/login
    now=$(curl -s -H 'X-Forwarded-For: 10.66.2.2' $SHOP/products/$ID | jq .price)
    curl -s -b $JAR -X PATCH -H 'X-Forwarded-For: 10.66.2.1' -H 'Content-Type: application/json' -d "{\"price\": $((now + 100))}" \
      $SHOP/admin/products/$ID | jq -r --arg was "$now" 'if .price then (.price | tostring) as $p | "changed: \(.name), $" + $was[:-2] + "." + $was[-2:] + " -> $" + $p[:-2] + "." + $p[-2:] else "not changed: \(.error.message)" end' ;;
  read) price ;;
esac
rm -f $JAR

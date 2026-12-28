#!/bin/bash
# Experiment three (28.13): fourteen wrong passwords from one address, each one for a different account. Prints each answer.
# The limit is ten failed attempts per address in fifteen minutes: with its counts reachable, the eleventh is refused (429).
# bash load/chaos/guess.sh
SHOP=${SHOP:-http://localhost:4000}/api/v1
FIRST=$((RANDOM % 9000 + 100))   # different accounts each run, so no account's own brake is reached
for n in $(seq 0 13); do
  curl -s -o /dev/null -w '%{http_code} ' -H 'X-Forwarded-For: 10.66.1.1' -H 'Content-Type: application/json' \
    -d "{\"email\":\"customer$((FIRST + n))@shop.example\",\"password\":\"a wrong guess\"}" $SHOP/auth/login
done
echo

#!/bin/sh
# Smoke test: is the live shop working? Run it after every release.
SITE=${1:-https://129-159-237-191.sslip.io}
HOST=${SITE#https://}
fails=0
pass() { echo "  ok    $1"; }
fail() { echo "  FAIL  $1"; fails=$((fails + 1)); }

# a page or an answer: status 200, and the words we expect in it
check() {
  body=$(curl -s --max-time 15 "$2")
  code=$(curl -s -o /dev/null --max-time 15 -w '%{http_code}' "$2")
  if [ "$code" = 200 ] && echo "$body" | grep -q "$3"; then pass "$1"; else fail "$1 ($code)"; fi
}

echo "Smoke test: $SITE"
check "home page"         "$SITE/"                    "Cornerstore"
check "a product page"    "$SITE/products/desk-lamp"  "Desk Lamp"
check "the shop app"      "$SITE/cart"                'id="root"'
check "API health"        "$SITE/api/healthz"         '"ok":true'
check "products from API" "$SITE/api/v1/products"     '"slug"'

# a photo: status 200 and an image type
type=$(curl -s -o /dev/null --max-time 15 -w '%{http_code} %{content_type}' "$SITE/uploads/check.webp")
[ "$type" = "200 image/webp" ] && pass "a product photo" || fail "a product photo ($type)"

# plain http must send people to https
redirect=$(curl -s -o /dev/null --max-time 15 -w '%{http_code}' "http://$HOST/")
[ "$redirect" = 308 ] && pass "http goes to https" || fail "http goes to https ($redirect)"

# the certificate: when does it run out?
ends=$(echo | openssl s_client -connect "$HOST:443" -servername "$HOST" 2>/dev/null | openssl x509 -noout -enddate | cut -d= -f2)
[ -n "$ends" ] && pass "certificate valid until $ends" || fail "certificate"

echo
if [ "$fails" = 0 ]; then echo "All good."; else echo "$fails failed."; exit 1; fi

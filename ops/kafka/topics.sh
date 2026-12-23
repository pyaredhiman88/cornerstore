#!/bin/sh
# The store's topics, made on purpose with their settings. Safe to run again: --if-not-exists.
# orders: three partitions, keyed by order id; kept forever (retention -1): it is the store's history, and replays need it.
# orders.dlq: events a reader couldn't use, with why. Kept for 30 days: long enough for someone to look.
set -e
K="docker compose -f compose.scale.yaml exec -T kafka /opt/kafka/bin/kafka-topics.sh --bootstrap-server localhost:9092"
$K --create --if-not-exists --topic orders --partitions 3 --config retention.ms=-1
$K --create --if-not-exists --topic orders.dlq --partitions 1 --config retention.ms=2592000000
$K --list

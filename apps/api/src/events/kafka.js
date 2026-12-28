import KafkaJavascript from "@confluentinc/kafka-javascript";
import { config } from "../config.js";

const { Kafka, logLevel } = KafkaJavascript.KafkaJS;

// null when no broker is set: tests, and a laptop running the API alone. Warnings and errors only in the logs
export const kafka = config.KAFKA_BROKERS ? new Kafka({ kafkaJS: { brokers: config.KAFKA_BROKERS.split(","), logLevel: logLevel.WARN } }) : null;

export const TOPIC = "orders";

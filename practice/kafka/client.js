import KafkaJavascript from "@confluentinc/kafka-javascript";
const { Kafka, logLevel } = KafkaJavascript.KafkaJS;

// one client for the practice files: where the broker is (an address, not localhost: the Mac tries IPv6 first),
// and only warnings and errors in the terminal, not every connect and disconnect
export const kafka = new Kafka({ kafkaJS: { brokers: ["127.0.0.1:9092"], logLevel: logLevel.WARN } });

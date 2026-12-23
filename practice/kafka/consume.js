import { kafka } from "./client.js";

const consumer = kafka.consumer({ kafkaJS: { groupId: "practice", fromBeginning: true } });
await consumer.connect();
await consumer.subscribe({ topics: ["orders"] });

await consumer.run({
    eachMessage: async ({ partition, message }) => {
        const event = JSON.parse(message.value.toString());
        console.log(partition, message.offset, message.key.toString(), event.type);
    }
});

process.on("SIGTERM", () => consumer.disconnect().finally(() => process.exit(0)));
process.on("SIGINT", () => consumer.disconnect().finally(() => process.exit(0)));

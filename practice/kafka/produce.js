import { kafka } from "./client.js";

const producer = kafka.producer();
await producer.connect();

const result = await producer.send({
    topic: "orders",
    messages: [{ key: "41", value: JSON.stringify({ type: "order.placed", orderId: 41, totalCents: 2400 }) }]
});
console.log(result);

await producer.disconnect();

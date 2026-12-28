// Bull Board: a page that shows every queue, its jobs, and each failed job's error, with a Retry button.
// It can retry and delete jobs, so it lives behind the admin lock, like every other admin page.
import { createBullBoard } from "@bull-board/api";
import { BullMQAdapter } from "@bull-board/api/bullMQAdapter";
import { ExpressAdapter } from "@bull-board/express";
import { connection } from "./connection.js";
import { queue } from "./queue.js";

export const BOARD_PATH = "/api/v1/admin/queues";

export function queueBoard() {
    if (!connection) return null;
    const serverAdapter = new ExpressAdapter().setBasePath(BOARD_PATH);
    createBullBoard({
        queues: ["email", "images", "maintenance", "payments", "search"].map(name => new BullMQAdapter(queue(name))),
        serverAdapter
    });
    return serverAdapter.getRouter();
}

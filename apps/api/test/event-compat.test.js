import { readdir, readFile } from "node:fs/promises";
import { describe, expect, it } from "vitest";
import { orderEvent } from "../src/events/orderEvents.js";

// Events already in Kafka never change. Today's readers must still understand every saved example from every version:
// a schema change that breaks an old event turns the build red on the pull request, before any reader chokes in production.
const folder = new URL("./fixtures/events/", import.meta.url);
const files = (await readdir(folder)).filter(f => f.endsWith(".json"));

describe("old events still read", () => {
    it.each(files)("%s", async file => {
        const event = JSON.parse(await readFile(new URL(file, folder), "utf8"));
        expect(orderEvent.safeParse(event).error?.issues ?? []).toEqual([]);
    });
});

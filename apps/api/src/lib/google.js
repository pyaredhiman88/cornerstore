import * as client from "openid-client";
import { config } from "../config.js";

let google;

// Google's addresses and signing keys, read once from its discovery document
export async function googleConfig() {
    google ??= await client.discovery(
        new URL("https://accounts.google.com"),
        config.GOOGLE_CLIENT_ID,
        config.GOOGLE_CLIENT_SECRET
    );
    return google;
}

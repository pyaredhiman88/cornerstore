import { initializeApp, cert } from "firebase-admin/app";
import { getMessaging } from "firebase-admin/messaging";
import { config } from "../config.js";

// Our server proves who it is to Firebase with the service account key. No key in .env: sending is switched off.
export const messaging = config.FIREBASE_SERVICE_ACCOUNT
    ? getMessaging(initializeApp({ credential: cert(config.FIREBASE_SERVICE_ACCOUNT) }))
    : null;

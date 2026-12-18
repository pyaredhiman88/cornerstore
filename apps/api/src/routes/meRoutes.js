import express from "express";
import { requireUser } from "../middleware/requireUser.js";
import { findUser, updateProfile, signInMethods, disconnectGoogle } from "../services/authService.js";
import { validate, checkId } from "../middleware/validate.js";
import { profileSchema, newAddressSchema, addressChangesSchema, deviceSchema, notificationsSchema } from "../schemas/meSchemas.js";
import { idSchema } from "../schemas/productSchemas.js";
import { HttpError } from "../lib/HttpError.js";
import * as addresses from "../services/addressService.js";
import * as passkeys from "../services/passkeyService.js";
import * as devices from "../services/deviceService.js";
import { confirmIdentity, exportData, requestDeletion } from "../services/privacyService.js";
import { z } from "zod";
import { COOKIE, cookieOptions } from "../lib/tokens.js";

export const meRouter = express.Router();

meRouter.use(requireUser);
meRouter.param("id", checkId);

// Who am I? The id comes from the token we signed, never from the address or the body
meRouter.get("/", async (req, res) => {
    res.json(await findUser(req.user.id));
});

meRouter.patch("/", validate(profileSchema), async (req, res) => {
    res.json(await updateProfile(req.user.id, req.valid));
});

function addressId(req) {
    const id = idSchema.safeParse(req.params.id);
    if (!id.success) throw new HttpError("Address id must be a number", 400, "INVALID_ID");
    return id.data;
}

meRouter.get("/addresses", async (req, res) => {
    res.json(await addresses.listAddresses(req.user.id));
});

meRouter.post("/addresses", validate(newAddressSchema), async (req, res) => {
    res.status(201).json(await addresses.addAddress(req.user.id, req.valid));
});

meRouter.patch("/addresses/:id", validate(addressChangesSchema), async (req, res) => {
    res.json(await addresses.updateAddress(req.user.id, addressId(req), req.valid));
});

meRouter.delete("/addresses/:id", async (req, res) => {
    await addresses.deleteAddress(req.user.id, addressId(req));
    res.status(204).end();
});

meRouter.get("/security", async (req, res) => {
    res.json(await signInMethods(req.user.id));
});

meRouter.delete("/identities/google", async (req, res) => {
    await disconnectGoogle(req.user.id);
    res.status(204).end();
});

meRouter.get("/passkeys", async (req, res) => {
    res.json(await passkeys.listPasskeys(req.user.id));
});

meRouter.patch("/passkeys/:id", async (req, res) => {
    await passkeys.renamePasskey(req.user.id, req.params.id, String(req.body.name ?? "").slice(0, 40) || "Passkey");
    res.status(204).end();
});

meRouter.delete("/passkeys/:id", async (req, res) => {
    await passkeys.removePasskey(req.user.id, req.params.id);
    res.status(204).end();
});

// This phone's notification address, sent by the app after sign in and whenever it changes
meRouter.post("/devices", validate(deviceSchema), async (req, res) => {
    await devices.saveDevice(req.user.id, req.valid.token, req.valid.platform);
    res.status(204).end();
});

// Signing out on the phone: its notifications stop going to this account
meRouter.delete("/devices/:token", async (req, res) => {
    await devices.removeDevice(req.user.id, req.params.token);
    res.status(204).end();
});

// Order updates and offers: the customer's choice, for every phone they use
meRouter.get("/notifications", async (req, res) => {
    res.json(await devices.getSwitches(req.user.id));
});

meRouter.patch("/notifications", validate(notificationsSchema), async (req, res) => {
    res.json(await devices.setSwitches(req.user.id, req.valid));
});

// Download my data: a fresh check of who's there, then one JSON file
const confirmSchema = z.object({ password: z.string().max(200).optional() });
meRouter.post("/export", validate(confirmSchema), async (req, res) => {
    await confirmIdentity(req.user.id, req.valid.password, req.user.signedInAt);
    res.attachment("cornerstore-my-data.json").json(await exportData(req.user.id));
});

// Delete my account: the same check, then the request. The deletion itself happens after the waiting period.
meRouter.post("/delete-request", validate(confirmSchema), async (req, res) => {
    await confirmIdentity(req.user.id, req.valid.password, req.user.signedInAt);
    await requestDeletion(req.user.id);
    res.clearCookie(COOKIE, { ...cookieOptions, maxAge: undefined }).status(202).json({ ok: true });
});

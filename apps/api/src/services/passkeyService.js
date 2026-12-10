import {
    generateRegistrationOptions,
    verifyRegistrationResponse,
    generateAuthenticationOptions,
    verifyAuthenticationResponse
} from "@simplewebauthn/server";
import { prisma } from "../db.js";
import { config } from "../config.js";
import { HttpError } from "../lib/HttpError.js";
import { toPublicUser } from "./authService.js";

// Registration, step 1: options for the device, with a fresh challenge
export async function registrationOptions(userId) {
    const user = await prisma.user.findUnique({ where: { id: userId }, include: { passkeys: true } });
    return generateRegistrationOptions({
        rpName: config.RP_NAME,
        rpID: config.RP_ID,
        userName: user.email,
        userDisplayName: user.name,
        // the passkeys they already have, so the device won't make a duplicate
        excludeCredentials: user.passkeys.map(p => ({ id: p.credentialId, transports: p.transports })),
        authenticatorSelection: { residentKey: "required", userVerification: "preferred" }
    });
}

// Registration, step 2: check the device's answer, then keep the public key
export async function addPasskey(userId, response, challenge) {
    const result = await verifyRegistrationResponse({
        response,
        expectedChallenge: challenge ?? "",
        expectedOrigin: config.RP_ORIGIN,
        expectedRPID: config.RP_ID
    }).catch(() => ({ verified: false }));
    if (!result.verified) throw new HttpError("That passkey couldn't be added", 400, "PASSKEY_FAILED");
    const { credential } = result.registrationInfo;
    await prisma.passkey.create({
        data: {
            userId,
            credentialId: credential.id,
            publicKey: Buffer.from(credential.publicKey),
            counter: credential.counter,
            transports: credential.transports ?? []
        }
    });
}

// Sign in, step 1: a fresh challenge. No email: the device offers its passkeys for this site
export function signInOptions() {
    return generateAuthenticationOptions({ rpID: config.RP_ID, userVerification: "preferred" });
}

// Sign in, step 2: find the passkey, check the signature, then sign them in
export async function signInWithPasskey(response, challenge) {
    const failed = new HttpError("Sign in didn't work. Please try again.", 401, "BAD_CREDENTIALS");
    const passkey = await prisma.passkey.findUnique({
        where: { credentialId: response?.id ?? "" },
        include: { user: true }
    });
    if (!passkey) throw failed;
    const result = await verifyAuthenticationResponse({
        response,
        expectedChallenge: challenge ?? "",
        expectedOrigin: config.RP_ORIGIN,
        expectedRPID: config.RP_ID,
        credential: {
            id: passkey.credentialId,
            publicKey: new Uint8Array(passkey.publicKey),
            counter: passkey.counter,
            transports: passkey.transports
        }
    }).catch(() => ({ verified: false }));
    if (!result.verified) throw failed;
    await prisma.passkey.update({
        where: { id: passkey.id },
        data: { counter: result.authenticationInfo.newCounter, lastUsedAt: new Date() }
    });
    return toPublicUser(passkey.user);
}

export async function listPasskeys(userId) {
    return prisma.passkey.findMany({
        where: { userId },
        select: { id: true, name: true, createdAt: true, lastUsedAt: true },
        orderBy: { createdAt: "asc" }
    });
}

export async function renamePasskey(userId, id, name) {
    const { count } = await prisma.passkey.updateMany({ where: { id, userId }, data: { name } });
    if (count === 0) throw new HttpError("No such passkey", 404, "NOT_FOUND");
}

// The last-door rule: a passkey can only go if another way in is left
export async function removePasskey(userId, id) {
    const user = await prisma.user.findUnique({
        where: { id: userId },
        include: { passkeys: true, identities: true }
    });
    if (!user.passkeys.some(p => p.id === id)) throw new HttpError("No such passkey", 404, "NOT_FOUND");
    const doorsLeft = (user.passwordHash ? 1 : 0) + user.identities.length + user.passkeys.length - 1;
    if (doorsLeft === 0) throw new HttpError("This passkey is your only way in", 409, "LAST_WAY_IN");
    await prisma.passkey.delete({ where: { id } });
}

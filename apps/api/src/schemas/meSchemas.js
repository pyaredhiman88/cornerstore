import { z } from "zod";

// No userId and no role in here: who owns an address, and who someone is, come from the token
const address = z.object({
    fullName: z.string().trim().min(1, "Enter a name").max(80),
    line1: z.string().trim().min(1, "Enter the first line").max(120),
    line2: z.string().trim().max(120).optional(),
    city: z.string().trim().min(1, "Enter a city").max(80),
    postcode: z.string().trim().min(1, "Enter a postcode").max(20),
    country: z.string().trim().length(2, "Use a two letter code, like GB").toUpperCase(),
    isDefault: z.boolean()
});

export const newAddressSchema = address.extend({ isDefault: z.boolean().default(false) });
export const addressChangesSchema = address.partial();

// A name only: changing the email needs a confirmation link first (see docs/api.md)
export const profileSchema = z.object({ name: z.string().trim().min(1, "Enter your name").max(80) });

// The address Firebase gave this phone, and what kind of phone it is
export const deviceSchema = z.object({ token: z.string().min(1).max(4096), platform: z.enum(["android", "ios"]) });

// The two notification switches: send either one, or both
export const notificationsSchema = z.object({ orderUpdates: z.boolean(), offers: z.boolean() }).partial();

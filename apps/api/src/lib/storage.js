// Where uploaded images live. On our laptops: the uploads folder. On the server: a bucket in our S3 storage (Garage),
// so the photos outlive every container. The same three jobs either way: save, read, remove.
import fs from "node:fs/promises";
import path from "node:path";
import { S3Client, PutObjectCommand, GetObjectCommand, DeleteObjectCommand } from "@aws-sdk/client-s3";
import { config } from "../config.js";

export const UPLOADS = path.resolve("uploads");
// never served as a folder: files in here go out only through a route that checks who's asking
export const PRIVATE = path.resolve("private-files");
const s3 = config.S3_ENDPOINT && new S3Client({
    endpoint: config.S3_ENDPOINT, region: config.S3_REGION, forcePathStyle: true,
    credentials: { accessKeyId: config.S3_ACCESS_KEY, secretAccessKey: config.S3_SECRET_KEY }
});

export async function save(name, data, type) {
    if (!s3) {
        await fs.mkdir(UPLOADS, { recursive: true });
        return fs.writeFile(path.join(UPLOADS, name), data);
    }
    await s3.send(new PutObjectCommand({ Bucket: config.S3_BUCKET, Key: name, Body: data, ContentType: type }));
}

// the stored bytes and their type, or null if there's no such file
export async function read(name) {
    try {
        if (!s3) return { body: await fs.readFile(path.join(UPLOADS, name)), type: "image/webp" };
        const res = await s3.send(new GetObjectCommand({ Bucket: config.S3_BUCKET, Key: name }));
        return { body: Buffer.from(await res.Body.transformToByteArray()), type: res.ContentType };
    } catch {
        return null;
    }
}

export async function remove(name) {
    if (!s3) return fs.rm(path.join(UPLOADS, name), { force: true });
    await s3.send(new DeleteObjectCommand({ Bucket: config.S3_BUCKET, Key: name }));
}

// The private bucket: same storage, a different bucket that nothing serves directly
export async function savePrivate(name, data, type) {
    if (!s3) {
        await fs.mkdir(path.dirname(path.join(PRIVATE, name)), { recursive: true });
        return fs.writeFile(path.join(PRIVATE, name), data);
    }
    await s3.send(new PutObjectCommand({ Bucket: config.S3_PRIVATE_BUCKET, Key: name, Body: data, ContentType: type }));
}

export async function readPrivate(name) {
    try {
        if (!s3) return await fs.readFile(path.join(PRIVATE, name));
        const res = await s3.send(new GetObjectCommand({ Bucket: config.S3_PRIVATE_BUCKET, Key: name }));
        return Buffer.from(await res.Body.transformToByteArray());
    } catch {
        return null;
    }
}

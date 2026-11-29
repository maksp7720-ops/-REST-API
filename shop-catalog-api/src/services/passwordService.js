import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

const derive = promisify(scrypt);
const options = { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 };

export async function hashPassword(password) {
    const salt = randomBytes(16);
    const key = await derive(password, salt, 64, options);
    return ["scrypt-v1", salt.toString("hex"), key.toString("hex")].join("$");
}

export async function matchesPassword(password, hash) {
    const [version, saltHex, keyHex] = hash.split("$");
    if (version !== "scrypt-v1" || !/^[0-9a-f]{32}$/.test(saltHex) ||
        !/^[0-9a-f]{128}$/.test(keyHex)) return false;
    const key = await derive(password, Buffer.from(saltHex, "hex"), 64, options);
    return timingSafeEqual(key, Buffer.from(keyHex, "hex"));
}

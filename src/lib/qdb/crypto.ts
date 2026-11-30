import crypto from "node:crypto";
import { getQdbConfig } from "./config";

export function randomUuid(): string {
    return crypto.randomUUID();
}

export function randomToken(byteLength = 32): string {
    return crypto.randomBytes(byteLength).toString("base64url");
}

export function sha256Hex(input: string | Buffer): string {
    return crypto.createHash("sha256").update(input).digest("hex");
}

export function sha256Base64Url(input: string | Buffer): string {
    return crypto.createHash("sha256").update(input).digest("base64url");
}

export function hmacSha256Hex(secret: string | Buffer, input: string): string {
    return crypto.createHmac("sha256", secret).update(input).digest("hex");
}

export function timingSafeEqualStr(a: string, b: string): boolean {
    const bufA = Buffer.from(a, "utf8");
    const bufB = Buffer.from(b, "utf8");
    if (bufA.length !== bufB.length) {
        // Still run dummy compare to avoid length-dependent short-circuit timing leaks
        const dummy = Buffer.alloc(bufA.length);
        crypto.timingSafeEqual(bufA, dummy);
        return false;
    }
    return crypto.timingSafeEqual(bufA, bufB);
}

/**
 * AES-256-GCM AEAD encryption for sensitive secrets at rest (MFA secrets, OAuth tokens).
 * Blob layout: [12-byte nonce][16-byte GCM authTag][ciphertext]
 */
export class FieldEncryptor {
    private readonly key: Buffer;

    constructor(keyBytes?: Buffer) {
        const resolved = keyBytes || getQdbConfig().fieldEncryptionKey;
        if (resolved.length !== 32) {
            throw new Error("FieldEncryptor requires a 32-byte AES-256 key.");
        }
        this.key = resolved;
    }

    encrypt(plaintext: string, aad: string): Buffer {
        const iv = crypto.randomBytes(12);
        const cipher = crypto.createCipheriv("aes-256-gcm", this.key, iv);
        cipher.setAAD(Buffer.from(aad, "utf8"));
        const encrypted = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
        const tag = cipher.getAuthTag();
        return Buffer.concat([iv, tag, encrypted]);
    }

    decrypt(blob: Buffer, aad: string): string {
        if (blob.length < 28) {
            throw new Error("Encrypted payload is malformed.");
        }
        const iv = blob.subarray(0, 12);
        const tag = blob.subarray(12, 28);
        const ciphertext = blob.subarray(28);
        const decipher = crypto.createDecipheriv("aes-256-gcm", this.key, iv);
        decipher.setAAD(Buffer.from(aad, "utf8"));
        decipher.setAuthTag(tag);
        const decrypted = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
        return decrypted.toString("utf8");
    }
}

const BASE32_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

export function base32Encode(buf: Buffer): string {
    let bits = 0;
    let value = 0;
    let output = "";
    for (const byte of buf) {
        value = (value << 8) | byte;
        bits += 8;
        while (bits >= 5) {
            output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
            bits -= 5;
        }
    }
    if (bits > 0) {
        output += BASE32_ALPHABET[(value << (5 - bits)) & 31];
    }
    return output;
}

export function base32Decode(str: string): Buffer {
    const cleaned = str.toUpperCase().replace(/=+$/, "").replace(/\s+/g, "");
    let bits = 0;
    let value = 0;
    const bytes: number[] = [];
    for (const ch of cleaned) {
        const idx = BASE32_ALPHABET.indexOf(ch);
        if (idx === -1) {
            throw new Error("Invalid Base32 character in TOTP secret.");
        }
        value = (value << 5) | idx;
        bits += 5;
        if (bits >= 8) {
            bytes.push((value >>> (bits - 8)) & 0xff);
            bits -= 8;
        }
    }
    return Buffer.from(bytes);
}

export function generateTotpSecret(): string {
    return base32Encode(crypto.randomBytes(20));
}

export function buildOtpAuthUri(email: string, secret: string, issuer = "QuickDB"): string {
    const label = encodeURIComponent(`${issuer}:${email}`);
    const iss = encodeURIComponent(issuer);
    return `otpauth://totp/${label}?secret=${secret}&issuer=${iss}&algorithm=SHA1&digits=6&period=30`;
}

export function computeTotpCode(secret: string, timeMs = Date.now(), stepSeconds = 30): string {
    const counter = Math.floor(timeMs / 1000 / stepSeconds);
    const counterBuf = Buffer.alloc(8);
    counterBuf.writeBigUInt64BE(BigInt(counter));
    const key = base32Decode(secret);
    const hmac = crypto.createHmac("sha1", key).update(counterBuf).digest();
    const offset = hmac[hmac.length - 1] & 0x0f;
    const code =
        ((hmac[offset] & 0x7f) << 24) |
        ((hmac[offset + 1] & 0xff) << 16) |
        ((hmac[offset + 2] & 0xff) << 8) |
        (hmac[offset + 3] & 0xff);
    return String(code % 1_000_000).padStart(6, "0");
}

export function verifyTotpCode(secret: string, submittedCode: string, nowMs = Date.now()): boolean {
    const cleaned = submittedCode.trim().replace(/\s+/g, "");
    if (!/^\d{6}$/.test(cleaned)) return false;
    for (const offset of [-1, 0, 1]) {
        const candidate = computeTotpCode(secret, nowMs + offset * 30_000);
        if (timingSafeEqualStr(candidate, cleaned)) {
            return true;
        }
    }
    return false;
}

export function generateRecoveryCodes(count = 8): string[] {
    const codes: string[] = [];
    for (let i = 0; i < count; i += 1) {
        const partA = crypto.randomBytes(3).toString("hex").toUpperCase();
        const partB = crypto.randomBytes(3).toString("hex").toUpperCase();
        codes.push(`${partA}-${partB}`);
    }
    return codes;
}

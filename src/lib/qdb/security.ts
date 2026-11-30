import crypto from "node:crypto";
import { getQdbConfig } from "./config";
import { hmacSha256Hex, randomUuid, sha256Base64Url, timingSafeEqualStr } from "./crypto";

export interface AccessJwtClaims {
    iss: string;
    aud: string;
    sub: string;
    jti: string;
    session_id: string;
    device_id: string;
    email: string;
    iat: number;
    exp: number;
}

export interface LeaseJwtClaims {
    iss: string;
    aud: string;
    sub: string;
    device_id: string;
    plan: string;
    status: string;
    iat: number;
    exp: number;
    nonce?: string;
}

function encodeB64Json(obj: unknown): string {
    return Buffer.from(JSON.stringify(obj), "utf8").toString("base64url");
}

function decodeB64Json<T>(segment: string): T | null {
    try {
        const raw = Buffer.from(segment, "base64url").toString("utf8");
        return JSON.parse(raw) as T;
    } catch {
        return null;
    }
}

export function signEd25519Jwt(
    payload: Record<string, unknown>,
    privateKeyPem: string,
    kid: string,
): string {
    const headerSegment = encodeB64Json({ alg: "EdDSA", typ: "JWT", kid });
    const payloadSegment = encodeB64Json(payload);
    const signingInput = `${headerSegment}.${payloadSegment}`;
    const privateKey = crypto.createPrivateKey(privateKeyPem);
    const signature = crypto.sign(null, Buffer.from(signingInput, "utf8"), privateKey);
    return `${signingInput}.${signature.toString("base64url")}`;
}

export function verifyEd25519Jwt<T extends { exp?: number; iss?: string; aud?: string }>(
    token: string,
    privateOrPublicPem: string,
    expectedIss: string,
    expectedAud: string,
): T | null {
    const parts = token.split(".");
    if (parts.length !== 3) return null;
    const [headerSeg, payloadSeg, sigSeg] = parts;
    if (!headerSeg || !payloadSeg || !sigSeg) return null;

    const header = decodeB64Json<{ alg?: unknown; typ?: unknown }>(headerSeg);
    // Strict algorithm pinning: reject alg=none, HS256 confusion, etc.
    if (!header || header.alg !== "EdDSA") {
        return null;
    }

    try {
        const keyObj = privateOrPublicPem.includes("BEGIN PRIVATE KEY")
            ? crypto.createPublicKey(crypto.createPrivateKey(privateOrPublicPem))
            : crypto.createPublicKey(privateOrPublicPem);
        const signingInput = `${headerSeg}.${payloadSeg}`;
        const sigBuf = Buffer.from(sigSeg, "base64url");
        const ok = crypto.verify(null, Buffer.from(signingInput, "utf8"), keyObj, sigBuf);
        if (!ok) return null;
    } catch {
        return null;
    }

    const payload = decodeB64Json<T>(payloadSeg);
    if (!payload) return null;

    const nowSec = Math.floor(Date.now() / 1000);
    if (typeof payload.exp !== "number" || payload.exp <= nowSec) {
        return null;
    }
    if (payload.iss !== expectedIss || payload.aud !== expectedAud) {
        return null;
    }
    return payload;
}

export function signAccessJwt(input: {
    userId: string;
    email: string;
    sessionId: string;
    deviceId: string;
}): { token: string; jti: string; expiresIn: number } {
    const cfg = getQdbConfig();
    const now = Math.floor(Date.now() / 1000);
    const jti = randomUuid();
    const claims: AccessJwtClaims = {
        iss: "quickdb",
        aud: "quickdb-api",
        sub: input.userId,
        jti,
        session_id: input.sessionId,
        device_id: input.deviceId,
        email: input.email,
        iat: now,
        exp: now + cfg.accessTokenTtlSeconds,
    };
    return {
        token: signEd25519Jwt(
            claims as unknown as Record<string, unknown>,
            cfg.authSigningKeyPem,
            cfg.authSigningKeyId,
        ),
        jti,
        expiresIn: cfg.accessTokenTtlSeconds,
    };
}

export function verifyAccessJwt(token: string): AccessJwtClaims | null {
    const cfg = getQdbConfig();
    return verifyEd25519Jwt<AccessJwtClaims>(
        token,
        cfg.authSigningKeyPem,
        "quickdb",
        "quickdb-api",
    );
}

export function signEntitlementLease(input: {
    userId: string;
    deviceId: string;
    plan: string;
    status: string;
    nonce?: string;
    ttlSeconds?: number;
}): { lease: string; expiresAt: string } {
    const cfg = getQdbConfig();
    const now = Math.floor(Date.now() / 1000);
    const ttl = input.ttlSeconds ?? 120;
    const claims: LeaseJwtClaims = {
        iss: "quickdb-lease",
        aud: "quickdb-extension",
        sub: input.userId,
        device_id: input.deviceId,
        plan: input.plan,
        status: input.status,
        iat: now,
        exp: now + ttl,
        ...(input.nonce ? { nonce: input.nonce } : {}),
    };
    return {
        lease: signEd25519Jwt(
            claims as unknown as Record<string, unknown>,
            cfg.leaseSigningKeyPem,
            cfg.leaseSigningKeyId,
        ),
        expiresAt: new Date((now + ttl) * 1000).toISOString(),
    };
}

export function verifyEntitlementLease(token: string): LeaseJwtClaims | null {
    const cfg = getQdbConfig();
    return verifyEd25519Jwt<LeaseJwtClaims>(
        token,
        cfg.leaseSigningKeyPem,
        "quickdb-lease",
        "quickdb-extension",
    );
}

export function signCookiePayload(
    data: Record<string, unknown>,
    ttlSeconds: number,
): string {
    const cfg = getQdbConfig();
    const envelope = {
        ...data,
        exp: Math.floor(Date.now() / 1000) + ttlSeconds,
    };
    const encoded = encodeB64Json(envelope);
    const sig = hmacSha256Hex(cfg.cookieSigningSecret, encoded);
    return `${encoded}.${sig}`;
}

export function verifyCookiePayload<T extends Record<string, unknown>>(
    cookieValue: string | undefined,
): (T & { exp: number }) | null {
    if (!cookieValue) return null;
    const dotIdx = cookieValue.lastIndexOf(".");
    if (dotIdx <= 0) return null;
    const encoded = cookieValue.slice(0, dotIdx);
    const sig = cookieValue.slice(dotIdx + 1);
    const cfg = getQdbConfig();
    const expectedSig = hmacSha256Hex(cfg.cookieSigningSecret, encoded);
    if (!timingSafeEqualStr(sig, expectedSig)) {
        return null;
    }
    const decoded = decodeB64Json<T & { exp?: number }>(encoded);
    if (!decoded || typeof decoded.exp !== "number") {
        return null;
    }
    if (decoded.exp <= Math.floor(Date.now() / 1000)) {
        return null;
    }
    return decoded as T & { exp: number };
}

export function verifyPkceS256(codeVerifier: string, expectedChallenge: string): boolean {
    if (!codeVerifier || !expectedChallenge) return false;
    if (codeVerifier.length < 43 || codeVerifier.length > 128) return false;
    const computed = sha256Base64Url(codeVerifier);
    return timingSafeEqualStr(computed, expectedChallenge);
}

/**
 * Prevents Open Redirect attacks: only relative paths starting with single "/" are allowed.
 */
export function validateSafeRelativeRedirect(
    candidate: string | null | undefined,
    fallback = "/quickdb/dashboard",
): string {
    if (!candidate) return fallback;
    const trimmed = candidate.trim();
    if (
        !trimmed.startsWith("/") ||
        trimmed.startsWith("//") ||
        trimmed.includes("\\") ||
        trimmed.includes("://") ||
        /[\r\n\0]/.test(trimmed)
    ) {
        return fallback;
    }
    if (!trimmed.startsWith("/quickdb")) {
        return fallback;
    }
    return trimmed;
}

/**
 * Strict RFC 8252 loopback redirect URI check:
 * Only http://127.0.0.1:<port>/callback is permitted.
 */
export function isValidExtensionRedirectUri(uri: string): boolean {
    const match = /^http:\/\/127\.0\.0\.1:(\d{1,5})\/callback$/.exec(uri);
    if (!match) return false;
    const port = Number(match[1]);
    return port >= 1 && port <= 65535;
}

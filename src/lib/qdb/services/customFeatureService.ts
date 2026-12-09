import { z } from "zod";
import { CUSTOM_FEATURE_PREFIX } from "../catalog";
import { randomUuid } from "../crypto";
import { customFeatureRepository } from "../repositories";
import { SAFE_TEXT_RE } from "../sanitize";
import { invalidateEntitlementCache, invalidatePlanCatalogCache } from "./entitlementService";
import { recordAuditLog } from "./userService";

/**
 * Plan features an admin adds beside the built-in tools and permissions:
 * perks shown on plan cards ("Priority support"), or an id prepared before an
 * extension release that will read it. They live in `custom_features`; plans
 * switch them on like any tool, and the lease lists the enabled ones (the
 * extension ignores ids it doesn't know).
 */
export interface CustomFeature {
    id: string;
    key: string;
    name: string;
    description: string;
}

const CACHE_TTL_MS = 30_000;
let cache: { at: number; value: CustomFeature[] } | null = null;

export function invalidateCustomFeatureCache(): void {
    cache = null;
}

export async function listCustomFeatures(): Promise<CustomFeature[]> {
    if (cache && Date.now() - cache.at < CACHE_TTL_MS) return cache.value;
    const rows = await customFeatureRepository.list();
    const value = rows.map(r => ({ id: r.id, key: r.feature_key, name: r.name, description: r.description ?? "" }));
    cache = { at: Date.now(), value };
    return value;
}

export async function isCustomFeatureKey(key: string): Promise<boolean> {
    if (!key.startsWith(CUSTOM_FEATURE_PREFIX)) return false;
    return (await listCustomFeatures()).some(f => f.key === key);
}

const nameSchema = z
    .string()
    .trim()
    .min(2, "Feature name must be at least 2 characters.")
    .max(80, "Feature name must be at most 80 characters.")
    .refine(v => SAFE_TEXT_RE.test(v), "Feature name contains disallowed characters.");
const descriptionSchema = z
    .string()
    .trim()
    .max(300, "Description must be at most 300 characters.")
    .refine(v => v === "" || SAFE_TEXT_RE.test(v), "Description contains disallowed characters.");
const slugSchema = z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z][a-z0-9_]{1,40}$/, "Feature ID: 2–41 lowercase letters, digits or _, starting with a letter.");

type Result<T = object> = ({ ok: true } & T) | { ok: false; message: string };

function invalidateAll(userIds: string[] = []): Promise<void[]> {
    invalidateCustomFeatureCache();
    invalidatePlanCatalogCache();
    return Promise.all(userIds.map(id => invalidateEntitlementCache(id)));
}

export async function createCustomFeature(input: {
    form: Record<string, string>;
    actorUserId: string;
    ipAddress?: string;
}): Promise<Result<{ key: string }>> {
    const rawKey = (input.form.key ?? "").trim().toLowerCase();
    const slug = slugSchema.safeParse(rawKey.startsWith(CUSTOM_FEATURE_PREFIX) ? rawKey.slice(CUSTOM_FEATURE_PREFIX.length) : rawKey);
    if (!slug.success) return { ok: false, message: slug.error.issues[0]?.message || "Invalid feature ID." };
    const name = nameSchema.safeParse(input.form.name ?? "");
    if (!name.success) return { ok: false, message: name.error.issues[0]?.message || "Invalid name." };
    const description = descriptionSchema.safeParse(input.form.description ?? "");
    if (!description.success) return { ok: false, message: description.error.issues[0]?.message || "Invalid description." };

    const key = `${CUSTOM_FEATURE_PREFIX}${slug.data}`;
    if (await customFeatureRepository.findByKey(key)) {
        return { ok: false, message: `A feature with ID "${slug.data}" already exists.` };
    }
    const id = randomUuid();
    await customFeatureRepository.insert({ id, featureKey: key, name: name.data, description: description.data || null });
    await invalidateAll();
    await recordAuditLog({
        actorUserId: input.actorUserId,
        action: "ADMIN_CUSTOM_FEATURE_CREATED",
        resourceType: "custom_features",
        resourceId: id,
        details: { feature_key: key, name: name.data },
        ipAddress: input.ipAddress,
    });
    return { ok: true, key };
}

export async function updateCustomFeature(input: {
    id: string;
    form: Record<string, string>;
    actorUserId: string;
    ipAddress?: string;
}): Promise<Result> {
    const existing = await customFeatureRepository.findById(input.id);
    if (!existing) return { ok: false, message: "Feature not found." };
    const name = nameSchema.safeParse(input.form.name ?? "");
    if (!name.success) return { ok: false, message: name.error.issues[0]?.message || "Invalid name." };
    const description = descriptionSchema.safeParse(input.form.description ?? "");
    if (!description.success) return { ok: false, message: description.error.issues[0]?.message || "Invalid description." };

    await customFeatureRepository.update({ id: input.id, name: name.data, description: description.data || null });
    await invalidateAll();
    await recordAuditLog({
        actorUserId: input.actorUserId,
        action: "ADMIN_CUSTOM_FEATURE_UPDATED",
        resourceType: "custom_features",
        resourceId: input.id,
        details: { feature_key: existing.feature_key, name: name.data },
        ipAddress: input.ipAddress,
    });
    return { ok: true };
}

export async function deleteCustomFeature(input: {
    id: string;
    actorUserId: string;
    ipAddress?: string;
}): Promise<Result> {
    const existing = await customFeatureRepository.findById(input.id);
    if (!existing) return { ok: false, message: "Feature not found." };
    const members = await customFeatureRepository.delete(existing.id, existing.feature_key);
    await invalidateAll(members);
    await recordAuditLog({
        actorUserId: input.actorUserId,
        action: "ADMIN_CUSTOM_FEATURE_DELETED",
        resourceType: "custom_features",
        resourceId: input.id,
        details: { feature_key: existing.feature_key, name: existing.name, members_updated: members.length },
        ipAddress: input.ipAddress,
    });
    return { ok: true };
}

import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { closeDbPool } from "../src/lib/qdb/db";
import {
    getMigrationStatus,
    rollbackLastMigration,
    runPendingMigrations,
} from "../src/lib/qdb/migrations";
import { promoteUserToAdmin, seedCatalogAndRbac } from "../src/lib/qdb/seed";

function loadEnvIfPresent() {
    const envPath = path.join(process.cwd(), ".env");
    if (!fs.existsSync(envPath)) return;
    const raw = fs.readFileSync(envPath, "utf8");
    for (const line of raw.split(/\r?\n/)) {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith("#")) continue;
        const eqIdx = trimmed.indexOf("=");
        if (eqIdx <= 0) continue;
        const key = trimmed.slice(0, eqIdx).trim();
        const val = trimmed.slice(eqIdx + 1).trim();
        if (!(key in process.env)) {
            process.env[key] = val;
        }
    }
}

function generateKeys() {
    const authPair = crypto.generateKeyPairSync("ed25519");
    const leasePair = crypto.generateKeyPairSync("ed25519");
    const authPem = authPair.privateKey
        .export({ type: "pkcs8", format: "pem" })
        .toString()
        .replace(/\n/g, "\\n");
    const leasePem = leasePair.privateKey
        .export({ type: "pkcs8", format: "pem" })
        .toString()
        .replace(/\n/g, "\\n");
    const fieldKey = crypto.randomBytes(32).toString("hex");

    process.stdout.write(
        [
            `QUICKDB_AUTH_SIGNING_KEY="${authPem}"`,
            `QUICKDB_AUTH_SIGNING_KEY_ID=auth-${new Date().toISOString().slice(0, 7)}`,
            `QUICKDB_LEASE_SIGNING_KEY="${leasePem}"`,
            `QUICKDB_LEASE_SIGNING_KEY_ID=lease-${new Date().toISOString().slice(0, 7)}`,
            `QUICKDB_FIELD_ENCRYPTION_KEY=${fieldKey}`,
            "",
        ].join("\n"),
    );
}

async function main() {
    loadEnvIfPresent();
    const [, , command, arg] = process.argv;

    try {
        if (command === "generate-keys") {
            generateKeys();
            return;
        }
        if (command === "migrate") {
            const applied = await runPendingMigrations();
            await seedCatalogAndRbac();
            process.stdout.write(`Applied migrations: ${applied.join(", ") || "none"}\n`);
            return;
        }
        if (command === "status") {
            const status = await getMigrationStatus();
            process.stdout.write(`${JSON.stringify(status, null, 2)}\n`);
            return;
        }
        if (command === "rollback") {
            const rolledBack = await rollbackLastMigration();
            process.stdout.write(`Rolled back: ${rolledBack || "none"}\n`);
            return;
        }
        if (command === "seed") {
            await seedCatalogAndRbac();
            process.stdout.write("Catalog & RBAC seeded.\n");
            return;
        }
        if (command === "make-admin") {
            if (!arg) {
                throw new Error("Usage: npm run qdb:make-admin <email>");
            }
            await promoteUserToAdmin(arg);
            process.stdout.write(`Promoted ${arg} to super_admin.\n`);
            return;
        }
        process.stdout.write(
            "Commands: migrate | status | rollback | seed | make-admin <email> | generate-keys\n",
        );
    } finally {
        await closeDbPool();
    }
}

main().catch(err => {
    process.stderr.write(`${err instanceof Error ? err.message : String(err)}\n`);
    process.exit(1);
});

import { getQdbConfig } from "./lib/qdb/config";
import { qdbLogger } from "./lib/qdb/logger";

export async function register(): Promise<void> {
    if (
        process.env.NEXT_RUNTIME !== "nodejs" ||
        process.env.NEXT_PHASE === "phase-production-build"
    ) {
        return;
    }

    const cfg = getQdbConfig();
    if (!cfg.autoMigrate || !cfg.databaseUrl) {
        return;
    }

    try {
        const { ensureDatabaseReady } = await import("./lib/qdb/migrations");
        await ensureDatabaseReady();
    } catch (error) {
        qdbLogger.warn("startup_auto_migrate_skipped", {
            message: error instanceof Error ? error.message : String(error),
        });
    }
}

import { getQdbConfig, qdbConfigProblem } from "./lib/qdb/config";
import { qdbLogger } from "./lib/qdb/logger";

export async function registerNodeInstrumentation(): Promise<void> {
    if (process.env.NEXT_PHASE === "phase-production-build") {
        return;
    }

    // A missing or unsafe QuickDB setting must not stop the server: the portfolio
    // and the guide don't use it. QuickDB itself stays off (the proxy answers 503).
    const problem = qdbConfigProblem();
    if (problem) {
        qdbLogger.error("quickdb_backend_disabled", {
            message: `${problem}. The site keeps running; QuickDB sign-in and APIs answer 503 until this is fixed.`,
        });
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

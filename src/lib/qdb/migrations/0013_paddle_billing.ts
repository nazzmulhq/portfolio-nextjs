import type { QueryExecutor } from "../db";

export const MIGRATION_0013_NAME = "0013_paddle_billing";

// Paddle Billing next to Stripe (paddleService.ts). Paddle's ids get their own
// columns: its subscription ids start with `sub_` like Stripe's, so sharing the
// stripe_* columns would leave no way to tell which API owns a row.
//   subscription_plans.paddle_price_id   the Paddle price (pri_…) a plan sells at
//   subscriptions.paddle_customer_id     ctm_…
//   subscriptions.paddle_subscription_id sub_…, set once Paddle creates it
//   payments.paddle_transaction_id       txn_…, unique: the checkout return page
//                                        and the webhook may both record a sale
// paddle_webhook_events remembers processed notifications (Paddle retries).
// MySQL 8 has no `ADD COLUMN IF NOT EXISTS`, so columns are checked first.
const COLUMNS: { table: string; name: string; ddl: string }[] = [
    {
        table: "subscription_plans",
        name: "paddle_price_id",
        ddl: "ADD COLUMN paddle_price_id VARCHAR(64) NULL AFTER stripe_price_id",
    },
    {
        table: "subscriptions",
        name: "paddle_customer_id",
        ddl: "ADD COLUMN paddle_customer_id VARCHAR(64) NULL AFTER stripe_subscription_id",
    },
    {
        table: "subscriptions",
        name: "paddle_subscription_id",
        ddl: "ADD COLUMN paddle_subscription_id VARCHAR(64) NULL AFTER paddle_customer_id, ADD KEY idx_sub_paddle (paddle_subscription_id)",
    },
    {
        table: "payments",
        name: "paddle_transaction_id",
        ddl: "ADD COLUMN paddle_transaction_id VARCHAR(64) NULL AFTER stripe_invoice_id, ADD UNIQUE KEY uq_pay_paddle_txn (paddle_transaction_id)",
    },
];

async function columnExists(db: QueryExecutor, table: string, column: string): Promise<boolean> {
    const rows = await db.queryRows<{ cnt: number }>(
        `SELECT COUNT(*) AS cnt FROM information_schema.COLUMNS
         WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?`,
        [table, column],
    );
    return Number(rows[0]?.cnt ?? 0) > 0;
}

export async function up0013(db: QueryExecutor): Promise<void> {
    for (const col of COLUMNS) {
        if (!(await columnExists(db, col.table, col.name))) {
            await db.executeSql(`ALTER TABLE ${col.table} ${col.ddl}`);
        }
    }
    await db.executeSql(
        `CREATE TABLE IF NOT EXISTS paddle_webhook_events (
            event_id VARCHAR(64) PRIMARY KEY,
            event_type VARCHAR(64) NOT NULL,
            occurred_at VARCHAR(40) NULL,
            processed_at DATETIME(6) NOT NULL
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
    );
}

export async function down0013(db: QueryExecutor): Promise<void> {
    await db.executeSql("DROP TABLE IF EXISTS paddle_webhook_events");
    for (const col of [...COLUMNS].reverse()) {
        if (await columnExists(db, col.table, col.name)) {
            const dropKey =
                col.name === "paddle_subscription_id"
                    ? "DROP KEY idx_sub_paddle, "
                    : col.name === "paddle_transaction_id"
                      ? "DROP KEY uq_pay_paddle_txn, "
                      : "";
            await db.executeSql(`ALTER TABLE ${col.table} ${dropKey}DROP COLUMN ${col.name}`);
        }
    }
}

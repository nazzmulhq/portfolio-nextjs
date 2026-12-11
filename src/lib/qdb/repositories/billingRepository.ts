import { randomUuid } from "../crypto";
import { executeSql, queryOne, queryRows, type QueryExecutor } from "../db";

export const billingRepository = {
    async findSubscriptionByStripeIdForUpdate(stripeSubId: string, tx: QueryExecutor) {
        return tx.queryRows<{ id: string; user_id: string }>(
            `SELECT id, user_id FROM subscriptions WHERE stripe_subscription_id = ? FOR UPDATE`,
            [stripeSubId],
        );
    },

    async updateSubscriptionPlanById(
        input: { subId: string; planId: string; periodEnd: Date },
        tx: QueryExecutor,
    ): Promise<void> {
        await tx.executeSql(
            `UPDATE subscriptions
             SET plan_id = ?, status = 'active', current_period_end = ?, updated_at = UTC_TIMESTAMP(6)
             WHERE id = ?`,
            [input.planId, input.periodEnd, input.subId],
        );
    },

    async updateSubscriptionStripeState(
        input: {
            subId: string;
            status: string;
            cancelAtPeriodEnd: boolean;
            periodEnd: Date | null;
        },
        tx: QueryExecutor,
    ): Promise<void> {
        await tx.executeSql(
            `UPDATE subscriptions
             SET status = ?, cancel_at_period_end = ?,
                 current_period_end = COALESCE(?, current_period_end),
                 updated_at = UTC_TIMESTAMP(6)
             WHERE id = ?`,
            [input.status, input.cancelAtPeriodEnd, input.periodEnd, input.subId],
        );
    },

    async insertPayment(
        input: {
            userId: string;
            subscriptionId: string | null;
            stripePaymentIntentId: string | null;
            stripeInvoiceId: string | null;
            amountCents: number;
            currency: string;
            status: string;
        },
        tx: QueryExecutor,
    ): Promise<void> {
        await tx.executeSql(
            `INSERT INTO payments
             (id, user_id, subscription_id, stripe_payment_intent_id, stripe_invoice_id, amount_cents, currency, status, paid_at, created_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, UTC_TIMESTAMP(6), UTC_TIMESTAMP(6))`,
            [
                randomUuid(),
                input.userId,
                input.subscriptionId,
                input.stripePaymentIntentId,
                input.stripeInvoiceId,
                input.amountCents,
                input.currency,
                input.status,
            ],
        );
    },

    async findStripeCustomerId(userId: string): Promise<string | null> {
        const row = await queryOne<{ stripe_customer_id: string | null }>(
            `SELECT stripe_customer_id FROM subscriptions
             WHERE user_id = ? AND stripe_customer_id IS NOT NULL
             ORDER BY updated_at DESC LIMIT 1`,
            [userId],
        );
        return row?.stripe_customer_id ?? null;
    },

    async findActiveStripeSub(userId: string) {
        return queryOne<{ id: string; stripe_subscription_id: string | null }>(
            `SELECT id, stripe_subscription_id FROM subscriptions
             WHERE user_id = ? AND status IN ('active', 'trialing')
             ORDER BY updated_at DESC LIMIT 1`,
            [userId],
        );
    },

    async markCancelAtPeriodEnd(subId: string): Promise<void> {
        await executeSql(
            `UPDATE subscriptions SET cancel_at_period_end = TRUE, updated_at = UTC_TIMESTAMP(6) WHERE id = ?`,
            [subId],
        );
    },

    async recordWebhookEventIdempotent(
        stripeEventId: string,
        eventType: string,
        payloadRef: string,
    ): Promise<boolean> {
        try {
            await executeSql(
                `INSERT INTO stripe_webhook_events (id, stripe_event_id, event_type, processed_at, status, payload_reference)
                 VALUES (?, ?, ?, UTC_TIMESTAMP(6), 'processed', ?)`,
                [randomUuid(), stripeEventId, eventType, payloadRef],
            );
            return true;
        } catch {
            return false;
        }
    },

    async markSubPastDueByStripeId(stripeSubId: string): Promise<string | null> {
        const sub = await queryOne<{ user_id: string }>(
            `SELECT user_id FROM subscriptions WHERE stripe_subscription_id = ?`,
            [stripeSubId],
        );
        if (!sub) return null;
        await executeSql(
            `UPDATE subscriptions SET status = 'past_due', updated_at = UTC_TIMESTAMP(6) WHERE stripe_subscription_id = ?`,
            [stripeSubId],
        );
        return sub.user_id;
    },

    /* ── Paddle (paddleService.ts). Sales are keyed by the Paddle transaction, so
       the checkout return page and the webhook can both record one safely. ── */

    async findPaymentByPaddleTxn(transactionId: string, tx: QueryExecutor) {
        const rows = await tx.queryRows<{ id: string; user_id: string; subscription_id: string | null }>(
            `SELECT id, user_id, subscription_id FROM payments WHERE paddle_transaction_id = ? LIMIT 1`,
            [transactionId],
        );
        return rows[0] ?? null;
    },

    async findSubscriptionByPaddleId(paddleSubscriptionId: string, tx: QueryExecutor) {
        const rows = await tx.queryRows<{
            id: string;
            user_id: string;
            plan_id: string;
            status: string;
            current_period_end: Date | string | null;
        }>(
            `SELECT id, user_id, plan_id, status, current_period_end FROM subscriptions
             WHERE paddle_subscription_id = ? ORDER BY updated_at DESC LIMIT 1 FOR UPDATE`,
            [paddleSubscriptionId],
        );
        return rows[0] ?? null;
    },

    async findSubscriptionByIdForUpdate(subId: string, tx: QueryExecutor) {
        const rows = await tx.queryRows<{
            id: string;
            user_id: string;
            plan_id: string;
            status: string;
            current_period_end: Date | string | null;
            paddle_subscription_id: string | null;
        }>(
            `SELECT id, user_id, plan_id, status, current_period_end, paddle_subscription_id
             FROM subscriptions WHERE id = ? FOR UPDATE`,
            [subId],
        );
        return rows[0] ?? null;
    },

    async insertPaddleSubscription(
        input: {
            id: string;
            userId: string;
            planId: string;
            paddleCustomerId: string | null;
            paddleSubscriptionId: string | null;
            status: string;
            periodStart: Date | null;
            periodEnd: Date | null;
        },
        tx: QueryExecutor,
    ): Promise<void> {
        await tx.executeSql(
            `INSERT INTO subscriptions
             (id, user_id, plan_id, paddle_customer_id, paddle_subscription_id, status,
              current_period_start, current_period_end, cancel_at_period_end, created_at, updated_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, FALSE, UTC_TIMESTAMP(6), UTC_TIMESTAMP(6))`,
            [
                input.id,
                input.userId,
                input.planId,
                input.paddleCustomerId,
                input.paddleSubscriptionId,
                input.status,
                input.periodStart,
                input.periodEnd,
            ],
        );
    },

    async insertPaddlePayment(
        input: {
            userId: string;
            subscriptionId: string | null;
            transactionId: string;
            amountCents: number;
            currency: string;
            status: string;
        },
        tx: QueryExecutor,
    ): Promise<void> {
        await tx.executeSql(
            `INSERT INTO payments
             (id, user_id, subscription_id, paddle_transaction_id, amount_cents, currency, status, paid_at, created_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, UTC_TIMESTAMP(6), UTC_TIMESTAMP(6))`,
            [
                randomUuid(),
                input.userId,
                input.subscriptionId,
                input.transactionId,
                input.amountCents,
                input.currency,
                input.status,
            ],
        );
    },

    /** Fills in Paddle ids a row doesn't have yet (the subscription id arrives after the sale). */
    async linkPaddleIds(
        input: { subId: string; paddleCustomerId: string | null; paddleSubscriptionId: string | null },
        tx: QueryExecutor,
    ): Promise<void> {
        await tx.executeSql(
            `UPDATE subscriptions
             SET paddle_customer_id = COALESCE(paddle_customer_id, ?),
                 paddle_subscription_id = COALESCE(paddle_subscription_id, ?),
                 updated_at = UTC_TIMESTAMP(6)
             WHERE id = ?`,
            [input.paddleCustomerId, input.paddleSubscriptionId, input.subId],
        );
    },

    async updatePaddleSubscriptionState(
        input: {
            subId: string;
            status: string;
            planId: string;
            /** null keeps the current value (a renewal doesn't say). */
            cancelAtPeriodEnd: boolean | null;
            periodStart: Date | null;
            periodEnd: Date | null;
        },
        tx: QueryExecutor,
    ): Promise<void> {
        await tx.executeSql(
            `UPDATE subscriptions
             SET status = ?, plan_id = ?, cancel_at_period_end = COALESCE(?, cancel_at_period_end),
                 current_period_start = COALESCE(?, current_period_start),
                 current_period_end = COALESCE(?, current_period_end),
                 updated_at = UTC_TIMESTAMP(6)
             WHERE id = ?`,
            [input.status, input.planId, input.cancelAtPeriodEnd, input.periodStart, input.periodEnd, input.subId],
        );
    },

    async findActivePaddleSub(userId: string) {
        return queryOne<{
            id: string;
            plan_id: string;
            status: string;
            cancel_at_period_end: number | boolean;
            paddle_subscription_id: string;
            paddle_customer_id: string | null;
        }>(
            `SELECT id, plan_id, status, cancel_at_period_end, paddle_subscription_id, paddle_customer_id FROM subscriptions
             WHERE user_id = ? AND status IN ('active', 'trialing', 'past_due') AND paddle_subscription_id IS NOT NULL
             ORDER BY updated_at DESC LIMIT 1`,
            [userId],
        );
    },

    async findPaddleCustomerId(userId: string): Promise<string | null> {
        const row = await queryOne<{ paddle_customer_id: string | null }>(
            `SELECT paddle_customer_id FROM subscriptions
             WHERE user_id = ? AND paddle_customer_id IS NOT NULL
             ORDER BY updated_at DESC LIMIT 1`,
            [userId],
        );
        return row?.paddle_customer_id ?? null;
    },

    async findUserIdByPaddleCustomer(paddleCustomerId: string, tx: QueryExecutor): Promise<string | null> {
        const rows = await tx.queryRows<{ user_id: string }>(
            `SELECT user_id FROM subscriptions WHERE paddle_customer_id = ? ORDER BY updated_at DESC LIMIT 1`,
            [paddleCustomerId],
        );
        return rows[0]?.user_id ?? null;
    },

    async markCancelAtPeriodEndValue(subId: string, value: boolean): Promise<void> {
        await executeSql(
            `UPDATE subscriptions SET cancel_at_period_end = ?, updated_at = UTC_TIMESTAMP(6) WHERE id = ?`,
            [value, subId],
        );
    },

    async isPaddleEventProcessed(eventId: string): Promise<boolean> {
        const row = await queryOne<{ event_id: string }>(
            `SELECT event_id FROM paddle_webhook_events WHERE event_id = ?`,
            [eventId],
        );
        return Boolean(row);
    },

    async recordPaddleEvent(eventId: string, eventType: string, occurredAt: string | null): Promise<void> {
        await executeSql(
            `INSERT IGNORE INTO paddle_webhook_events (event_id, event_type, occurred_at, processed_at)
             VALUES (?, ?, ?, UTC_TIMESTAMP(6))`,
            [eventId, eventType, occurredAt],
        );
    },

    async listPaymentsForUser(userId: string, limit = 50) {
        return queryRows<{
            id: string;
            amount_cents: number;
            currency: string;
            status: string;
            paid_at: Date | string | null;
            created_at: Date | string;
            stripe_invoice_id: string | null;
            paddle_transaction_id: string | null;
            plan_name: string | null;
        }>(
            `SELECT p.id, p.amount_cents, p.currency, p.status, p.paid_at, p.created_at, p.stripe_invoice_id,
                    p.paddle_transaction_id,
                    pl.name AS plan_name
             FROM payments p
             LEFT JOIN subscriptions s ON s.id = p.subscription_id
             LEFT JOIN subscription_plans pl ON pl.id = s.plan_id
             WHERE p.user_id = ? ORDER BY p.created_at DESC LIMIT ${Math.max(1, Math.min(500, Math.trunc(limit) || 1))}`,
            [userId],
        );
    },
};

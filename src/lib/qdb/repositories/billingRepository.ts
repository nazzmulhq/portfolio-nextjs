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

    async listPaymentsForUser(userId: string, limit = 50) {
        return queryRows<{
            id: string;
            amount_cents: number;
            currency: string;
            status: string;
            paid_at: Date | string | null;
            created_at: Date | string;
            stripe_invoice_id: string | null;
            plan_name: string | null;
        }>(
            `SELECT p.id, p.amount_cents, p.currency, p.status, p.paid_at, p.created_at, p.stripe_invoice_id,
                    pl.name AS plan_name
             FROM payments p
             LEFT JOIN subscriptions s ON s.id = p.subscription_id
             LEFT JOIN subscription_plans pl ON pl.id = s.plan_id
             WHERE p.user_id = ? ORDER BY p.created_at DESC LIMIT ${Math.max(1, Math.min(500, Math.trunc(limit) || 1))}`,
            [userId],
        );
    },
};

import { executeSql, queryOne, queryRows, withTransaction } from "../db";

export interface CustomFeatureRow {
    id: string;
    feature_key: string;
    name: string;
    description: string | null;
    created_at: Date | string;
    updated_at: Date | string;
}

/** Admin-created plan features (`custom_features`) and their plan rows. */
export const customFeatureRepository = {
    async list(): Promise<CustomFeatureRow[]> {
        return queryRows<CustomFeatureRow>(
            `SELECT id, feature_key, name, description, created_at, updated_at
             FROM custom_features ORDER BY name ASC`,
        );
    },

    async findById(id: string): Promise<CustomFeatureRow | null> {
        return queryOne<CustomFeatureRow>(
            `SELECT id, feature_key, name, description, created_at, updated_at FROM custom_features WHERE id = ?`,
            [id],
        );
    },

    async findByKey(featureKey: string): Promise<CustomFeatureRow | null> {
        return queryOne<CustomFeatureRow>(
            `SELECT id, feature_key, name, description, created_at, updated_at FROM custom_features WHERE feature_key = ?`,
            [featureKey],
        );
    },

    /** Creates the feature with an "off" row on every plan, so the matrix has a cell for it. */
    async insert(input: {
        id: string;
        featureKey: string;
        name: string;
        description: string | null;
    }): Promise<void> {
        await withTransaction(async tx => {
            await tx.executeSql(
                `INSERT INTO custom_features (id, feature_key, name, description, created_at, updated_at)
                 VALUES (?, ?, ?, ?, UTC_TIMESTAMP(6), UTC_TIMESTAMP(6))`,
                [input.id, input.featureKey, input.name, input.description],
            );
            await tx.executeSql(
                `INSERT INTO plan_features (id, plan_id, feature_key, is_enabled, created_at, updated_at)
                 SELECT UUID(), p.id, ?, FALSE, UTC_TIMESTAMP(6), UTC_TIMESTAMP(6) FROM subscription_plans p
                 ON DUPLICATE KEY UPDATE updated_at = plan_features.updated_at`,
                [input.featureKey],
            );
        });
    },

    async update(input: { id: string; name: string; description: string | null }): Promise<void> {
        await executeSql(
            `UPDATE custom_features SET name = ?, description = ?, updated_at = UTC_TIMESTAMP(6) WHERE id = ?`,
            [input.name, input.description, input.id],
        );
    },

    /** Deletes the feature and its plan and member rows; returns the members who had it, for cache refresh. */
    async delete(id: string, featureKey: string): Promise<string[]> {
        return withTransaction(async tx => {
            const members = await tx.queryRows<{ user_id: string }>(
                `SELECT DISTINCT user_id FROM user_entitlements WHERE feature_key = ?`,
                [featureKey],
            );
            await tx.executeSql(`DELETE FROM user_entitlements WHERE feature_key = ?`, [featureKey]);
            await tx.executeSql(`DELETE FROM plan_features WHERE feature_key = ?`, [featureKey]);
            await tx.executeSql(`DELETE FROM custom_features WHERE id = ?`, [id]);
            return members.map(m => m.user_id);
        });
    },
};

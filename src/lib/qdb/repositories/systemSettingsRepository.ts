import { executeSql, queryOne } from "../db";

export const systemSettingsRepository = {
    async getSetting(settingKey: string) {
        return queryOne<{ value_json: unknown; updated_at: Date | string }>(
            `SELECT value_json, updated_at FROM system_settings WHERE setting_key = ?`,
            [settingKey],
        );
    },

    async upsertSetting(settingKey: string, valueJson: string, updatedBy: string | null): Promise<void> {
        await executeSql(
            `INSERT INTO system_settings (setting_key, value_json, updated_by, updated_at)
             VALUES (?, ?, ?, UTC_TIMESTAMP(6))
             ON DUPLICATE KEY UPDATE value_json = VALUES(value_json), updated_by = VALUES(updated_by),
                                     updated_at = UTC_TIMESTAMP(6)`,
            [settingKey, valueJson, updatedBy],
        );
    },
};

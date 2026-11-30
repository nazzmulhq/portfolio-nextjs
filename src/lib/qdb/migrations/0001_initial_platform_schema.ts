import type { QueryExecutor } from "../db";

export const MIGRATION_0001_NAME = "0001_initial_platform_schema";

const UP_STATEMENTS: string[] = [
    `CREATE TABLE IF NOT EXISTS users (
        id CHAR(36) PRIMARY KEY,
        email VARCHAR(255) NOT NULL UNIQUE,
        name VARCHAR(255) NULL,
        designation VARCHAR(120) NULL,
        onboarding_meta_json JSON NULL,
        terms_accepted_at DATETIME(6) NULL,
        terms_version VARCHAR(32) NULL,
        onboarding_completed BOOLEAN NOT NULL DEFAULT FALSE,
        is_active BOOLEAN NOT NULL DEFAULT TRUE,
        is_verified BOOLEAN NOT NULL DEFAULT FALSE,
        mfa_enabled BOOLEAN NOT NULL DEFAULT FALSE,
        created_at DATETIME(6) NOT NULL,
        updated_at DATETIME(6) NOT NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

    `CREATE TABLE IF NOT EXISTS oauth_accounts (
        id CHAR(36) PRIMARY KEY,
        user_id CHAR(36) NOT NULL,
        provider VARCHAR(32) NOT NULL,
        provider_user_id VARCHAR(255) NOT NULL,
        provider_email VARCHAR(255) NULL,
        encrypted_tokens LONGBLOB NULL,
        created_at DATETIME(6) NOT NULL,
        updated_at DATETIME(6) NOT NULL,
        UNIQUE KEY uq_oauth_provider_user (provider, provider_user_id),
        KEY idx_oauth_user (user_id),
        CONSTRAINT fk_oauth_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

    `CREATE TABLE IF NOT EXISTS mfa_credentials (
        id CHAR(36) PRIMARY KEY,
        user_id CHAR(36) NOT NULL UNIQUE,
        secret_encrypted LONGBLOB NOT NULL,
        recovery_codes_hash_json JSON NOT NULL,
        verified_at DATETIME(6) NULL,
        created_at DATETIME(6) NOT NULL,
        updated_at DATETIME(6) NOT NULL,
        CONSTRAINT fk_mfa_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

    `CREATE TABLE IF NOT EXISTS magic_login_tokens (
        id CHAR(36) PRIMARY KEY,
        email VARCHAR(255) NOT NULL,
        token_hash CHAR(64) NOT NULL UNIQUE,
        ext_auth_tx_id CHAR(36) NULL,
        expires_at DATETIME(6) NOT NULL,
        used_at DATETIME(6) NULL,
        ip_address VARCHAR(45) NULL,
        created_at DATETIME(6) NOT NULL,
        KEY idx_magic_email_created (email, created_at),
        KEY idx_magic_expires (expires_at)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

    `CREATE TABLE IF NOT EXISTS roles (
        id CHAR(36) PRIMARY KEY,
        code VARCHAR(64) NOT NULL UNIQUE,
        name VARCHAR(120) NOT NULL,
        created_at DATETIME(6) NOT NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

    `CREATE TABLE IF NOT EXISTS permissions (
        id CHAR(36) PRIMARY KEY,
        code VARCHAR(128) NOT NULL UNIQUE,
        description VARCHAR(255) NOT NULL,
        created_at DATETIME(6) NOT NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

    `CREATE TABLE IF NOT EXISTS user_roles (
        user_id CHAR(36) NOT NULL,
        role_id CHAR(36) NOT NULL,
        assigned_at DATETIME(6) NOT NULL,
        PRIMARY KEY (user_id, role_id),
        CONSTRAINT fk_ur_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
        CONSTRAINT fk_ur_role FOREIGN KEY (role_id) REFERENCES roles(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

    `CREATE TABLE IF NOT EXISTS role_permissions (
        role_id CHAR(36) NOT NULL,
        permission_id CHAR(36) NOT NULL,
        PRIMARY KEY (role_id, permission_id),
        CONSTRAINT fk_rp_role FOREIGN KEY (role_id) REFERENCES roles(id) ON DELETE CASCADE,
        CONSTRAINT fk_rp_perm FOREIGN KEY (permission_id) REFERENCES permissions(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

    `CREATE TABLE IF NOT EXISTS web_sessions (
        id CHAR(36) PRIMARY KEY,
        user_id CHAR(36) NOT NULL,
        session_hash CHAR(64) NOT NULL UNIQUE,
        csrf_token CHAR(64) NOT NULL,
        mfa_verified_at DATETIME(6) NULL,
        ip_address VARCHAR(45) NULL,
        user_agent VARCHAR(512) NULL,
        expires_at DATETIME(6) NOT NULL,
        last_seen_at DATETIME(6) NOT NULL,
        revoked_at DATETIME(6) NULL,
        created_at DATETIME(6) NOT NULL,
        KEY idx_ws_user_revoked (user_id, revoked_at),
        CONSTRAINT fk_ws_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

    `CREATE TABLE IF NOT EXISTS extension_authorization_requests (
        id CHAR(36) PRIMARY KEY,
        client_id VARCHAR(64) NOT NULL,
        redirect_uri VARCHAR(512) NOT NULL,
        code_challenge VARCHAR(255) NOT NULL,
        code_challenge_method VARCHAR(16) NOT NULL DEFAULT 'S256',
        state VARCHAR(255) NOT NULL,
        launch_token_hash CHAR(64) NOT NULL UNIQUE,
        launch_expires_at DATETIME(6) NOT NULL,
        launch_used_at DATETIME(6) NULL,
        tx_expires_at DATETIME(6) NOT NULL,
        user_id CHAR(36) NULL,
        created_at DATETIME(6) NOT NULL,
        KEY idx_ear_launch_exp (launch_expires_at)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

    `CREATE TABLE IF NOT EXISTS extension_authorization_codes (
        id CHAR(36) PRIMARY KEY,
        tx_id CHAR(36) NOT NULL,
        user_id CHAR(36) NOT NULL,
        code_hash CHAR(64) NOT NULL UNIQUE,
        client_id VARCHAR(64) NOT NULL,
        redirect_uri VARCHAR(512) NOT NULL,
        code_challenge VARCHAR(255) NOT NULL,
        expires_at DATETIME(6) NOT NULL,
        used_at DATETIME(6) NULL,
        created_at DATETIME(6) NOT NULL,
        KEY idx_eac_expires (expires_at),
        CONSTRAINT fk_eac_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

    `CREATE TABLE IF NOT EXISTS extension_devices (
        id CHAR(36) PRIMARY KEY,
        user_id CHAR(36) NOT NULL,
        device_name VARCHAR(255) NOT NULL,
        platform VARCHAR(64) NOT NULL,
        extension_version VARCHAR(64) NOT NULL,
        device_fingerprint_hash CHAR(64) NOT NULL,
        is_active BOOLEAN NOT NULL DEFAULT TRUE,
        last_seen_at DATETIME(6) NOT NULL,
        created_at DATETIME(6) NOT NULL,
        revoked_at DATETIME(6) NULL,
        UNIQUE KEY uq_device_user_fp (user_id, device_fingerprint_hash),
        KEY idx_ed_user_active (user_id, is_active),
        CONSTRAINT fk_ed_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

    `CREATE TABLE IF NOT EXISTS extension_refresh_tokens (
        id CHAR(36) PRIMARY KEY,
        user_id CHAR(36) NOT NULL,
        device_id CHAR(36) NOT NULL,
        token_hash CHAR(64) NOT NULL UNIQUE,
        family_id CHAR(36) NOT NULL,
        parent_token_id CHAR(36) NULL,
        expires_at DATETIME(6) NOT NULL,
        used_at DATETIME(6) NULL,
        revoked_at DATETIME(6) NULL,
        created_at DATETIME(6) NOT NULL,
        KEY idx_ert_family (family_id),
        KEY idx_ert_device (device_id),
        CONSTRAINT fk_ert_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
        CONSTRAINT fk_ert_device FOREIGN KEY (device_id) REFERENCES extension_devices(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

    `CREATE TABLE IF NOT EXISTS subscription_plans (
        id CHAR(36) PRIMARY KEY,
        name VARCHAR(120) NOT NULL,
        code VARCHAR(64) NOT NULL UNIQUE,
        price_cents INT NOT NULL DEFAULT 0,
        currency VARCHAR(8) NOT NULL DEFAULT 'usd',
        billing_interval VARCHAR(32) NOT NULL DEFAULT 'month',
        stripe_price_id VARCHAR(128) NULL,
        device_limit INT NOT NULL DEFAULT 1,
        storage_limit_mb INT NOT NULL DEFAULT 100,
        description VARCHAR(512) NULL,
        is_active BOOLEAN NOT NULL DEFAULT TRUE,
        created_at DATETIME(6) NOT NULL,
        updated_at DATETIME(6) NOT NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

    `CREATE TABLE IF NOT EXISTS subscriptions (
        id CHAR(36) PRIMARY KEY,
        user_id CHAR(36) NOT NULL,
        plan_id CHAR(36) NOT NULL,
        stripe_customer_id VARCHAR(128) NULL,
        stripe_subscription_id VARCHAR(128) NULL,
        status VARCHAR(32) NOT NULL DEFAULT 'active',
        current_period_start DATETIME(6) NULL,
        current_period_end DATETIME(6) NULL,
        cancel_at_period_end BOOLEAN NOT NULL DEFAULT FALSE,
        trial_end DATETIME(6) NULL,
        created_at DATETIME(6) NOT NULL,
        updated_at DATETIME(6) NOT NULL,
        KEY idx_sub_user_status (user_id, status),
        KEY idx_sub_stripe (stripe_subscription_id),
        CONSTRAINT fk_sub_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
        CONSTRAINT fk_sub_plan FOREIGN KEY (plan_id) REFERENCES subscription_plans(id)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

    `CREATE TABLE IF NOT EXISTS plan_features (
        id CHAR(36) PRIMARY KEY,
        plan_id CHAR(36) NOT NULL,
        feature_key VARCHAR(64) NOT NULL,
        is_enabled BOOLEAN NOT NULL DEFAULT FALSE,
        limit_value INT NULL,
        created_at DATETIME(6) NOT NULL,
        updated_at DATETIME(6) NOT NULL,
        UNIQUE KEY uq_pf_plan_feature (plan_id, feature_key),
        CONSTRAINT fk_pf_plan FOREIGN KEY (plan_id) REFERENCES subscription_plans(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

    `CREATE TABLE IF NOT EXISTS user_entitlements (
        id CHAR(36) PRIMARY KEY,
        user_id CHAR(36) NOT NULL,
        feature_key VARCHAR(64) NOT NULL,
        is_enabled BOOLEAN NOT NULL DEFAULT FALSE,
        limit_value INT NULL,
        source VARCHAR(32) NOT NULL DEFAULT 'plan',
        expires_at DATETIME(6) NULL,
        updated_at DATETIME(6) NOT NULL,
        UNIQUE KEY uq_ue_user_feature (user_id, feature_key),
        CONSTRAINT fk_ue_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

    `CREATE TABLE IF NOT EXISTS payments (
        id CHAR(36) PRIMARY KEY,
        user_id CHAR(36) NOT NULL,
        subscription_id CHAR(36) NULL,
        stripe_payment_intent_id VARCHAR(128) NULL,
        stripe_invoice_id VARCHAR(128) NULL,
        amount_cents INT NOT NULL,
        currency VARCHAR(8) NOT NULL DEFAULT 'usd',
        status VARCHAR(32) NOT NULL,
        paid_at DATETIME(6) NULL,
        created_at DATETIME(6) NOT NULL,
        KEY idx_pay_user (user_id),
        CONSTRAINT fk_pay_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

    `CREATE TABLE IF NOT EXISTS stripe_webhook_events (
        id CHAR(36) PRIMARY KEY,
        stripe_event_id VARCHAR(128) NOT NULL UNIQUE,
        event_type VARCHAR(128) NOT NULL,
        processed_at DATETIME(6) NOT NULL,
        status VARCHAR(32) NOT NULL,
        payload_reference VARCHAR(255) NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

    `CREATE TABLE IF NOT EXISTS parental_control_policies (
        id CHAR(36) PRIMARY KEY,
        user_id CHAR(36) NOT NULL UNIQUE,
        guardian_user_id CHAR(36) NULL,
        is_enabled BOOLEAN NOT NULL DEFAULT FALSE,
        restricted_features_json JSON NOT NULL,
        daily_usage_limit_minutes INT NULL,
        content_filter_level VARCHAR(32) NOT NULL DEFAULT 'moderate',
        updated_at DATETIME(6) NOT NULL,
        CONSTRAINT fk_pcp_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

    `CREATE TABLE IF NOT EXISTS trusted_contacts (
        id CHAR(36) PRIMARY KEY,
        user_id CHAR(36) NOT NULL,
        contact_name VARCHAR(255) NOT NULL,
        contact_email VARCHAR(255) NOT NULL,
        relationship VARCHAR(64) NOT NULL,
        status VARCHAR(32) NOT NULL DEFAULT 'pending',
        verification_token_hash CHAR(64) NULL,
        created_at DATETIME(6) NOT NULL,
        verified_at DATETIME(6) NULL,
        KEY idx_tc_user (user_id),
        CONSTRAINT fk_tc_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

    `CREATE TABLE IF NOT EXISTS usage_metrics (
        id CHAR(36) PRIMARY KEY,
        user_id CHAR(36) NOT NULL,
        feature_key VARCHAR(64) NOT NULL,
        period_date DATE NOT NULL,
        request_count INT NOT NULL DEFAULT 0,
        tokens_used INT NOT NULL DEFAULT 0,
        updated_at DATETIME(6) NOT NULL,
        UNIQUE KEY uq_usage_user_feat_date (user_id, feature_key, period_date),
        CONSTRAINT fk_um_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

    `CREATE TABLE IF NOT EXISTS user_preferences (
        id CHAR(36) PRIMARY KEY,
        user_id CHAR(36) NOT NULL UNIQUE,
        general_json JSON NOT NULL,
        appearance_json JSON NOT NULL,
        notifications_json JSON NOT NULL,
        voice_json JSON NOT NULL,
        personalization_json JSON NOT NULL,
        pets_json JSON NOT NULL,
        keyboard_json JSON NOT NULL,
        updated_at DATETIME(6) NOT NULL,
        CONSTRAINT fk_up_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

    `CREATE TABLE IF NOT EXISTS system_settings (
        setting_key VARCHAR(128) PRIMARY KEY,
        value_json JSON NOT NULL,
        updated_by CHAR(36) NULL,
        updated_at DATETIME(6) NOT NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

    `CREATE TABLE IF NOT EXISTS notification_logs (
        id CHAR(36) PRIMARY KEY,
        user_id CHAR(36) NOT NULL,
        channel VARCHAR(32) NOT NULL,
        category VARCHAR(64) NOT NULL,
        subject VARCHAR(255) NOT NULL,
        status VARCHAR(32) NOT NULL,
        created_at DATETIME(6) NOT NULL,
        KEY idx_nl_user_created (user_id, created_at),
        CONSTRAINT fk_nl_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

    `CREATE TABLE IF NOT EXISTS ai_conversations (
        id CHAR(36) PRIMARY KEY,
        user_id CHAR(36) NOT NULL,
        title VARCHAR(255) NOT NULL,
        summary_text TEXT NULL,
        is_archived BOOLEAN NOT NULL DEFAULT FALSE,
        archived_at DATETIME(6) NULL,
        deleted_at DATETIME(6) NULL,
        created_at DATETIME(6) NOT NULL,
        updated_at DATETIME(6) NOT NULL,
        KEY idx_ac_user_arch_upd (user_id, is_archived, updated_at),
        CONSTRAINT fk_ac_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

    `CREATE TABLE IF NOT EXISTS user_storage_files (
        id CHAR(36) PRIMARY KEY,
        user_id CHAR(36) NOT NULL,
        file_name VARCHAR(255) NOT NULL,
        storage_key VARCHAR(128) NOT NULL UNIQUE,
        mime_type VARCHAR(128) NOT NULL,
        size_bytes BIGINT NOT NULL,
        sha256_checksum CHAR(64) NOT NULL,
        created_at DATETIME(6) NOT NULL,
        deleted_at DATETIME(6) NULL,
        KEY idx_usf_user_del (user_id, deleted_at),
        CONSTRAINT fk_usf_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

    `CREATE TABLE IF NOT EXISTS storage_objects (
        storage_key VARCHAR(128) PRIMARY KEY,
        content_blob LONGBLOB NOT NULL,
        created_at DATETIME(6) NOT NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

    `CREATE TABLE IF NOT EXISTS data_privacy_controls (
        id CHAR(36) PRIMARY KEY,
        user_id CHAR(36) NOT NULL UNIQUE,
        allow_telemetry BOOLEAN NOT NULL DEFAULT TRUE,
        allow_model_training BOOLEAN NOT NULL DEFAULT FALSE,
        chat_retention_days INT NOT NULL DEFAULT 90,
        updated_at DATETIME(6) NOT NULL,
        CONSTRAINT fk_dpc_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

    `CREATE TABLE IF NOT EXISTS data_export_jobs (
        id CHAR(36) PRIMARY KEY,
        user_id CHAR(36) NOT NULL,
        status VARCHAR(32) NOT NULL DEFAULT 'queued',
        download_key VARCHAR(128) NULL,
        expires_at DATETIME(6) NULL,
        created_at DATETIME(6) NOT NULL,
        KEY idx_dej_user (user_id),
        CONSTRAINT fk_dej_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

    `CREATE TABLE IF NOT EXISTS login_history (
        id CHAR(36) PRIMARY KEY,
        user_id CHAR(36) NULL,
        email VARCHAR(255) NULL,
        provider VARCHAR(32) NOT NULL,
        surface VARCHAR(32) NOT NULL DEFAULT 'web',
        status VARCHAR(32) NOT NULL,
        ip_address VARCHAR(45) NULL,
        user_agent VARCHAR(512) NULL,
        created_at DATETIME(6) NOT NULL,
        KEY idx_lh_user_created (user_id, created_at)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

    `CREATE TABLE IF NOT EXISTS audit_logs (
        id CHAR(36) PRIMARY KEY,
        actor_user_id CHAR(36) NULL,
        target_user_id CHAR(36) NULL,
        action VARCHAR(128) NOT NULL,
        resource_type VARCHAR(64) NOT NULL,
        resource_id VARCHAR(64) NULL,
        details_json JSON NULL,
        ip_address VARCHAR(45) NULL,
        created_at DATETIME(6) NOT NULL,
        KEY idx_al_actor_created (actor_user_id, created_at),
        KEY idx_al_target_created (target_user_id, created_at)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

    `CREATE TABLE IF NOT EXISTS security_events (
        id CHAR(36) PRIMARY KEY,
        event_type VARCHAR(64) NOT NULL,
        severity VARCHAR(16) NOT NULL,
        user_id CHAR(36) NULL,
        ip_address VARCHAR(45) NULL,
        user_agent VARCHAR(512) NULL,
        request_path VARCHAR(255) NULL,
        metadata_json JSON NULL,
        created_at DATETIME(6) NOT NULL,
        KEY idx_se_type_created (event_type, created_at),
        KEY idx_se_ip_created (ip_address, created_at)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

    `CREATE TABLE IF NOT EXISTS ephemeral_kv_store (
        kv_key VARCHAR(255) PRIMARY KEY,
        kv_value TEXT NOT NULL,
        expires_at DATETIME(6) NOT NULL,
        created_at DATETIME(6) NOT NULL,
        KEY idx_ekv_expires (expires_at)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

    `CREATE TABLE IF NOT EXISTS rate_limit_counters (
        bucket_key VARCHAR(255) PRIMARY KEY,
        window_start_ms BIGINT NOT NULL,
        hit_count INT NOT NULL DEFAULT 0,
        expires_at DATETIME(6) NOT NULL,
        KEY idx_rlc_expires (expires_at)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

    `CREATE TABLE IF NOT EXISTS token_revocation_list (
        jti CHAR(36) PRIMARY KEY,
        user_id CHAR(36) NOT NULL,
        expires_at DATETIME(6) NOT NULL,
        created_at DATETIME(6) NOT NULL,
        KEY idx_trl_expires (expires_at)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
];

const DOWN_TABLES = [
    "token_revocation_list",
    "rate_limit_counters",
    "ephemeral_kv_store",
    "security_events",
    "audit_logs",
    "login_history",
    "data_export_jobs",
    "data_privacy_controls",
    "storage_objects",
    "user_storage_files",
    "ai_conversations",
    "notification_logs",
    "system_settings",
    "user_preferences",
    "usage_metrics",
    "trusted_contacts",
    "parental_control_policies",
    "stripe_webhook_events",
    "payments",
    "user_entitlements",
    "plan_features",
    "subscriptions",
    "subscription_plans",
    "extension_refresh_tokens",
    "extension_devices",
    "extension_authorization_codes",
    "extension_authorization_requests",
    "web_sessions",
    "role_permissions",
    "user_roles",
    "permissions",
    "roles",
    "magic_login_tokens",
    "mfa_credentials",
    "oauth_accounts",
    "users",
];

export async function up0001(db: QueryExecutor): Promise<void> {
    for (const stmt of UP_STATEMENTS) {
        await db.executeSql(stmt);
    }
}

export async function down0001(db: QueryExecutor): Promise<void> {
    for (const table of DOWN_TABLES) {
        await db.executeSql(`DROP TABLE IF EXISTS \`${table}\``);
    }
}

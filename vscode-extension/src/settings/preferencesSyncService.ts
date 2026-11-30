import type { ApiClient } from "../api/apiClient";
import { QDB_ENDPOINTS } from "../api/endpoints";

export interface SyncedAppPreferences {
    general: Record<string, unknown>;
    appearance: Record<string, unknown>;
    notifications: Record<string, unknown>;
    voice: Record<string, unknown>;
    personalization: Record<string, unknown>;
    pets: Record<string, unknown>;
    keyboard: Record<string, unknown>;
}

export class PreferencesSyncService {
    private latest?: SyncedAppPreferences;

    constructor(private readonly apiClient: ApiClient) {}

    async fetchPreferences(): Promise<SyncedAppPreferences> {
        const prefs = await this.apiClient.requestProtected<SyncedAppPreferences>(
            "GET",
            QDB_ENDPOINTS.extensionPreferences,
        );
        this.latest = prefs;
        return prefs;
    }

    getLatest(): SyncedAppPreferences | undefined {
        return this.latest;
    }
}

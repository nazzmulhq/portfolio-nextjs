import type { ApiClient } from "../api/apiClient";
import { QDB_ENDPOINTS } from "../api/endpoints";

export interface FeatureEntitlementState {
    enabled: boolean;
    daily_limit?: number | null;
    used_today?: number;
    source?: string;
}

export interface ExtensionEntitlementsDto {
    subscription: {
        plan: string;
        planName: string;
        status: string;
        expiresAt: string | null;
        cancelAtPeriodEnd: boolean;
    };
    features: Record<string, FeatureEntitlementState>;
    device: {
        active: boolean;
        device_limit: number;
        active_devices_count: number;
    };
    storage: {
        used_mb: number;
        limit_mb: number;
    };
}

export class EntitlementService {
    private cached: ExtensionEntitlementsDto | null = null;

    constructor(private readonly apiClient: ApiClient) {}

    async refresh(): Promise<ExtensionEntitlementsDto> {
        const fresh = await this.apiClient.requestProtected<ExtensionEntitlementsDto>(
            "GET",
            QDB_ENDPOINTS.extensionEntitlements,
        );
        this.cached = fresh;
        return fresh;
    }

    getCached(): ExtensionEntitlementsDto | null {
        return this.cached;
    }

    clear(): void {
        this.cached = null;
    }
}

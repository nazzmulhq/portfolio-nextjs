import type { ApiClient } from "../api/apiClient";
import { QDB_ENDPOINTS } from "../api/endpoints";

export interface SubscriptionSummaryDto {
    planCode: string;
    planName: string;
    status: string;
    deviceLimit: number;
    storageLimitMb: number;
    expiresAt: string | null;
    cancelAtPeriodEnd: boolean;
}

export class SubscriptionService {
    constructor(private readonly apiClient: ApiClient) {}

    async getMySubscription(): Promise<SubscriptionSummaryDto> {
        return this.apiClient.requestProtected<SubscriptionSummaryDto>(
            "GET",
            QDB_ENDPOINTS.subscriptionMe,
        );
    }
}

export type AuthState =
    | "initializing"
    | "checking"
    | "authenticated"
    | "refreshing"
    | "unauthenticated"
    | "offline"
    | "session_expired"
    | "account_suspended"
    | "subscription_expired"
    | "feature_denied";

export type AuthStateListener = (state: AuthState) => void;

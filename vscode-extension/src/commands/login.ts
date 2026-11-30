import type { AuthService } from "../auth/authService";

export function createLoginCommandHandler(authService: AuthService) {
    return async () => {
        await authService.login();
    };
}

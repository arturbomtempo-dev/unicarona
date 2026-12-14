import type { ExecutionContext } from '@nestjs/common';
import { ForbiddenException } from '@nestjs/common';
import { ActiveWalletGuard, ACTIVE_WALLET_REQUIRED_MESSAGE } from './active-wallet.guard.js';
import type { WalletsService } from './wallets.service.js';

function contextFor(userId: string) {
    return {
        switchToHttp: () => ({ getRequest: () => ({ user: { userId, sessionId: 's' } }) }),
    } as unknown as ExecutionContext;
}

function guardWith(hasActiveWallet: boolean) {
    const lookup = vi.fn().mockResolvedValue(hasActiveWallet);
    const walletsService = { hasActiveWallet: lookup } as unknown as WalletsService;
    return { guard: new ActiveWalletGuard(walletsService), lookup };
}

describe('ActiveWalletGuard', () => {
    it('lets a driver with an active wallet through', async () => {
        const { guard, lookup } = guardWith(true);

        await expect(guard.canActivate(contextFor('user-1'))).resolves.toBe(true);
        expect(lookup).toHaveBeenCalledWith('user-1');
    });

    it('blocks a driver without an active wallet with the reason', async () => {
        const { guard } = guardWith(false);

        const failure = await guard
            .canActivate(contextFor('user-1'))
            .catch((error: unknown) => error);

        expect(failure).toBeInstanceOf(ForbiddenException);
        expect((failure as ForbiddenException).message).toBe(ACTIVE_WALLET_REQUIRED_MESSAGE);
    });
});

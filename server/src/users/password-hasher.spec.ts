import { BCRYPT_COST, PasswordHasher } from './password-hasher.js';

describe('PasswordHasher', () => {
    const hasher = new PasswordHasher();

    it('stores a bcrypt hash with the configured cost, never the password', async () => {
        const hash = await hasher.hash('Carona@2026');

        expect(hash).not.toContain('Carona@2026');
        expect(hash).toMatch(new RegExp(`^\\$2b\\$${BCRYPT_COST}\\$.{53}$`));
    });

    it('uses a random salt, so the same password gives different hashes', async () => {
        const [first, second] = await Promise.all([
            hasher.hash('Carona@2026'),
            hasher.hash('Carona@2026'),
        ]);

        expect(first).not.toBe(second);
    });

    it('verifies the right password and rejects a wrong one', async () => {
        const hash = await hasher.hash('Carona@2026');

        await expect(hasher.verify('Carona@2026', hash)).resolves.toBe(true);
        await expect(hasher.verify('carona@2026', hash)).resolves.toBe(false);
    });
});

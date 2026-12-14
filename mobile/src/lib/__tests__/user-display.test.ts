import { firstName, formatPhone, userInitials } from '../user-display';

describe('userInitials', () => {
    it('uses the first letter of the first two words', () => {
        expect(userInitials('Bruno Andrade Silva')).toBe('BA');
    });

    it('handles a single word', () => {
        expect(userInitials('Bruno')).toBe('B');
    });

    it('handles undefined and empty names', () => {
        expect(userInitials(undefined)).toBe('');
        expect(userInitials('   ')).toBe('');
    });
});

describe('firstName', () => {
    it('returns the first word of the name', () => {
        expect(firstName('Bruno Andrade')).toBe('Bruno');
    });

    it('handles undefined and empty names', () => {
        expect(firstName(undefined)).toBe('');
        expect(firstName('')).toBe('');
    });
});

describe('formatPhone', () => {
    it('formats an 11-digit cell phone with DDD', () => {
        expect(formatPhone('31999999999')).toBe('(31) 99999-9999');
    });

    it('formats a 10-digit landline with DDD', () => {
        expect(formatPhone('3133334444')).toBe('(31) 3333-4444');
    });

    it('strips a leading 55 before formatting', () => {
        expect(formatPhone('5531999999999')).toBe('(31) 99999-9999');
    });

    it('returns the original value when it does not match a known length', () => {
        expect(formatPhone('123')).toBe('123');
    });
});

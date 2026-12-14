export function userInitials(name: string | undefined): string {
    const words = (name ?? '').trim().split(/\s+/).filter(Boolean);
    return words
        .slice(0, 2)
        .map((word) => word[0]!)
        .join('')
        .toLocaleUpperCase('pt-BR');
}

export function firstName(name: string | undefined): string {
    return (name ?? '').trim().split(/\s+/)[0] ?? '';
}

export function formatPhone(phone: string): string {
    const digits = phone.replace(/\D/g, '').replace(/^55(?=\d{10,11}$)/, '');
    if (digits.length === 11) {
        return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
    }
    if (digits.length === 10) {
        return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
    }
    return phone;
}

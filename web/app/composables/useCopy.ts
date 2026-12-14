export function useCopy() {
    const copied = ref<string | null>(null);

    async function copy(text: string) {
        const copiedToClipboard = await Promise.resolve()
            .then(() => navigator.clipboard.writeText(text))
            .then(
                () => true,
                () => false
            );
        if (!copiedToClipboard) return;

        copied.value = text;
        setTimeout(() => {
            if (copied.value === text) copied.value = null;
        }, 1500);
    }

    return { copied, copy };
}

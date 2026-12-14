<script setup lang="ts">
import { Toaster } from 'vue-sonner';
import 'vue-sonner/style.css';

const colorMode = useColorMode();

const TOKEN_STYLE = {
    '--normal-bg': 'var(--popover)',
    '--normal-text': 'var(--popover-foreground)',
    '--normal-border': 'var(--border)',
    '--border-radius': 'var(--radius-2xl)',
};

const TOAST_OPTIONS = {
    closeButtonAriaLabel: 'Fechar aviso',
    classes: {
        toast: 'font-sans shadow-glass-dialog',
        title: 'text-sm font-bold',
        description: 'text-sm text-muted-foreground',
        success: '[&_[data-icon]]:text-success',
        error: '[&_[data-icon]]:text-destructive',
    },
};
</script>

<template>
    <ClientOnly>
        <Toaster
            position="top-center"
            close-button
            :theme="colorMode.value === 'dark' ? 'dark' : 'light'"
            :style="TOKEN_STYLE"
            :toast-options="TOAST_OPTIONS"
        />
    </ClientOnly>
</template>

<script setup lang="ts">
import { LoaderCircle, LogOut } from '@lucide/vue';
import { toast } from 'vue-sonner';
import { getErrorMessage } from '@/lib/api-client';
import { LOGIN_ROUTE } from '@/lib/auth-redirect';

defineProps<{ compact?: boolean }>();

const { signOut } = useAuth();
const leaving = ref(false);

async function onSignOut() {
    if (leaving.value) return;
    leaving.value = true;

    try {
        await signOut();
        toast.success('Você saiu da sua conta.');
        await navigateTo(LOGIN_ROUTE, { replace: true });
    } catch (error) {
        toast.error('Não foi possível sair.', { description: getErrorMessage(error) });
    } finally {
        leaving.value = false;
    }
}
</script>

<template>
    <Button
        v-if="compact"
        variant="ghost"
        size="icon"
        aria-label="Sair da conta"
        :disabled="leaving"
        :aria-busy="leaving"
        @click="onSignOut"
    >
        <LoaderCircle v-if="leaving" class="animate-spin" aria-hidden="true" />
        <LogOut v-else aria-hidden="true" />
    </Button>
    <Button
        v-else
        variant="ghost"
        class="w-full justify-start gap-3 px-4 text-muted-foreground"
        :disabled="leaving"
        :aria-busy="leaving"
        @click="onSignOut"
    >
        <LoaderCircle v-if="leaving" class="size-5 animate-spin" aria-hidden="true" />
        <LogOut v-else class="size-5" aria-hidden="true" />
        {{ leaving ? 'Saindo...' : 'Sair' }}
    </Button>
</template>

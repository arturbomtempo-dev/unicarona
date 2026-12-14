<script setup lang="ts">
import { getErrorMessage } from '@/lib/api-client';
import { LOGIN_ROUTE } from '@/lib/auth-redirect';
import { deleteAccount } from '@/lib/users-api';
import { CircleHelp, LoaderCircle, LogOut, Trash2 } from '@lucide/vue';
import { toast } from 'vue-sonner';

const props = defineProps<{ userId: string }>();

const api = useApi();
const { signOut, forgetSession } = useAuth();
const leaving = ref(false);
const deleting = ref(false);
const deleteError = ref<string | null>(null);
const confirmOpen = ref(false);
const helpOpen = ref(false);
const deleteDialogOpen = computed({
    get: () => confirmOpen.value,
    set: (value: boolean) => {
        if (!deleting.value) confirmOpen.value = value;
    },
});

const rowClass =
    'flex h-control-lg w-full items-center gap-3 rounded-full px-4 text-base font-medium transition-colors disabled:opacity-50';

watch(confirmOpen, (value) => {
    if (value) deleteError.value = null;
});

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

async function onDelete() {
    if (deleting.value) return;
    deleteError.value = null;
    deleting.value = true;
    try {
        await deleteAccount(api, props.userId);
        confirmOpen.value = false;
        forgetSession();
        toast.success('Sua conta foi excluída.', {
            description: 'Seus dados e sua foto foram apagados.',
        });
        await navigateTo(LOGIN_ROUTE, { replace: true });
    } catch (error) {
        deleteError.value = getErrorMessage(error);
    } finally {
        deleting.value = false;
    }
}
</script>

<template>
    <section
        class="flex flex-col justify-center gap-1 rounded-3xl p-3 glass-card"
        aria-label="Conta"
    >
        <button
            type="button"
            :class="[rowClass, 'text-foreground hover:bg-accent']"
            @click="helpOpen = true"
        >
            <CircleHelp class="size-5" aria-hidden="true" />
            Central de ajuda
        </button>

        <button
            type="button"
            :class="[rowClass, 'text-foreground hover:bg-accent']"
            :disabled="leaving"
            :aria-busy="leaving"
            @click="onSignOut"
        >
            <LoaderCircle v-if="leaving" class="size-5 animate-spin" aria-hidden="true" />
            <LogOut v-else class="size-5" aria-hidden="true" />
            {{ leaving ? 'Saindo...' : 'Sair da conta' }}
        </button>

        <AlertDialog v-model:open="deleteDialogOpen">
            <AlertDialogTrigger as-child>
                <button
                    type="button"
                    :class="[rowClass, 'text-destructive hover:bg-destructive/10']"
                >
                    <Trash2 class="size-5" aria-hidden="true" />
                    Excluir conta
                </button>
            </AlertDialogTrigger>
            <AlertDialogContent>
                <AlertDialogHeader>
                    <AlertDialogTitle>Excluir sua conta?</AlertDialogTitle>
                    <AlertDialogDescription>
                        Seus dados e sua foto são apagados para sempre e você sai de todos os
                        aparelhos. Não é possível desfazer.
                    </AlertDialogDescription>
                </AlertDialogHeader>
                <p v-if="deleteError" class="text-sm text-destructive" role="alert">
                    {{ deleteError }}
                </p>
                <AlertDialogFooter class="gap-2">
                    <AlertDialogCancel :disabled="deleting">Cancelar</AlertDialogCancel>
                    <Button
                        type="button"
                        variant="destructive"
                        :disabled="deleting"
                        :aria-busy="deleting"
                        @click="onDelete"
                    >
                        <LoaderCircle v-if="deleting" class="animate-spin" aria-hidden="true" />
                        {{ deleting ? 'Excluindo...' : 'Excluir conta' }}
                    </Button>
                </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>

        <HelpCenterDialog v-model:open="helpOpen" />
    </section>
</template>

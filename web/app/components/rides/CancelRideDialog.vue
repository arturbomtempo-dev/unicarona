<script setup lang="ts">
import { getErrorMessage } from '@/lib/api-client';
import { cancelRide, type Ride } from '@/lib/rides-api';
import { LoaderCircle, TriangleAlert } from '@lucide/vue';
import { toast } from 'vue-sonner';

const props = defineProps<{ ride: Ride | null }>();
const emit = defineEmits<{ cancelled: [ride: Ride] }>();
const open = defineModel<boolean>('open', { required: true });

const api = useApi();
const cancelling = ref(false);
const cancelError = ref<string | null>(null);
const confirmationOpen = computed({
    get: () => open.value,
    set: (value: boolean) => {
        if (!cancelling.value) open.value = value;
    },
});

watch(open, (value) => {
    if (value) cancelError.value = null;
});

async function onConfirm() {
    const ride = props.ride;
    if (!ride || cancelling.value) return;

    cancelError.value = null;
    cancelling.value = true;
    try {
        const cancelled = await cancelRide(api, ride.id);
        toast.success('Carona cancelada.');
        emit('cancelled', cancelled);
        open.value = false;
    } catch (cause) {
        cancelError.value = getErrorMessage(cause);
    } finally {
        cancelling.value = false;
    }
}
</script>

<template>
    <AlertDialog v-model:open="confirmationOpen">
        <AlertDialogContent>
            <AlertDialogHeader>
                <div
                    class="mb-2 flex size-12 items-center justify-center rounded-full bg-destructive/10"
                >
                    <TriangleAlert class="size-6 text-destructive" aria-hidden="true" />
                </div>
                <AlertDialogTitle>Cancelar esta carona?</AlertDialogTitle>
                <AlertDialogDescription>
                    Ela deixa de aparecer na busca e não pode mais ser solicitada nem editada. Não é
                    possível desfazer.
                </AlertDialogDescription>
            </AlertDialogHeader>
            <p v-if="cancelError" class="text-sm text-destructive" role="alert">
                {{ cancelError }}
            </p>
            <AlertDialogFooter class="gap-2">
                <AlertDialogCancel :disabled="cancelling">Voltar</AlertDialogCancel>
                <Button
                    type="button"
                    variant="destructive"
                    :disabled="cancelling"
                    :aria-busy="cancelling"
                    @click="onConfirm"
                >
                    <LoaderCircle v-if="cancelling" class="animate-spin" aria-hidden="true" />
                    {{ cancelling ? 'Cancelando...' : 'Cancelar carona' }}
                </Button>
            </AlertDialogFooter>
        </AlertDialogContent>
    </AlertDialog>
</template>

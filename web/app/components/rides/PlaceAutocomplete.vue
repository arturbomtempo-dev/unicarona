<script setup lang="ts">
import { MIN_PLACE_QUERY_LENGTH, searchPlaces, type PlaceSuggestion } from '@/lib/places-api';
import { LoaderCircle, MapPin } from '@lucide/vue';

const SEARCH_DELAY_MS = 400;

const props = defineProps<{
    id: string;
    placeholder?: string;
    invalid?: boolean;
    describedBy?: string;
}>();

const emit = defineEmits<{ blur: [] }>();

const selected = defineModel<PlaceSuggestion | null>({ required: true });

const api = useApi();
const text = ref(selected.value?.label ?? '');
const suggestions = ref<PlaceSuggestion[]>([]);
const open = ref(false);
const loading = ref(false);
const notice = ref('');
const activeIndex = ref(-1);
const listId = `${props.id}-sugestoes`;
let timer: ReturnType<typeof setTimeout> | undefined;
let latestSearch = 0;

watch(selected, (place, previous) => {
    if (place) text.value = place.label;
    else if (previous && text.value === previous.label) text.value = '';
});

function onInput(value: string | number) {
    text.value = String(value);
    if (selected.value) selected.value = null;
    clearTimeout(timer);
    activeIndex.value = -1;

    const query = text.value.trim();
    if (query.length < MIN_PLACE_QUERY_LENGTH) {
        latestSearch++;
        suggestions.value = [];
        notice.value = '';
        loading.value = false;
        open.value = false;
        return;
    }

    loading.value = true;
    open.value = true;
    timer = setTimeout(() => search(query), SEARCH_DELAY_MS);
}

async function search(query: string) {
    const searchId = ++latestSearch;
    const result = await searchPlaces(api, query);
    if (searchId !== latestSearch) return;

    loading.value = false;
    if (result.status === 'unavailable') {
        suggestions.value = [];
        notice.value = result.message;
        return;
    }
    suggestions.value = result.suggestions;
    notice.value = result.suggestions.length
        ? ''
        : 'Nenhum endereço encontrado. Tente com o nome da rua ou do bairro.';
}

function choose(place: PlaceSuggestion) {
    selected.value = place;
    text.value = place.label;
    open.value = false;
    activeIndex.value = -1;
}

function onKeydown(event: KeyboardEvent) {
    if (!open.value || !suggestions.value.length) return;
    if (event.key === 'ArrowDown') {
        event.preventDefault();
        activeIndex.value = (activeIndex.value + 1) % suggestions.value.length;
    } else if (event.key === 'ArrowUp') {
        event.preventDefault();
        activeIndex.value =
            (activeIndex.value - 1 + suggestions.value.length) % suggestions.value.length;
    } else if (event.key === 'Enter' && activeIndex.value >= 0) {
        event.preventDefault();
        const place = suggestions.value[activeIndex.value];
        if (place) choose(place);
    } else if (event.key === 'Escape') {
        open.value = false;
    }
}

function onBlur() {
    setTimeout(() => {
        open.value = false;
        emit('blur');
    }, 150);
}

onBeforeUnmount(() => clearTimeout(timer));
</script>

<template>
    <div class="relative">
        <MapPin
            class="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
        />
        <Input
            :id="id"
            :model-value="text"
            class="pl-11"
            role="combobox"
            autocomplete="off"
            aria-autocomplete="list"
            :aria-expanded="open"
            :aria-controls="listId"
            :aria-activedescendant="activeIndex >= 0 ? `${listId}-${activeIndex}` : undefined"
            :aria-invalid="invalid"
            :aria-describedby="describedBy"
            :placeholder="placeholder"
            @update:model-value="onInput"
            @keydown="onKeydown"
            @blur="onBlur"
        />

        <div
            v-show="open"
            class="absolute inset-x-0 top-full z-20 mt-2 flex flex-col overflow-hidden rounded-2xl border border-border bg-popover text-popover-foreground shadow-primary"
        >
            <p
                v-if="loading"
                class="flex items-center gap-2 px-4 py-3 text-sm text-muted-foreground"
                role="status"
            >
                <LoaderCircle class="size-4 animate-spin" aria-hidden="true" />
                Buscando endereços...
            </p>
            <p v-else-if="notice" class="px-4 py-3 text-sm text-muted-foreground" role="status">
                {{ notice }}
            </p>
            <ul v-else :id="listId" role="listbox" class="flex flex-col py-1">
                <li
                    v-for="(place, index) in suggestions"
                    :id="`${listId}-${index}`"
                    :key="place.id"
                    role="option"
                    :aria-selected="index === activeIndex"
                    :class="[
                        'flex flex-col gap-0.5 px-4 py-2.5 hover:bg-accent',
                        index === activeIndex && 'bg-accent',
                    ]"
                    @mousedown.prevent="choose(place)"
                >
                    <span class="text-sm font-bold text-foreground">{{ place.label }}</span>
                    <span v-if="place.description" class="text-xs text-muted-foreground">
                        {{ place.description }}
                    </span>
                </li>
            </ul>
        </div>
    </div>
</template>

<script setup lang="ts">
import { cn } from '@/lib/utils';
import { getLocalTimeZone, parseDate, today, type DateValue } from '@internationalized/date';
import { CalendarDays, ChevronLeft, ChevronRight } from '@lucide/vue';
import {
    CalendarCell,
    CalendarCellTrigger,
    CalendarGrid,
    CalendarGridBody,
    CalendarGridHead,
    CalendarGridRow,
    CalendarHeadCell,
    CalendarHeader,
    CalendarHeading,
    CalendarNext,
    CalendarPrev,
    CalendarRoot,
    PopoverAnchor,
    PopoverContent,
    PopoverPortal,
    PopoverRoot,
    PopoverTrigger,
} from 'reka-ui';
import type { HTMLAttributes } from 'vue';

const props = withDefaults(
    defineProps<{
        id?: string;
        min?: string;
        placeholder?: string;
        invalid?: boolean;
        describedBy?: string;
        class?: HTMLAttributes['class'];
    }>(),
    { placeholder: 'dd/mm/aaaa' }
);

const emit = defineEmits<{ blur: [] }>();
const model = defineModel<string>({ required: true });
const open = ref(false);

const value = computed<DateValue | undefined>(() =>
    model.value ? parseDate(model.value) : undefined
);
const minValue = computed(() => (props.min ? parseDate(props.min) : today(getLocalTimeZone())));
const text = ref('');

function toText(iso: string): string {
    const [year, month, day] = iso.split('-');
    return iso ? `${day}/${month}/${year}` : '';
}

function maskDate(raw: string): string {
    const digits = raw.replace(/\D/g, '').slice(0, 8);
    return [digits.slice(0, 2), digits.slice(2, 4), digits.slice(4)].filter(Boolean).join('/');
}

function parseTyped(typed: string): DateValue | null {
    const digits = typed.replace(/\D/g, '');
    if (digits.length !== 8) return null;
    try {
        const date = parseDate(`${digits.slice(4)}-${digits.slice(2, 4)}-${digits.slice(0, 2)}`);
        return date.compare(minValue.value) < 0 ? null : date;
    } catch {
        return null;
    }
}

watch(
    model,
    (iso) => {
        if (parseTyped(text.value)?.toString() !== iso) text.value = toText(iso);
    },
    { immediate: true }
);

function onType(raw: string | number) {
    text.value = maskDate(String(raw));
    model.value = parseTyped(text.value)?.toString() ?? '';
}

function select(date: DateValue | undefined) {
    if (!date) return;
    model.value = date.toString();
    open.value = false;
}
</script>

<template>
    <PopoverRoot v-model:open="open">
        <PopoverAnchor as-child>
            <div :class="cn('relative', props.class)">
                <Input
                    :id="id"
                    :model-value="text"
                    inputmode="numeric"
                    maxlength="10"
                    autocomplete="off"
                    class="pr-12"
                    :placeholder="placeholder"
                    :aria-invalid="invalid"
                    :aria-describedby="describedBy"
                    @update:model-value="onType"
                    @blur="emit('blur')"
                />
                <PopoverTrigger
                    class="absolute top-1/2 right-1 flex size-control-md -translate-y-1/2 items-center justify-center rounded-full text-muted-foreground hover:bg-accent hover:text-foreground"
                    aria-label="Abrir calendário"
                >
                    <CalendarDays class="size-5" aria-hidden="true" />
                </PopoverTrigger>
            </div>
        </PopoverAnchor>
        <PopoverPortal>
            <PopoverContent
                align="start"
                :side-offset="8"
                class="z-50 w-80 rounded-3xl border border-border bg-background p-4 text-foreground shadow-primary"
            >
                <CalendarRoot
                    v-slot="{ weekDays, grid }"
                    :model-value="value"
                    :min-value="minValue"
                    locale="pt-BR"
                    weekday-format="narrow"
                    fixed-weeks
                    @update:model-value="select"
                >
                    <CalendarHeader class="mb-3 flex items-center justify-between">
                        <CalendarPrev
                            class="flex size-control-md items-center justify-center rounded-full hover:bg-accent disabled:opacity-40"
                            aria-label="Mês anterior"
                        >
                            <ChevronLeft class="size-5" aria-hidden="true" />
                        </CalendarPrev>
                        <CalendarHeading class="text-base font-bold first-letter:uppercase" />
                        <CalendarNext
                            class="flex size-control-md items-center justify-center rounded-full hover:bg-accent disabled:opacity-40"
                            aria-label="Próximo mês"
                        >
                            <ChevronRight class="size-5" aria-hidden="true" />
                        </CalendarNext>
                    </CalendarHeader>
                    <CalendarGrid
                        v-for="month in grid"
                        :key="month.value.toString()"
                        class="w-full"
                    >
                        <CalendarGridHead>
                            <CalendarGridRow class="grid grid-cols-7">
                                <CalendarHeadCell
                                    v-for="day in weekDays"
                                    :key="day"
                                    class="py-1 text-xs font-bold text-muted-foreground uppercase"
                                >
                                    {{ day }}
                                </CalendarHeadCell>
                            </CalendarGridRow>
                        </CalendarGridHead>
                        <CalendarGridBody class="flex flex-col gap-1">
                            <CalendarGridRow
                                v-for="(week, index) in month.rows"
                                :key="index"
                                class="grid grid-cols-7 gap-1"
                            >
                                <CalendarCell
                                    v-for="date in week"
                                    :key="date.toString()"
                                    :date="date"
                                    class="flex justify-center"
                                >
                                    <CalendarCellTrigger
                                        :day="date"
                                        :month="month.value"
                                        class="flex size-9 items-center justify-center rounded-full text-sm font-bold hover:bg-accent data-[disabled]:pointer-events-none data-[disabled]:opacity-40 data-[outside-view]:opacity-30 data-[selected]:bg-primary data-[selected]:text-primary-foreground data-[today]:border data-[today]:border-primary"
                                    />
                                </CalendarCell>
                            </CalendarGridRow>
                        </CalendarGridBody>
                    </CalendarGrid>
                </CalendarRoot>
            </PopoverContent>
        </PopoverPortal>
    </PopoverRoot>
</template>

<script setup lang="ts">
import { HELP_TOPICS } from '@/lib/help-center';
import { ChevronDown, CircleHelp } from '@lucide/vue';
import {
    AccordionContent,
    AccordionHeader,
    AccordionItem,
    AccordionRoot,
    AccordionTrigger,
} from 'reka-ui';

const open = defineModel<boolean>('open', { default: false });
</script>

<template>
    <Dialog v-model:open="open">
        <DialogContent class="max-h-11/12 gap-6 overflow-y-auto">
            <DialogHeader class="flex-row items-center gap-4 pr-8 text-left">
                <span
                    class="flex size-14 shrink-0 items-center justify-center rounded-full bg-accent text-primary"
                    aria-hidden="true"
                >
                    <CircleHelp class="size-7" />
                </span>
                <div class="flex flex-col gap-1">
                    <DialogTitle class="text-xl font-extrabold">Central de ajuda</DialogTitle>
                    <DialogDescription>Dúvidas comuns sobre a UniCarona.</DialogDescription>
                </div>
            </DialogHeader>

            <AccordionRoot type="single" collapsible :default-value="HELP_TOPICS[0]!.id">
                <AccordionItem
                    v-for="topic in HELP_TOPICS"
                    :key="topic.id"
                    :value="topic.id"
                    class="border-b border-border"
                >
                    <AccordionHeader>
                        <AccordionTrigger
                            class="group flex w-full items-center justify-between gap-4 rounded-2xl py-4 text-left text-base font-medium text-foreground focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
                        >
                            {{ topic.question }}
                            <ChevronDown
                                class="size-4 shrink-0 text-muted-foreground transition-transform duration-200 group-data-[state=open]:rotate-180"
                                aria-hidden="true"
                            />
                        </AccordionTrigger>
                    </AccordionHeader>
                    <AccordionContent
                        class="overflow-hidden data-[state=closed]:animate-accordion-up data-[state=open]:animate-accordion-down"
                    >
                        <p class="pb-4 text-base text-muted-foreground">{{ topic.answer }}</p>
                    </AccordionContent>
                </AccordionItem>
            </AccordionRoot>
        </DialogContent>
    </Dialog>
</template>

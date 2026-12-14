<script setup lang="ts">
import { Car } from '@lucide/vue';

const AVENUES = [
    'M-10 40 C 120 60, 220 20, 330 45 S 520 90, 610 70',
    'M-10 175 C 100 160, 200 185, 320 165 S 500 150, 610 170',
    'M140 -10 C 150 60, 120 130, 150 210',
    'M420 -10 C 400 70, 450 140, 430 210',
];

const STREETS = [
    'M-10 110 L 610 120',
    'M60 -10 L 90 210',
    'M250 -10 L 230 210',
    'M340 -10 L 360 210',
    'M520 -10 L 500 210',
    'M-10 80 L 250 95',
    'M360 90 L 610 30',
];
</script>

<template>
    <svg
        viewBox="0 0 600 200"
        preserveAspectRatio="xMidYMid slice"
        class="block h-full w-full"
        role="img"
        aria-label="Mapa com o trajeto da carona entre a Gameleira e a PUC Minas Coração Eucarístico"
    >
        <rect width="600" height="200" class="fill-muted" />
        <path
            d="M-10 130 C 80 120, 160 140, 230 128 S 330 118, 380 135"
            class="fill-none stroke-sky-soft"
            stroke-width="12"
            stroke-linecap="round"
        />
        <ellipse cx="520" cy="150" rx="55" ry="28" class="fill-success-soft" />
        <ellipse cx="200" cy="30" rx="40" ry="18" class="fill-success-soft" />
        <path
            v-for="street in STREETS"
            :key="street"
            :d="street"
            class="fill-none stroke-map-road"
            stroke-width="5"
        />
        <path
            v-for="avenue in AVENUES"
            :key="avenue"
            :d="avenue"
            class="fill-none stroke-map-road"
            stroke-width="12"
            stroke-linecap="round"
        />

        <path
            d="M290 105 C 380 120, 420 70, 470 60"
            class="fill-none stroke-primary opacity-50"
            stroke-width="4"
            stroke-dasharray="2 9"
            stroke-linecap="round"
        />
        <path
            d="M80 150 C 160 150, 200 90, 290 105"
            class="fill-none stroke-primary route-glow"
            stroke-width="5"
            stroke-linecap="round"
        />

        <circle cx="80" cy="150" r="7" class="fill-primary stroke-background" stroke-width="3" />
        <circle cx="470" cy="60" r="8" class="fill-success stroke-background" stroke-width="3" />
        <text x="80" y="178" text-anchor="middle" class="fill-muted-foreground text-3xs font-bold">
            Gameleira
        </text>
        <text x="470" y="38" text-anchor="middle" class="fill-muted-foreground text-3xs font-bold">
            PUC Minas
        </text>

        <circle
            cx="290"
            cy="105"
            r="15"
            class="origin-center animate-ping fill-primary opacity-30 transform-fill"
        />
        <circle cx="290" cy="105" r="15" class="fill-primary stroke-background" stroke-width="3" />
        <Car
            x="281"
            y="96"
            width="18"
            height="18"
            class="text-primary-foreground"
            aria-hidden="true"
        />
    </svg>
</template>

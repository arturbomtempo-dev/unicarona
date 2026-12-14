<template>
    <div class="min-h-screen bg-app">
        <a
            href="#conteudo"
            class="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-50 focus:rounded-full focus:bg-primary focus:px-4 focus:py-2 focus:text-primary-foreground"
        >
            Pular para o conteúdo
        </a>
        <LandingHeader />
        <main id="conteudo" class="mx-auto w-full max-w-6xl px-4 pb-12 sm:px-6 lg:px-10">
            <slot />
        </main>
        <LandingFooter />
    </div>
</template>

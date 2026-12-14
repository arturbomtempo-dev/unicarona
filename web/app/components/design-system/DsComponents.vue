<script setup lang="ts">
import { designTokens } from '@/lib/design-tokens';

const variants = [
    'default',
    'gradient',
    'secondary',
    'outline',
    'ghost',
    'destructive',
    'link',
] as const;
const sizes = ['sm', 'default', 'lg', 'xl'] as const;
const statusKeys = Object.keys(designTokens.status) as (keyof typeof designTokens.status)[];
const field = ref('');
const enabled = ref(true);
const loading = ref(false);
const password = ref('');
const photo = ref<File | null>(null);
const photoError = ref('');

function simulateLoading() {
    loading.value = true;
    setTimeout(() => (loading.value = false), 1500);
}
</script>

<template>
    <div class="flex flex-col gap-6">
        <div class="flex flex-col gap-4 rounded-2xl p-4 glass-card">
            <h3 class="text-lg font-bold text-foreground">Buttons</h3>
            <div class="flex flex-wrap items-center gap-3">
                <Button v-for="v in variants" :key="v" :variant="v">{{ v }}</Button>
            </div>
            <div class="flex flex-wrap items-center gap-3 rounded-2xl hero-card p-4">
                <Button variant="inverse">inverse (on the gradient)</Button>
            </div>
            <div class="flex flex-wrap items-center gap-3">
                <Button v-for="t in sizes" :key="t" :size="t">{{ t }}</Button>
            </div>
            <div class="flex flex-wrap items-center gap-3">
                <Button disabled>Disabled</Button>
                <Button :disabled="loading" @click="simulateLoading">
                    {{ loading ? 'Loading' : 'Simulate loading' }}
                </Button>
            </div>
        </div>

        <div class="flex flex-col gap-4 rounded-2xl p-4 glass-card">
            <h3 class="text-lg font-bold text-foreground">Fields</h3>
            <div class="grid gap-4 md:grid-cols-3">
                <div class="flex flex-col gap-2">
                    <Label for="ds-normal">Default</Label>
                    <Input id="ds-normal" v-model="field" placeholder="Digite algo" />
                </div>
                <div class="flex flex-col gap-2">
                    <Label for="ds-error">With error</Label>
                    <Input id="ds-error" aria-invalid="true" placeholder="E-mail inválido" />
                    <p class="text-xs text-destructive">Informe um e-mail da sua faculdade.</p>
                </div>
                <div class="flex flex-col gap-2">
                    <Label for="ds-success">With success</Label>
                    <Input id="ds-success" class="border-success" model-value="aluna@pucminas.br" />
                    <p class="text-xs text-success">E-mail confirmado.</p>
                </div>
            </div>
            <div class="flex flex-wrap items-center gap-6">
                <div class="flex items-center gap-2">
                    <Switch id="ds-switch" v-model="enabled" />
                    <Label for="ds-switch"
                        >Notificações {{ enabled ? 'ligadas' : 'desligadas' }}</Label
                    >
                </div>
                <Select default-value="passageira">
                    <SelectTrigger class="w-56" aria-label="Modo de uso">
                        <SelectValue placeholder="Escolha o modo" />
                    </SelectTrigger>
                    <SelectContent>
                        <SelectItem value="passageira">Passageira</SelectItem>
                        <SelectItem value="motorista">Motorista</SelectItem>
                    </SelectContent>
                </Select>
            </div>
        </div>

        <div class="flex flex-col gap-4 rounded-2xl p-4 glass-card">
            <h3 class="text-lg font-bold text-foreground">Form</h3>
            <p class="text-sm text-muted-foreground">
                FormField joins label, field, success message and error. PasswordInput shows and
                hides the password, PasswordStrength measures the strength with the sign-up rules
                and AvatarPicker picks the profile photo (JPG, PNG or WebP up to 5 MB).
            </p>
            <div class="grid gap-4 md:grid-cols-2">
                <FormField
                    id="ds-field-success"
                    label="E-mail acadêmico"
                    success="E-mail verificado"
                >
                    <Input id="ds-field-success" model-value="aluna@pucminas.edu.br" />
                </FormField>
                <FormField
                    id="ds-field-error"
                    label="Confirmar e-mail"
                    error="Os e-mails não conferem."
                >
                    <Input
                        id="ds-field-error"
                        aria-invalid="true"
                        aria-describedby="ds-field-error-error"
                        model-value="outra@pucminas.edu.br"
                    />
                </FormField>
                <FormField id="ds-password" label="Senha">
                    <PasswordInput
                        id="ds-password"
                        v-model="password"
                        placeholder="Digite para ver a força"
                    />
                    <PasswordStrength :password="password" />
                </FormField>
                <AvatarPicker
                    id="ds-avatar"
                    v-model="photo"
                    :error="photoError"
                    @update:model-value="photoError = ''"
                    @invalid="photoError = $event"
                />
            </div>
        </div>

        <div class="flex flex-col gap-4 rounded-2xl p-4 glass-card">
            <h3 class="text-lg font-bold text-foreground">Badges and status</h3>
            <div class="flex flex-wrap gap-2">
                <Badge>default</Badge>
                <Badge variant="secondary">secondary</Badge>
                <Badge variant="outline">outline</Badge>
                <Badge variant="destructive">destructive</Badge>
            </div>
            <div class="flex flex-wrap gap-2">
                <StatusBadge v-for="s in statusKeys" :key="s" :status="s" />
            </div>
        </div>

        <div class="flex flex-col gap-4 rounded-2xl p-4 glass-card">
            <h3 class="text-lg font-bold text-foreground">Avatar, tooltip and dialogs</h3>
            <div class="flex flex-wrap items-center gap-4">
                <Avatar>
                    <AvatarFallback>LP</AvatarFallback>
                </Avatar>
                <TooltipProvider>
                    <Tooltip>
                        <TooltipTrigger as-child>
                            <Button variant="outline" size="sm">Hover me</Button>
                        </TooltipTrigger>
                        <TooltipContent>Short tip about the action</TooltipContent>
                    </Tooltip>
                </TooltipProvider>
                <Dialog>
                    <DialogTrigger as-child>
                        <Button variant="secondary">Open dialog</Button>
                    </DialogTrigger>
                    <DialogContent>
                        <DialogHeader>
                            <DialogTitle>Dialog title</DialogTitle>
                            <DialogDescription
                                >Dialogs use the glass effect of the design
                                system.</DialogDescription
                            >
                        </DialogHeader>
                        <DialogFooter>
                            <DialogClose as-child>
                                <Button variant="secondary">Close</Button>
                            </DialogClose>
                        </DialogFooter>
                    </DialogContent>
                </Dialog>
                <AlertDialog>
                    <AlertDialogTrigger as-child>
                        <Button variant="destructive">Cancelar carona</Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent>
                        <AlertDialogHeader>
                            <AlertDialogTitle>Cancelar esta carona?</AlertDialogTitle>
                            <AlertDialogDescription>
                                As passageiras aprovadas serão avisadas e o valor reservado volta
                                para a carteira delas.
                            </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                            <AlertDialogCancel>Voltar</AlertDialogCancel>
                            <AlertDialogAction>Cancelar carona</AlertDialogAction>
                        </AlertDialogFooter>
                    </AlertDialogContent>
                </AlertDialog>
            </div>
        </div>

        <div class="flex flex-col gap-4 rounded-3xl bg-app p-4">
            <Card>
                <CardHeader>
                    <CardTitle>Glass card</CardTitle>
                    <CardDescription>The glass-card class blurs what is behind it.</CardDescription>
                </CardHeader>
                <CardContent class="text-sm text-foreground"
                    >Card content over the bg-app background.</CardContent
                >
            </Card>
        </div>
    </div>
</template>

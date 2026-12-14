import { AuthHeading } from '@/components/auth-heading';
import { BrandMark } from '@/components/brand-mark';
import { HealthCard } from '@/components/health-card';
import { MetricsSummary } from '@/components/metrics/metrics-summary';
import { RecentRides } from '@/components/metrics/recent-rides';
import { DEFAULT_MOCKS } from '@/lib/api-client';
import type { UserMetrics } from '@/lib/metrics-api';
import { HomeDriverMetrics } from '@/components/home/home-driver-metrics';
import { HomeHeader } from '@/components/home/home-header';
import { HomePendingRequestCard } from '@/components/home/home-pending-request-card';
import { HomeQuickAccess } from '@/components/home/home-quick-access';
import { HomeUpcomingRideCard } from '@/components/home/home-upcoming-ride-card';
import { PermissionSkip, PermissionStep } from '@/components/permission-step';
import { PublicProfileView } from '@/components/public-profile-view';
import { CancelRideDialog } from '@/components/rides/cancel-ride-dialog';
import { CancelRideRequestDialog } from '@/components/rides/cancel-ride-request-dialog';
import { EditRideDialog } from '@/components/rides/edit-ride-dialog';
import { IncomingRideRequestCard } from '@/components/rides/incoming-ride-request-card';
import { MyRideRequestCard } from '@/components/rides/my-ride-request-card';
import { PendingRatingCard } from '@/components/rides/pending-rating-card';
import { PendingRatingsCallout } from '@/components/rides/pending-ratings-callout';
import { PlaceField } from '@/components/rides/place-field';
import { PublishedRideCard } from '@/components/rides/published-ride-card';
import { RatingCard } from '@/components/rides/rating-card';
import { RejectRideRequestDialog } from '@/components/rides/reject-ride-request-dialog';
import { RequestRideDialog } from '@/components/rides/request-ride-dialog';
import { RideDialog } from '@/components/rides/ride-dialog';
import {
    RideExecutionDialog,
    type RideExecutionStep,
} from '@/components/rides/ride-execution-dialog';
import { RideHistoryCard } from '@/components/rides/ride-history-card';
import { RideHistoryReceiptDialog } from '@/components/rides/ride-history-receipt-dialog';
import { RideMap } from '@/components/rides/ride-map';
import { RideSearchCard } from '@/components/rides/ride-search-card';
import { RideSearchSummary } from '@/components/rides/ride-search-summary';
import { RouteDots } from '@/components/rides/route-dots';
import { StarRating } from '@/components/rides/star-rating';
import { ActionSheet } from '@/components/ui/action-sheet';
import { Avatar } from '@/components/ui/avatar';
import { AvatarPicker } from '@/components/ui/avatar-picker';
import { Badge, StatusBadge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Calendar } from '@/components/ui/calendar';
import { Card } from '@/components/ui/card';
import { DatePicker } from '@/components/ui/date-picker';
import { FormField } from '@/components/ui/form-field';
import { GlassCard } from '@/components/ui/glass-card';
import { GradientView } from '@/components/ui/gradient-view';
import { HeroCard } from '@/components/ui/hero-card';
import { InfoTip } from '@/components/ui/info-tip';
import { Input } from '@/components/ui/input';
import { ListTile } from '@/components/ui/list-tile';
import { PasswordInput } from '@/components/ui/password-input';
import { PasswordStrength } from '@/components/ui/password-strength';
import { SearchAutocomplete } from '@/components/ui/search-autocomplete';
import { SegmentedControl, type SegmentedControlOption } from '@/components/ui/segmented-control';
import { Select } from '@/components/ui/select';
import { Text } from '@/components/ui/text';
import { toast } from '@/components/ui/toaster';
import { WalletDetails } from '@/components/wallet-details';
import { WalletProgress } from '@/components/wallet-progress';
import { sortByName } from '@/dev/alphabet-index';
import type { Suggestion } from '@/hooks/use-search';
import { useTheme } from '@/hooks/use-theme';
import { startOfDay } from '@/lib/calendar';
import { splitByTerm } from '@/lib/highlight';
import { headingAlong } from '@/lib/map-style';
import type { PlaceSuggestion } from '@/lib/places-api';
import type { RatingTarget } from '@/lib/ratings-api';
import type { RideRequest } from '@/lib/ride-requests-api';
import type { Ride, RideHistoryEntry, RideSearchResult } from '@/lib/rides-api';
import { UNIVERSITIES } from '@/lib/universities';
import type { PickedImage } from '@/lib/users-api';
import type { WalletDetails as WalletDetailsData, WalletStep } from '@/lib/wallet-api';
import { radius, status, text, type StatusKey } from '@/theme/tokens';
import {
    Camera,
    Car,
    Image as ImageIcon,
    MapPin,
    Moon,
    Plus,
    ShieldCheck,
    Smartphone,
    Sun,
    User,
    Wallet,
} from 'lucide-react-native';
import { useState, type ReactElement } from 'react';
import { View } from 'react-native';

export interface LabEntry {
    name: string;
    description: string;
    usage: string;
    Demo: () => ReactElement;
}

const rowClass = 'flex-row flex-wrap items-center gap-2';
const statusKeys = Object.keys(status) as StatusKey[];

const places: Suggestion[] = [
    { id: 'puc-ce', title: 'PUC Minas, Coração Eucarístico', subtitle: 'Belo Horizonte, MG' },
    { id: 'puc-barreiro', title: 'PUC Minas, Barreiro', subtitle: 'Belo Horizonte, MG' },
    { id: 'puc-sg', title: 'PUC Minas, São Gabriel', subtitle: 'Belo Horizonte, MG' },
    { id: 'gameleira', title: 'Gameleira', subtitle: 'Belo Horizonte, MG' },
    { id: 'savassi', title: 'Savassi', subtitle: 'Belo Horizonte, MG' },
    { id: 'pampulha', title: 'Pampulha', subtitle: 'Belo Horizonte, MG' },
    { id: 'rodoviaria', title: 'Rodoviária de Belo Horizonte', subtitle: 'Belo Horizonte, MG' },
    { id: 'confins', title: 'Aeroporto de Confins', subtitle: 'Confins, MG' },
    { id: 'praca-sete', title: 'Praça Sete de Setembro', subtitle: 'Belo Horizonte, MG' },
];

const searchPlaces = (term: string) =>
    new Promise<Suggestion[]>((resolve) => {
        setTimeout(() => {
            resolve(
                places.filter((place) =>
                    splitByTerm(place.title, term).some((segment) => segment.highlighted)
                )
            );
        }, 400);
    });

const searchWithError = () =>
    new Promise<Suggestion[]>((_resolve, reject) =>
        setTimeout(() => reject(new Error('failure')), 400)
    );

function DemoSearchAutocomplete() {
    const [selected, setSelected] = useState<Suggestion | null>(null);
    return (
        <View className="gap-4">
            <View className="gap-2">
                <Text variant="caption" tone="muted">
                    Digite “puc”, “sav” ou “sao”. A busca espera você parar de digitar.
                </Text>
                <SearchAutocomplete
                    placeholder="Buscar endereço"
                    search={searchPlaces}
                    onSelect={setSelected}
                />
                <Text variant="caption" tone="muted">
                    {selected ? `Escolhido: ${selected.title}` : 'Nada escolhido ainda.'}
                </Text>
            </View>
            <View className="gap-2">
                <Text variant="caption" tone="muted">
                    Estado de erro (esta busca sempre falha)
                </Text>
                <SearchAutocomplete
                    placeholder="Buscar com falha"
                    search={searchWithError}
                    onSelect={() => {}}
                />
            </View>
        </View>
    );
}

function DemoCalendar() {
    const [date, setDate] = useState<Date | null>(null);
    return (
        <View className="gap-3">
            <Card>
                <Calendar value={date} onSelect={setDate} min={startOfDay(new Date())} />
            </Card>
            <Text variant="caption" tone="muted">
                Dias passados ficam bloqueados. Data escolhida:{' '}
                {date ? date.toLocaleDateString('pt-BR') : 'nenhuma'}
            </Text>
        </View>
    );
}

function DemoDatePicker() {
    const [date, setDate] = useState<Date | null>(null);
    const [other, setOther] = useState<Date | null>(null);
    return (
        <View className="gap-3">
            <DatePicker label="Data da carona" value={date} onChange={setDate} />
            <DatePicker
                label="Data com erro"
                value={other}
                onChange={setOther}
                placeholder="Campo com erro"
                invalid
            />
        </View>
    );
}

function DemoHeroCard() {
    return (
        <View className="gap-4">
            <HeroCard>
                <Badge label="Carona confirmada" variant="live" />
                <Text variant="subtitle" className="mt-6 max-w-64 text-2xl text-primary-foreground">
                    Seu motorista chega em 8 minutos
                </Text>
                <Text className="mt-2 text-sm text-primary-foreground/75">
                    Gameleira até PUC Minas, hoje às 07:20
                </Text>
                <View className="mt-5 self-start">
                    <Button label="Acompanhar ao vivo" variant="secondary" />
                </View>
            </HeroCard>
            <HeroCard size="wide">
                <Badge label="Painel da passageira" variant="live" />
                <Text variant="title" className="mt-6 text-primary-foreground">
                    Olá, Laura!
                </Text>
                <Text className="mt-3 text-sm text-primary-foreground/75">
                    Acompanhe seu histórico de viagens por aqui.
                </Text>
            </HeroCard>
        </View>
    );
}

function DemoBadge() {
    const { colors } = useTheme();
    return (
        <View className={rowClass}>
            <Badge label="default" />
            <Badge label="secondary" variant="secondary" />
            <Badge
                label="Estudante verificado"
                variant="success"
                icon={<ShieldCheck size={14} color={colors.success} />}
            />
            <Badge label="live" variant="live" />
            <Badge label="danger" variant="danger" />
            <Badge label="muted" variant="muted" />
            <Badge label="warning" variant="warning" />
            <Badge
                label="Estudante verificado"
                variant="success"
                size="lg"
                icon={<ShieldCheck size={18} color={colors.success} />}
            />
        </View>
    );
}

function DemoButton() {
    const { colors } = useTheme();
    const [taps, setTaps] = useState(0);
    return (
        <View className="gap-3">
            <Button label={`Tocado ${taps} vezes`} onPress={() => setTaps((n) => n + 1)} />
            <Button label="gradient (CTA de destaque)" variant="gradient" size="lg" />
            <Button label="gradient desabilitado" variant="gradient" size="lg" disabled />
            <Button label="gradient carregando" variant="gradient" size="lg" loading />
            <Button label="secondary" variant="secondary" />
            <Button label="outline" variant="outline" />
            <Button label="ghost" variant="ghost" />
            <Button label="destructive" variant="destructive" />
            <Button
                label="Com ícone"
                icon={<Plus size={text.base.size} color={colors['primary-foreground']} />}
            />
            <Button label="Desabilitado" disabled />
            <Button label="Carregando" loading />
            <View className="gap-2">
                <Button label="tamanho sm" size="sm" />
                <Button label="tamanho lg" size="lg" />
                <Button label="tamanho xl" size="xl" />
            </View>
        </View>
    );
}

function DemoCard() {
    return (
        <Card>
            <Text variant="subtitle">Título do cartão</Text>
            <Text tone="muted">Superfície, borda e raio vêm dos tokens e mudam com o tema.</Text>
        </Card>
    );
}

function DemoGlassCard() {
    return (
        <GradientView name="hero" style={{ borderRadius: radius['3xl'] }}>
            <View className="p-4">
                <GlassCard>
                    <Text variant="subtitle">Cartão de vidro</Text>
                    <Text tone="muted">Desfoca o que está atrás dele.</Text>
                </GlassCard>
            </View>
        </GradientView>
    );
}

function DemoGradientView() {
    return (
        <View className="gap-3">
            {(['brand', 'hero'] as const).map((name) => (
                <GradientView key={name} name={name} style={{ borderRadius: radius['3xl'] }}>
                    <View className="p-6">
                        <Text variant="subtitle" className="text-primary-foreground">
                            {name}
                        </Text>
                    </View>
                </GradientView>
            ))}
        </View>
    );
}

function DemoHealthCard() {
    return <HealthCard />;
}

function DemoInput() {
    const [value, setValue] = useState('');
    return (
        <View className="gap-3">
            <Input placeholder="Normal" value={value} onChangeText={setValue} />
            <Input placeholder="Com erro" invalid />
            <Input placeholder="Desabilitado" editable={false} />
        </View>
    );
}

function DemoPasswordInput() {
    const [value, setValue] = useState('');
    return (
        <View className="gap-3">
            <PasswordInput placeholder="Sua senha" value={value} onChangeText={setValue} />
            <PasswordInput placeholder="Com erro" invalid />
        </View>
    );
}

function DemoFormField() {
    const [value, setValue] = useState('');
    return (
        <View className="gap-4">
            <FormField label="E-mail acadêmico">
                <Input
                    placeholder="seu.nome@universidade.edu.br"
                    value={value}
                    onChangeText={setValue}
                />
            </FormField>
            <FormField label="Com sucesso" success="E-mail verificado">
                <Input value="bruno@pucminas.edu.br" editable={false} />
            </FormField>
            <FormField label="Com erro" error="Informe um e-mail válido.">
                <Input placeholder="bruno" invalid />
            </FormField>
        </View>
    );
}

function DemoPasswordStrength() {
    const [value, setValue] = useState('Carona');
    return (
        <View className="gap-3">
            <PasswordInput value={value} onChangeText={setValue} />
            <PasswordStrength password={value} />
            <PasswordStrength password="abc" />
            <PasswordStrength password="abcdefg1" />
            <PasswordStrength password="Carona@2026" />
        </View>
    );
}

function DemoSelect() {
    const [value, setValue] = useState('');
    return (
        <View className="gap-3">
            <Select
                value={value}
                options={UNIVERSITIES}
                onChange={setValue}
                placeholder="Selecione sua universidade"
                title="Sua universidade"
                accessibilityLabel="Universidade"
            />
            <Select
                value=""
                options={UNIVERSITIES}
                onChange={() => undefined}
                placeholder="Com erro"
                title="Sua universidade"
                accessibilityLabel="Universidade com erro"
                invalid
            />
        </View>
    );
}

function DemoAvatarPicker() {
    const [image, setImage] = useState<PickedImage | null>(null);
    const [error, setError] = useState('');
    return (
        <AvatarPicker
            value={image}
            onChange={(next) => {
                setError('');
                setImage(next);
            }}
            onInvalid={setError}
            error={error}
        />
    );
}

function DemoActionSheet() {
    const { colors } = useTheme();
    const [open, setOpen] = useState(false);
    const [chosen, setChosen] = useState('');
    return (
        <View className="items-start gap-2">
            <Button label="Abrir folha" onPress={() => setOpen(true)} />
            {chosen ? <Text tone="muted">Escolhido: {chosen}</Text> : null}
            <ActionSheet
                visible={open}
                title="Foto de perfil"
                onClose={() => setOpen(false)}
                onSelect={setChosen}
                actions={[
                    {
                        key: 'camera',
                        label: 'Tirar foto',
                        icon: <Camera size={20} color={colors.foreground} />,
                    },
                    {
                        key: 'library',
                        label: 'Escolher da galeria',
                        icon: <ImageIcon size={20} color={colors.foreground} />,
                    },
                ]}
            />
        </View>
    );
}

function DemoAvatar() {
    return (
        <View className={rowClass}>
            <Avatar name="Bruno Andrade" size={56} />
            <Avatar name="Camila Ribeiro" avatarUrl="https://i.pravatar.cc/100?img=47" size={56} />
            <Avatar size={56} />
        </View>
    );
}

function DemoListTile() {
    const { colors } = useTheme();
    return (
        <View className="gap-3">
            <ListTile
                title="E-mail acadêmico"
                subtitle="bruno.andrade@pucminas.edu.br"
                icon={<Sun size={20} color={colors.primary} />}
            />
            <ListTile
                title="Carteira digital"
                subtitle="Recebimentos via Asaas"
                icon={<Wallet size={20} color={colors.sky} />}
                iconClassName="bg-sky-soft"
                trailing={<Badge label="Não criada" variant="muted" />}
            />
        </View>
    );
}

const WALLET_LAB_STEPS: readonly WalletStep[] = [
    { key: 'data_sent', state: 'done' },
    { key: 'activation_email', state: 'done' },
    { key: 'asaas_access', state: 'in_progress' },
    { key: 'documents', state: 'pending' },
    { key: 'release', state: 'pending' },
];

const WALLET_LAB_DETAILS: WalletDetailsData = {
    holder: {
        name: 'Bruno Andrade',
        email: 'bruno.andrade@pucminas.edu.br',
        cpf: '***.982.247-**',
    },
    account: { agency: '0001', number: '359249', digit: '3' },
    asaasWalletId: '4dd0e103-9ade-4cee-b754-99855ffae702',
    earnings: { receivedCents: 123456, toReleaseCents: 2250 },
    panelUrl: 'https://sandbox.asaas.com',
    createdAt: '2026-10-04T12:00:00.000Z',
};

function DemoInfoTip() {
    return (
        <View className="flex-row items-center gap-1">
            <Text>A liberar</Text>
            <InfoTip
                label="O que é o valor a liberar"
                text="Pagamentos já confirmados que o Asaas ainda vai creditar na sua conta."
            />
        </View>
    );
}

function DemoPublicProfileView() {
    return (
        <View className="h-96 overflow-hidden rounded-3xl border border-border">
            <PublicProfileView
                title="Perfil do passageiro"
                profile={{
                    id: 'lab',
                    name: 'Bruno Andrade',
                    university: 'Ciência da Computação · PUC Minas',
                    avatarUrl: null,
                    rating: 4.9,
                    ridesCount: 12,
                }}
            />
        </View>
    );
}

function DemoWalletDetails() {
    return <WalletDetails details={WALLET_LAB_DETAILS} onOpenPanel={() => {}} />;
}

const LAB_RIDE: Ride = {
    id: 'lab-ride',
    origin: { label: 'Estação Gameleira', latitude: -19.928, longitude: -43.9883 },
    destination: {
        label: 'PUC Minas, Campus Coração Eucarístico',
        latitude: -19.9231,
        longitude: -43.9934,
    },
    departureAt: new Date(Date.now() + 86_400_000).toISOString(),
    seats: 2,
    vehicle: { model: 'Chevrolet Onix 2022', plate: 'RNU4E19' },
    price: { fareCents: 525, feeCents: 75, totalCents: 600 },
    status: 'published',
    startedAt: null,
    completedAt: null,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
};

const labPlaces = (term: string) =>
    searchPlaces(term).then((list) =>
        list.map((place, index): PlaceSuggestion => ({
            id: place.id,
            label: place.title,
            description: place.subtitle ?? '',
            latitude: -19.9 - index / 100,
            longitude: -43.9 - index / 100,
        }))
    );

const wait = () => new Promise<void>((resolve) => setTimeout(resolve, 800));

const LAB_SEARCH_RESULT: RideSearchResult = {
    ...LAB_RIDE,
    id: 'lab-search-result',
    seats: 3,
    vehicle: { model: 'Honda Fit 2020', plate: 'QWE2R34' },
    driver: {
        id: 'lab-driver',
        name: 'Lucas Fernandes',
        university: 'PUC Minas Coração Eucarístico',
        avatarUrl: null,
    },
    originDistanceMeters: 240,
    destinationDistanceMeters: 85,
    myRequestStatus: null,
};

const LAB_RIDE_REQUEST: RideRequest = {
    id: 'lab-request',
    rideId: LAB_RIDE.id,
    passengerId: 'lab-passenger',
    status: 'pending',
    respondedAt: null,
    createdAt: LAB_RIDE.createdAt,
    updatedAt: LAB_RIDE.updatedAt,
    ride: {
        id: LAB_RIDE.id,
        origin: LAB_RIDE.origin,
        destination: LAB_RIDE.destination,
        departureAt: LAB_RIDE.departureAt,
        seats: LAB_RIDE.seats,
        status: LAB_RIDE.status,
        driver: {
            id: 'lab-driver',
            name: 'Bruno Andrade',
            university: 'PUC Minas Coração Eucarístico',
            avatarUrl: null,
        },
    },
    passenger: {
        id: 'lab-passenger',
        name: 'Camila Ribeiro',
        university: 'PUC Minas Coração Eucarístico',
        avatarUrl: null,
    },
    payment: null,
};

function DemoHomeHeader() {
    return (
        <View className="gap-6">
            <HomeHeader
                greeting="Olá, Camila!"
                subtitle="Para onde vamos hoje?"
                userName="Camila Ribeiro"
                avatarUrl={null}
            />
            <HomeHeader
                greeting="Olá, Bruno!"
                subtitle="Pronto para dirigir?"
                userName="Bruno Andrade"
                avatarUrl={null}
            />
        </View>
    );
}

function DemoHomePendingRequestCard() {
    return (
        <HomePendingRequestCard
            request={LAB_RIDE_REQUEST}
            onCancel={() => toast.info('Cancelar solicitação')}
        />
    );
}

function DemoHomeQuickAccess() {
    return <HomeQuickAccess />;
}

function DemoHomeDriverMetrics() {
    return (
        <View className="gap-3">
            <HomeDriverMetrics monthlyEarningsCents={42000} passengersTransported={78} />
            <HomeDriverMetrics monthlyEarningsCents={0} passengersTransported={0} />
        </View>
    );
}

function DemoMetricsSummary() {
    const empty = DEFAULT_MOCKS['/metrics/me'] as UserMetrics;
    const sample: UserMetrics = {
        ...empty,
        driver: {
            ...empty.driver,
            completedRides: 32,
            passengersTransported: 78,
            averageRating: 4.9,
            ratingCount: 24,
            totalEarnedCents: 42000,
            monthlyEarningsCents: 9000,
        },
        passenger: {
            completedRides: 12,
            averageRating: 4.8,
            ratingCount: 8,
            totalSpentCents: 7200,
        },
    };
    return (
        <View className="gap-6">
            <MetricsSummary data={sample} role="driver" />
            <MetricsSummary data={sample} role="passenger" />
            <MetricsSummary data={empty} role="passenger" />
        </View>
    );
}

function DemoHomeUpcomingRideCard() {
    return (
        <View className="gap-3">
            <HomeUpcomingRideCard
                ride={LAB_RIDE}
                driverName="Bruno Andrade"
                driverAvatarUrl={null}
                onPress={() => toast.info('Abrir carona')}
            />
            <HomeUpcomingRideCard
                ride={{ ...LAB_RIDE, id: 'lab-ride-home-2', status: 'in_progress' }}
                driverName="Bruno Andrade"
                driverAvatarUrl={null}
                onPress={() => toast.info('Abrir trajeto')}
            />
        </View>
    );
}

const LAB_PAYMENT_EXPIRES_AT = new Date(Date.now() + 15 * 60_000).toISOString();

function DemoRouteDots() {
    return (
        <View className="flex-row gap-3">
            <View className="items-center">
                <View className="size-3 rounded-full bg-primary" />
                <RouteDots className="w-3" />
                <View className="size-3 rounded-full bg-success" />
            </View>
            <View className="justify-between">
                <Text className="font-bold">Estação Gameleira</Text>
                <Text className="font-bold">PUC Minas Carreiras - Prédio 17</Text>
            </View>
        </View>
    );
}

const LAB_SEARCH_DATE = new Date(Date.now() + 86_400_000);

function DemoRideSearchSummary() {
    return (
        <View className="gap-3">
            <RideSearchSummary
                origin="Estação Gameleira"
                destination="PUC Minas Carreiras - Prédio 17"
                date={LAB_SEARCH_DATE}
                onPress={() => toast.info('Abrir o formulário de busca')}
            />
            <RideSearchSummary
                origin="Estação Nova Gameleira, Rua Cândido de Souza, Nova Gameleira"
                destination="UFMG, Portaria da Avenida Presidente Antônio Carlos, Pampulha"
                date={LAB_SEARCH_DATE}
                onPress={() => toast.info('Abrir o formulário de busca')}
            />
        </View>
    );
}

function DemoRideSearchCard() {
    return (
        <View className="gap-3">
            <RideSearchCard
                ride={LAB_SEARCH_RESULT}
                onPress={(ride) => toast.info(`Solicitar vaga com ${ride.driver.name}`)}
                onDriverPress={(ride) => toast.info(`Abrir perfil de ${ride.driver.name}`)}
            />
            <RideSearchCard
                ride={{
                    ...LAB_SEARCH_RESULT,
                    id: 'lab-search-result-2',
                    seats: 1,
                    vehicle: { model: 'Hyundai HB20 2023', plate: 'HBZ2C23' },
                    destination: {
                        ...LAB_SEARCH_RESULT.destination,
                        label: 'UFMG, Portaria da Avenida Presidente Antônio Carlos, Pampulha',
                    },
                    driver: {
                        ...LAB_SEARCH_RESULT.driver,
                        id: 'lab-driver-2',
                        name: 'Marina Costa de Albuquerque Vasconcelos',
                    },
                }}
                onPress={(ride) => toast.info(`Solicitar vaga com ${ride.driver.name}`)}
                onDriverPress={(ride) => toast.info(`Abrir perfil de ${ride.driver.name}`)}
            />
            <RideSearchCard
                ride={{
                    ...LAB_SEARCH_RESULT,
                    id: 'lab-search-result-3',
                    myRequestStatus: 'pending',
                }}
                onPress={() => toast.info('Abrir a aba Viagens')}
                onDriverPress={(ride) => toast.info(`Abrir perfil de ${ride.driver.name}`)}
            />
        </View>
    );
}

function DemoPlaceField() {
    const [place, setPlace] = useState<PlaceSuggestion | null>(null);
    return (
        <View className="gap-2">
            <PlaceField
                search={labPlaces}
                onChange={setPlace}
                onClear={() => setPlace(null)}
                placeholder="De onde você sai?"
            />
            <Text variant="caption" tone="muted">
                {place
                    ? `Escolhido: ${place.label} (${place.latitude}, ${place.longitude})`
                    : 'Nada escolhido ainda.'}
            </Text>
        </View>
    );
}

function DemoPublishedRideCard() {
    return (
        <View className="gap-3">
            <PublishedRideCard
                ride={LAB_RIDE}
                onEdit={() => toast.info('Editar')}
                onCancel={() => toast.info('Cancelar')}
                onStart={() => toast.info('Iniciar')}
                onComplete={() => undefined}
            />
            <PublishedRideCard
                ride={{ ...LAB_RIDE, id: 'lab-ride-3' }}
                now={Date.parse(LAB_RIDE.departureAt) + 3 * 3_600_000}
                onEdit={() => toast.info('Editar')}
                onCancel={() => toast.info('Cancelar')}
                onStart={() => toast.info('Iniciar')}
                onComplete={() => undefined}
            />
            <PublishedRideCard
                ride={{ ...LAB_RIDE, id: 'lab-ride-2', status: 'in_progress', seats: 1 }}
                onEdit={() => undefined}
                onCancel={() => undefined}
                onStart={() => undefined}
                onComplete={() => toast.info('Concluir')}
                onOpenTracking={() => toast.info('Abrir trajeto')}
            />
        </View>
    );
}

function DemoRideDialog() {
    const [open, setOpen] = useState(false);
    return (
        <View className="items-start">
            <Button label="Abrir diálogo" onPress={() => setOpen(true)} />
            <RideDialog visible={open} onClose={() => setOpen(false)}>
                <Text variant="subtitle">Título do diálogo</Text>
                <Button label="Fechar" variant="outline" onPress={() => setOpen(false)} />
            </RideDialog>
        </View>
    );
}

function DemoEditRideDialog() {
    const [ride, setRide] = useState<Ride | null>(null);
    return (
        <View className="items-start">
            <Button label="Editar carona" onPress={() => setRide(LAB_RIDE)} />
            <EditRideDialog
                ride={ride}
                onClose={() => setRide(null)}
                onSave={async () => {
                    await wait();
                    setRide(null);
                    return undefined;
                }}
            />
        </View>
    );
}

function DemoCancelRideDialog() {
    const [open, setOpen] = useState(false);
    return (
        <View className="items-start">
            <Button label="Cancelar carona" variant="destructive" onPress={() => setOpen(true)} />
            <CancelRideDialog
                visible={open}
                onClose={() => setOpen(false)}
                onConfirm={async () => {
                    await wait();
                    setOpen(false);
                }}
            />
        </View>
    );
}

const LAB_PATH = [
    { latitude: -19.928, longitude: -43.9883 },
    { latitude: -19.9265, longitude: -43.9875 },
    { latitude: -19.925, longitude: -43.9862 },
];

function DemoRideMap() {
    return (
        <RideMap
            origin={LAB_RIDE.origin}
            destination={LAB_RIDE.destination}
            plannedRoute={LAB_PATH.slice(1)}
            onwardRoute={[LAB_RIDE.origin, LAB_RIDE.destination]}
            driver={LAB_PATH[2]}
            heading={headingAlong(LAB_PATH)}
            className="h-96"
        />
    );
}

function DemoRideExecutionDialog() {
    const [step, setStep] = useState<RideExecutionStep | null>(null);
    return (
        <View className="flex-row flex-wrap gap-3">
            <Button label="Iniciar corrida" onPress={() => setStep('start')} />
            <Button
                label="Concluir corrida"
                variant="outline"
                onPress={() => setStep('complete')}
            />
            <RideExecutionDialog
                step={step}
                onClose={() => setStep(null)}
                onConfirm={async () => {
                    await wait();
                    setStep(null);
                }}
            />
        </View>
    );
}

function DemoRequestRideDialog() {
    const [ride, setRide] = useState<RideSearchResult | null>(null);
    return (
        <View className="items-start">
            <Button label="Solicitar vaga" onPress={() => setRide(LAB_SEARCH_RESULT)} />
            <RequestRideDialog
                ride={ride}
                onClose={() => setRide(null)}
                onConfirm={async () => {
                    await wait();
                    setRide(null);
                    toast.success('Pedido enviado.');
                }}
                onDriverPress={(selected) => {
                    setRide(null);
                    toast.info(`Abrir perfil de ${selected.driver.name}`);
                }}
            />
        </View>
    );
}

function DemoRejectRideRequestDialog() {
    const [open, setOpen] = useState(false);
    return (
        <View className="items-start">
            <Button
                label="Recusar solicitação"
                variant="destructive"
                onPress={() => setOpen(true)}
            />
            <RejectRideRequestDialog
                visible={open}
                onClose={() => setOpen(false)}
                onConfirm={async () => {
                    await wait();
                    setOpen(false);
                }}
            />
        </View>
    );
}

function DemoCancelRideRequestDialog() {
    const [open, setOpen] = useState(false);
    return (
        <View className="items-start">
            <Button
                label="Cancelar solicitação"
                variant="destructive"
                onPress={() => setOpen(true)}
            />
            <CancelRideRequestDialog
                request={open ? LAB_RIDE_REQUEST : null}
                onClose={() => setOpen(false)}
                onConfirm={async () => {
                    await wait();
                    setOpen(false);
                }}
            />
        </View>
    );
}

function DemoIncomingRideRequestCard() {
    return (
        <View className="gap-3">
            <IncomingRideRequestCard
                request={LAB_RIDE_REQUEST}
                onPassengerPress={() => toast.info('Abrir perfil da passageira')}
                onApprove={() => toast.success('Aprovar')}
                onReject={() => toast.info('Recusar')}
            />
            <IncomingRideRequestCard
                request={{ ...LAB_RIDE_REQUEST, id: 'lab-request-2', status: 'approved' }}
                onPassengerPress={() => undefined}
                onApprove={() => undefined}
                onReject={() => undefined}
            />
            <IncomingRideRequestCard
                request={{ ...LAB_RIDE_REQUEST, id: 'lab-request-3', status: 'rejected' }}
                onPassengerPress={() => undefined}
                onApprove={() => undefined}
                onReject={() => undefined}
            />
        </View>
    );
}

function DemoMyRideRequestCard() {
    return (
        <View className="gap-3">
            <MyRideRequestCard
                request={LAB_RIDE_REQUEST}
                onCancel={() => toast.info('Cancelar')}
                onPay={() => toast.info('Pagar')}
            />
            <MyRideRequestCard
                request={{
                    ...LAB_RIDE_REQUEST,
                    id: 'lab-request-mine-2',
                    status: 'approved',
                    payment: {
                        status: 'pending',
                        amountCents: 600,
                        expiresAt: LAB_PAYMENT_EXPIRES_AT,
                    },
                }}
                onCancel={() => toast.info('Cancelar')}
                onPay={() => toast.info('Pagar')}
            />
            <MyRideRequestCard
                request={{
                    ...LAB_RIDE_REQUEST,
                    id: 'lab-request-mine-paid',
                    status: 'approved',
                    payment: {
                        status: 'paid',
                        amountCents: 600,
                        expiresAt: LAB_PAYMENT_EXPIRES_AT,
                    },
                }}
                onCancel={() => toast.info('Cancelar')}
                onPay={() => undefined}
            />
            <MyRideRequestCard
                request={{
                    ...LAB_RIDE_REQUEST,
                    id: 'lab-request-mine-3',
                    status: 'approved',
                    ride: { ...LAB_RIDE_REQUEST.ride, status: 'in_progress' },
                }}
                onCancel={() => undefined}
                onPay={() => undefined}
                onTrack={() => toast.info('Acompanhar motorista')}
            />
            <MyRideRequestCard
                request={{
                    ...LAB_RIDE_REQUEST,
                    id: 'lab-request-mine-completed',
                    status: 'approved',
                    ride: { ...LAB_RIDE_REQUEST.ride, status: 'completed' },
                }}
                onCancel={() => undefined}
                onPay={() => undefined}
                onRate={() => toast.info('Avaliar motorista')}
            />
            <MyRideRequestCard
                request={{
                    ...LAB_RIDE_REQUEST,
                    id: 'lab-request-mine-rated',
                    status: 'approved',
                    ride: { ...LAB_RIDE_REQUEST.ride, status: 'completed' },
                }}
                onCancel={() => undefined}
                onPay={() => undefined}
                rating={{
                    id: 'lab-rating-2',
                    rideId: LAB_RIDE_REQUEST.rideId,
                    rateeId: LAB_RIDE_REQUEST.ride.driver.id,
                    score: 4,
                    comment: 'Chegou na hora.',
                    createdAt: LAB_RIDE_REQUEST.createdAt,
                }}
            />
            <MyRideRequestCard
                request={{ ...LAB_RIDE_REQUEST, id: 'lab-request-mine-4', status: 'expired' }}
                onCancel={() => undefined}
                onPay={() => undefined}
            />
        </View>
    );
}

function DemoStarRating() {
    const [score, setScore] = useState<number | null>(null);
    return (
        <View className="gap-4">
            <StarRating value={score} onChange={setScore} />
            <StarRating value={4} label="Nota dada: 4" size={24} />
        </View>
    );
}

const LAB_RATING_TARGET: RatingTarget = {
    user: { id: 'lab-user-1', name: 'Bruno Andrade', university: 'PUC Minas', avatarUrl: null },
    role: 'driver',
    rating: null,
};

function DemoRatingCard() {
    return (
        <View className="gap-3">
            <RatingCard
                target={LAB_RATING_TARGET}
                onSubmit={async () => {
                    toast.info('Enviar');
                }}
            />
            <RatingCard
                target={{
                    ...LAB_RATING_TARGET,
                    rating: {
                        id: 'lab-rating-1',
                        rideId: 'lab-ride-1',
                        rateeId: 'lab-user-1',
                        score: 5,
                        comment: 'Pontual e educado.',
                        createdAt: '2026-11-09T10:00:00.000Z',
                    },
                }}
                onSubmit={async () => undefined}
            />
        </View>
    );
}

function DemoPendingRatingCard() {
    return (
        <PendingRatingCard
            pending={{
                rideId: 'lab-ride-1',
                origin: LAB_RIDE_REQUEST.ride.origin,
                destination: LAB_RIDE_REQUEST.ride.destination,
                departureAt: LAB_RIDE_REQUEST.ride.departureAt,
                completedAt: null,
                targets: [{ ...LAB_RATING_TARGET, role: 'passenger' }],
            }}
            onRate={() => toast.info('Avaliar passageiro')}
        />
    );
}

const LAB_HISTORY_COMPLETED_AT = new Date(Date.now() - 3 * 86_400_000).toISOString();

const LAB_HISTORY_TAKEN: RideHistoryEntry = {
    ...LAB_RIDE,
    id: 'lab-history-taken',
    price: { fareCents: 501, feeCents: 99, totalCents: 600 },
    status: 'completed',
    departureAt: LAB_HISTORY_COMPLETED_AT,
    startedAt: LAB_HISTORY_COMPLETED_AT,
    completedAt: LAB_HISTORY_COMPLETED_AT,
    role: 'passenger',
    driver: { id: 'lab-driver', name: 'Bruno Andrade', avatarUrl: null },
    passengers: [],
    earnedCents: null,
    myRatings: [
        {
            rateeId: 'lab-driver',
            score: 5,
            comment: 'Pontual e muito educado.',
            createdAt: LAB_HISTORY_COMPLETED_AT,
        },
    ],
    receivedRatings: [{ score: 4, comment: null, createdAt: LAB_HISTORY_COMPLETED_AT }],
    pendingRatingCount: 0,
};

const LAB_HISTORY_OFFERED: RideHistoryEntry = {
    ...LAB_HISTORY_TAKEN,
    id: 'lab-history-offered',
    role: 'driver',
    driver: { id: 'lab-me', name: 'Artur Bomtempo', avatarUrl: null },
    passengers: [
        { id: 'lab-passenger-1', name: 'Camila Ribeiro', avatarUrl: null },
        { id: 'lab-passenger-2', name: 'Lucas Fernandes', avatarUrl: null },
    ],
    earnedCents: 1002,
    myRatings: [
        {
            rateeId: 'lab-passenger-1',
            score: 5,
            comment: null,
            createdAt: LAB_HISTORY_COMPLETED_AT,
        },
    ],
    receivedRatings: [
        { score: 5, comment: 'Viagem tranquila.', createdAt: LAB_HISTORY_COMPLETED_AT },
    ],
    pendingRatingCount: 1,
};

function DemoRideHistoryCard() {
    return (
        <View className="gap-3">
            <RideHistoryCard
                ride={LAB_HISTORY_TAKEN}
                onPress={() => toast.info('Abrir comprovante')}
            />
            <RideHistoryCard
                ride={LAB_HISTORY_OFFERED}
                onPress={() => toast.info('Abrir comprovante')}
            />
        </View>
    );
}

function DemoRecentRides() {
    const [selected, setSelected] = useState<RideHistoryEntry | null>(null);
    const onViewMore = () => toast.info('Abrir histórico completo');
    const onRetry = () => toast.info('Carregar viagens novamente');
    const rides = Array.from({ length: 4 }, (_, index) => ({
        ...LAB_HISTORY_TAKEN,
        id: `lab-recent-${index}`,
    }));
    return (
        <View className="gap-6">
            <RecentRides
                state={{ phase: 'done', rides }}
                role="passenger"
                onOpen={setSelected}
                onViewMore={onViewMore}
                onRetry={onRetry}
            />
            <RecentRides
                state={{ phase: 'done', rides: [LAB_HISTORY_OFFERED] }}
                role="driver"
                onOpen={setSelected}
                onViewMore={onViewMore}
                onRetry={onRetry}
            />
            <RecentRides
                state={{ phase: 'done', rides: [] }}
                role="passenger"
                onOpen={setSelected}
                onViewMore={onViewMore}
                onRetry={onRetry}
            />
            <RecentRides
                state={{ phase: 'loading' }}
                role="passenger"
                onOpen={setSelected}
                onViewMore={onViewMore}
                onRetry={onRetry}
            />
            <RecentRides
                state={{ phase: 'error', message: 'Confira sua conexão e tente novamente.' }}
                role="passenger"
                onOpen={setSelected}
                onViewMore={onViewMore}
                onRetry={onRetry}
            />
            <RideHistoryReceiptDialog
                ride={selected}
                viewerName="Camila Ribeiro"
                onClose={() => setSelected(null)}
                onRate={() => {
                    setSelected(null);
                    toast.info('Abrir avaliação');
                }}
            />
        </View>
    );
}

function DemoRideHistoryReceiptDialog() {
    const [ride, setRide] = useState<RideHistoryEntry | null>(null);
    return (
        <View className="flex-row flex-wrap gap-2">
            <Button label="Como passageiro" onPress={() => setRide(LAB_HISTORY_TAKEN)} />
            <Button
                label="Como motorista"
                variant="secondary"
                onPress={() => setRide(LAB_HISTORY_OFFERED)}
            />
            <RideHistoryReceiptDialog
                ride={ride}
                viewerName={ride?.role === 'driver' ? ride.driver.name : 'Camila Ribeiro'}
                onClose={() => setRide(null)}
                onRate={() => {
                    setRide(null);
                    toast.info('Abrir a avaliação');
                }}
            />
        </View>
    );
}

function DemoPendingRatingsCallout() {
    return (
        <View className="gap-3">
            <PendingRatingsCallout count={1} onPress={() => toast.info('Avaliar passageiros')} />
            <PendingRatingsCallout count={3} onPress={() => toast.info('Avaliar passageiros')} />
        </View>
    );
}

function DemoWalletProgress() {
    return <WalletProgress steps={WALLET_LAB_STEPS} />;
}

const THEME_LAB_OPTIONS: readonly SegmentedControlOption<'system' | 'light' | 'dark'>[] = [
    { value: 'system', label: 'Sistema', icon: Smartphone },
    { value: 'light', label: 'Claro', icon: Sun },
    { value: 'dark', label: 'Escuro', icon: Moon },
];

const ROLE_LAB_OPTIONS: readonly SegmentedControlOption<'passenger' | 'driver'>[] = [
    { value: 'passenger', label: 'Passageiro', icon: User },
    { value: 'driver', label: 'Motorista', icon: Car },
];

function DemoSegmentedControl() {
    const [value, setValue] = useState<'system' | 'light' | 'dark'>('system');
    const [role, setRole] = useState<'passenger' | 'driver'>('passenger');
    return (
        <View className="gap-4">
            <View className="items-start">
                <SegmentedControl
                    value={value}
                    options={THEME_LAB_OPTIONS}
                    onChange={setValue}
                    accessibilityLabel="Tema (exemplo)"
                />
            </View>
            <SegmentedControl
                value={role}
                options={ROLE_LAB_OPTIONS}
                onChange={setRole}
                accessibilityLabel="Papel (exemplo)"
                labeled
            />
        </View>
    );
}

function DemoToaster() {
    return (
        <View className="gap-3">
            <Button
                label="Aviso de sucesso"
                variant="outline"
                onPress={() =>
                    toast.success('Conta criada com sucesso!', {
                        description: 'Agora é só entrar com seu e-mail acadêmico e sua senha.',
                    })
                }
            />
            <Button
                label="Aviso de erro"
                variant="outline"
                onPress={() =>
                    toast.error('E-mail ou senha incorretos.', {
                        description: 'Confira os dados e tente novamente.',
                    })
                }
            />
        </View>
    );
}

function DemoBrandMark() {
    return <BrandMark />;
}

function DemoAuthHeading() {
    return (
        <AuthHeading
            eyebrow="Que bom ter você de volta"
            title="Entre na UniCarona"
            description="Faça parte do UniCarona para encontrar e compartilhar caronas."
        />
    );
}

function DemoPermissionStep() {
    return (
        <View className="h-96 overflow-hidden rounded-3xl border border-border">
            <PermissionStep
                icon={MapPin}
                eyebrow="Passo 1 de 2"
                title="Sua localização"
                description="A localização ajuda a encontrar pontos de partida e acompanhar caronas."
                message={{ text: 'Você recusou o acesso. Pode tentar novamente.', tone: 'danger' }}
            >
                <Button variant="gradient" size="lg" label="Tentar novamente" />
                <PermissionSkip label="Agora não" onPress={() => toast('Pulou a etapa.')} />
            </PermissionStep>
        </View>
    );
}

function DemoScreen() {
    return (
        <Text tone="muted">
            A moldura de tela ocupa a tela inteira (área segura, rolagem e cabeçalho). Veja qualquer
            tela do app, como Perfil, para conferir.
        </Text>
    );
}

function DemoStatusBadge() {
    return (
        <View className={rowClass}>
            {statusKeys.map((status) => (
                <StatusBadge key={status} status={status} />
            ))}
        </View>
    );
}

function DemoText() {
    return (
        <View className="gap-2">
            <Text variant="title">Título</Text>
            <Text variant="subtitle">Subtítulo</Text>
            <Text variant="body">Corpo</Text>
            <Text variant="label">Rótulo</Text>
            <Text variant="caption">Legenda</Text>
            <Text tone="muted">Tom suave</Text>
            <Text tone="primary">Tom primário</Text>
            <Text tone="danger">Tom de perigo</Text>
            <Text tone="success">Tom de sucesso</Text>
        </View>
    );
}

export const components: LabEntry[] = sortByName<LabEntry>([
    {
        name: 'Calendar',
        description:
            'Monthly calendar in Portuguese, with minimum and maximum dates. Does not use a ' +
            'native library.',
        usage: '<Calendar value={date} onSelect={setDate} min={today} />',
        Demo: DemoCalendar,
    },
    {
        name: 'DatePicker',
        description:
            'Date field that opens the calendar in a dialog and closes when a day is chosen.',
        usage: '<DatePicker label="Data da carona" value={date} onChange={setDate} />',
        Demo: DemoDatePicker,
    },
    {
        name: 'HeroCard',
        description:
            'Highlight card of the home screen: brand gradient and a large translucent car ' +
            'icon in the corner.',
        usage: '<HeroCard size="compact">...</HeroCard>',
        Demo: DemoHeroCard,
    },
    {
        name: 'SearchAutocomplete',
        description:
            'Search field with a magnifier and suggestions below, with debounce and loading, ' +
            'empty and error states.',
        usage: '<SearchAutocomplete search={searchAddresses} onSelect={...} />',
        Demo: DemoSearchAutocomplete,
    },
    {
        name: 'Badge',
        description:
            'Pill-shaped tag to highlight a label, with an optional icon. `size="lg"` for a ' +
            'highlight badge (like "Estudante verificado").',
        usage: '<Badge label="Novo" variant="success" size="lg" icon={<ShieldCheck />} />',
        Demo: DemoBadge,
    },
    {
        name: 'Button',
        description:
            'Pill-shaped button with variants, sizes, icon and disabled and loading states.',
        usage: '<Button label="Salvar" variant="default" size="lg" onPress={...} />',
        Demo: DemoButton,
    },
    {
        name: 'Card',
        description: 'Simple card with surface, border and radius from the tokens.',
        usage: '<Card>...</Card>',
        Demo: DemoCard,
    },
    {
        name: 'GlassCard',
        description: 'Card with a glass effect (expo-blur). On web it is the glass-card class.',
        usage: '<GlassCard>...</GlassCard>',
        Demo: DemoGlassCard,
    },
    {
        name: 'GradientView',
        description: 'Brand gradient (expo-linear-gradient). On web it is bg-primary-gradient.',
        usage: '<GradientView name="hero">...</GradientView>',
        Demo: DemoGradientView,
    },
    {
        name: 'HealthCard',
        description: 'Server card: queries GET /health and shows loading, online or error.',
        usage: '<HealthCard />',
        Demo: DemoHealthCard,
    },
    {
        name: 'AuthHeading',
        description:
            'Header of the login and sign-up screens: supporting phrase, title and ' +
            'description.',
        usage: '<AuthHeading eyebrow="..." title="..." description="..." />',
        Demo: DemoAuthHeading,
    },
    {
        name: 'BrandMark',
        description:
            'App brand mark: circle with the brand gradient, name and "Mobilidade ' +
            'universitária".',
        usage: '<BrandMark />',
        Demo: DemoBrandMark,
    },
    {
        name: 'PermissionStep',
        description:
            'Permission request screen (location, notifications): icon, header, result ' +
            'message, actions and the skip link (PermissionSkip). With onBack, it shows the ' +
            'back button.',
        usage: '<PermissionStep icon={MapPin} eyebrow title description message onBack>...</PermissionStep>',
        Demo: DemoPermissionStep,
    },
    {
        name: 'FormField',
        description: 'Label, field and error message (read by the screen reader) of a form.',
        usage: '<FormField label="E-mail" error={erro}><Input ... /></FormField>',
        Demo: DemoFormField,
    },
    {
        name: 'PasswordInput',
        description: 'Password field with the show and hide button (44 touch target).',
        usage: '<PasswordInput value={senha} onChangeText={setSenha} />',
        Demo: DemoPasswordInput,
    },
    {
        name: 'AvatarPicker',
        description:
            'Profile photo: asks for camera or gallery permission, opens the one the person ' +
            'chooses, crops to a square and validates JPG, PNG or WebP up to 5 MB.',
        usage: '<AvatarPicker value={foto} onChange={setFoto} onInvalid={setErro} error={erro} />',
        Demo: DemoAvatarPicker,
    },
    {
        name: 'ActionSheet',
        description: 'Options sheet that slides up from the bottom, with a separate Cancel button.',
        usage: '<ActionSheet visible={aberto} title="Foto de perfil" actions={[{ key: "camera", label: "Tirar foto", icon: <Camera /> }]} onSelect={escolher} onClose={fechar} />',
        Demo: DemoActionSheet,
    },
    {
        name: 'Avatar',
        description:
            'Profile photo or initials of the first two names, the same way in both sizes ' +
            'used in the app.',
        usage: '<Avatar name={usuario.name} avatarUrl={usuario.avatarUrl} size={44} />',
        Demo: DemoAvatar,
    },
    {
        name: 'InfoTip',
        description:
            'Help button (circle with a question mark) that opens a short explanation below ' +
            'it and closes when tapping outside.',
        usage: '<InfoTip label="O que é isto" text="Explicação curta." />',
        Demo: DemoInfoTip,
    },
    {
        name: 'ListTile',
        description: 'List row with icon, title, subtitle and an area on the right.',
        usage: '<ListTile title="Telefone" subtitle="(31) 99999-9999" icon={<Phone />} />',
        Demo: DemoListTile,
    },
    {
        name: 'SegmentedControl',
        description:
            'Quick choice among a few options side by side (2 to 4), without opening a sheet. ' +
            'Compact, icons only, fits on one line (profile appearance: System, Light, Dark). ' +
            'With `labeled`, it takes the full width, with icon and text in equal-sized ' +
            'options (history: Passenger, Driver).',
        usage: '<SegmentedControl value={papel} options={opcoes} onChange={setPapel} accessibilityLabel="Ver o histórico como" labeled />',
        Demo: DemoSegmentedControl,
    },
    {
        name: 'PasswordStrength',
        description:
            'Password strength bar (Weak, Medium, Strong), with the same rules as the web.',
        usage: '<PasswordStrength password={senha} />',
        Demo: DemoPasswordStrength,
    },
    {
        name: 'Select',
        description:
            'List selection: the field opens a bottom sheet that slides up, with the selected ' +
            'option marked.',
        usage: '<Select value={v} options={lista} onChange={setV} placeholder="..." title="..." accessibilityLabel="..." />',
        Demo: DemoSelect,
    },
    {
        name: 'Toaster',
        description:
            'Floating notices (sonner-native) at the top, with the design system colors. ' +
            'Already in the root layout: use toast.success or toast.error.',
        usage: "toast.error('E-mail ou senha incorretos.', { description: '...' })",
        Demo: DemoToaster,
    },
    {
        name: 'Input',
        description: 'Pill-shaped text field, with error and disabled states.',
        usage: '<Input placeholder="E-mail" invalid={hasError} />',
        Demo: DemoInput,
    },
    {
        name: 'Screen',
        description:
            'Frame of every screen: safe area, scrolling, background and header with title.',
        usage: '<Screen title="Perfil" description="...">...</Screen>',
        Demo: DemoScreen,
    },
    {
        name: 'StatusBadge',
        description: 'Status badge for a ride or request. Same status, same color on any screen.',
        usage: '<StatusBadge status="approved" />',
        Demo: DemoStatusBadge,
    },
    {
        name: 'PublicProfileView',
        description:
            "Read-only public view of another person's profile: photo, name, university, " +
            "verified profile badge, rating and number of rides. Serves both the driver's and " +
            "the passenger's profile.",
        usage: '<PublicProfileView title="Perfil do passageiro" profile={profile} />',
        Demo: DemoPublicProfileView,
    },
    {
        name: 'PlaceField',
        description:
            'Ride origin or destination field: searches address suggestions and returns the ' +
            'chosen one with coordinates. If the person edits the text or clears the field ' +
            'after choosing, it calls onClear, so the screen does not use an address that is ' +
            'no longer in the field.',
        usage: '<PlaceField search={searchRidePlaces} onChange={setOrigin} onClear={() => setOrigin(null)} placeholder="De onde você sai?" />',
        Demo: DemoPlaceField,
    },
    {
        name: 'PublishedRideCard',
        description:
            'Ride published by the driver: path, date, time, seats and status. Edit and ' +
            'Cancel only appear while it is awaiting start.',
        usage: '<PublishedRideCard ride={ride} onEdit={openEdit} onCancel={openCancel} />',
        Demo: DemoPublishedRideCard,
    },
    {
        name: 'RouteDots',
        description:
            'Vertical dotted line between the origin dot and the destination dot, as in ' +
            'ride-hailing apps. Used in the ride card and in the search summary bar. Made of ' +
            'small dots, because a dashed border on one side does not render reliably on ' +
            'Android.',
        usage: '<RouteDots className="w-3" />',
        Demo: DemoRouteDots,
    },
    {
        name: 'RideSearchSummary',
        description:
            'Compact bar that takes the place of the search form after showing results, as in ' +
            'Uber: origin, destination, date and the "Editar" badge. Tapping it opens the ' +
            'form again.',
        usage: '<RideSearchSummary origin={origin.label} destination={destination.label} date={date} onPress={openForm} />',
        Demo: DemoRideSearchSummary,
    },
    {
        name: 'RideSearchCard',
        description:
            'Ride found in the passenger\'s search: driver, car, "Aceitando pedidos" badge, ' +
            'origin and destination, time, available seats and the passenger total. Tapping ' +
            'the card or the "Solicitar carona" button requests the seat; the driver opens ' +
            'the profile. With an active request, the badge becomes "Pedido enviado" or "Vaga ' +
            'aprovada" and the button becomes "Acompanhar em Viagens".',
        usage: '<RideSearchCard ride={result} onPress={requestRide} onDriverPress={openDriverProfile} />',
        Demo: DemoRideSearchCard,
    },
    {
        name: 'RideDialog',
        description:
            'Dialog centered over the screen, the base of the edit and cancel ride dialogs.',
        usage: '<RideDialog visible={open} onClose={close}>...</RideDialog>',
        Demo: DemoRideDialog,
    },
    {
        name: 'EditRideDialog',
        description:
            "Changes the time and seats of a ride, showing the passenger's fixed total. Sends " +
            'only what changed.',
        usage: '<EditRideDialog ride={editing} onClose={close} onSave={save} />',
        Demo: DemoEditRideDialog,
    },
    {
        name: 'CancelRideDialog',
        description:
            'Confirmation to cancel a ride, explaining that it leaves the search and cannot ' +
            'be undone.',
        usage: '<CancelRideDialog visible={open} onClose={close} onConfirm={cancel} />',
        Demo: DemoCancelRideDialog,
    },
    {
        name: 'RideMap',
        description:
            'Route map (MapLibre with OpenFreeMap, no Google): pickup, destination, path ' +
            'travelled and the driver. Frames all points and switches the style in dark mode.',
        usage: '<RideMap origin={origin} destination={destination} plannedRoute={route} driver={last} heading={heading} />',
        Demo: DemoRideMap,
    },
    {
        name: 'RideExecutionDialog',
        description:
            'Confirmation to start or complete the ride, explaining what happens to the ride ' +
            'and the passengers.',
        usage: '<RideExecutionDialog step={step} onClose={close} onConfirm={confirm} />',
        Demo: DemoRideExecutionDialog,
    },
    {
        name: 'RequestRideDialog',
        description:
            'Confirmation to request a seat: driver, path, pickup and total. Sends the ' +
            'request with loading state.',
        usage: '<RequestRideDialog ride={selected} onClose={close} onConfirm={send} onDriverPress={openDriver} />',
        Demo: DemoRequestRideDialog,
    },
    {
        name: 'RejectRideRequestDialog',
        description: 'Destructive confirmation for the driver to reject a pending seat request.',
        usage: '<RejectRideRequestDialog visible={open} onClose={close} onConfirm={reject} />',
        Demo: DemoRejectRideRequestDialog,
    },
    {
        name: 'CancelRideRequestDialog',
        description:
            'Destructive confirmation for the passenger to cancel a pending or approved ' +
            'request.',
        usage: '<CancelRideRequestDialog request={selected} onClose={close} onConfirm={cancel} />',
        Demo: DemoCancelRideRequestDialog,
    },
    {
        name: 'IncomingRideRequestCard',
        description:
            'Request received by the driver: passenger (opens the profile), path, departure, ' +
            'status and approve or reject actions while pending.',
        usage: '<IncomingRideRequestCard request={item} onPassengerPress={open} onApprove={approve} onReject={reject} />',
        Demo: DemoIncomingRideRequestCard,
    },
    {
        name: 'MyRideRequestCard',
        description:
            "Passenger's request: driver, path, departure, status and cancellation only while " +
            'the ride is still awaiting start.',
        usage: '<MyRideRequestCard request={item} onCancel={openCancel} />',
        Demo: DemoMyRideRequestCard,
    },
    {
        name: 'StarRating',
        description:
            'Score from 1 to 5 in stars: tap to choose, or read-only when there is no ' +
            'onChange.',
        usage: '<StarRating value={score} onChange={setScore} />',
        Demo: DemoStarRating,
    },
    {
        name: 'RatingCard',
        description:
            'Rating of a person on the ride: stars, optional comment and submit; once sent, ' +
            'it shows the score given.',
        usage: '<RatingCard target={target} onSubmit={submit} />',
        Demo: DemoRatingCard,
    },
    {
        name: 'PendingRatingCard',
        description:
            'Completed ride with passengers not yet rated: path, departure, who is missing ' +
            'and the button to rate.',
        usage: '<PendingRatingCard pending={item} onRate={openRating} />',
        Demo: DemoPendingRatingCard,
    },
    {
        name: 'RideHistoryCard',
        description:
            'Completed ride in the history: green check, path, day, who was with (the driver ' +
            'for the passenger, the passengers for the driver), the amount paid or received ' +
            'and the "Avaliada" or "Avaliação pendente" badge. The whole card is a button ' +
            'that opens the receipt.',
        usage: '<RideHistoryCard ride={entry} onPress={openReceipt} />',
        Demo: DemoRideHistoryCard,
    },
    {
        name: 'RideHistoryReceiptDialog',
        description:
            'Receipt of a ride from the history. For the passenger: driver, path, fare, fee ' +
            'and total paid. For the driver: passengers, path, fare per passenger and total ' +
            'received. Below, the ratings sent (with the name of the recipient) and received ' +
            '(without identifying the sender), and the button to rate whoever is still ' +
            'missing.',
        usage: '<RideHistoryReceiptDialog ride={selected} viewerName={user.name} onClose={close} onRate={openRating} />',
        Demo: DemoRideHistoryReceiptDialog,
    },
    {
        name: 'PendingRatingsCallout',
        description:
            'Callout at the top of the requests center for the driver to rate the passengers ' +
            'of completed rides.',
        usage: '<PendingRatingsCallout count={pending.length} onPress={review} />',
        Demo: DemoPendingRatingsCallout,
    },
    {
        name: 'WalletDetails',
        description:
            'Active wallet details: how much has been received and how much is to be ' +
            'released, the Asaas account and the shortcut to see the balance and withdraw on ' +
            'the Asaas website.',
        usage: '<WalletDetails details={details} onOpenPanel={openAsaas} />',
        Demo: DemoWalletDetails,
    },
    {
        name: 'WalletProgress',
        description:
            'List of the wallet onboarding steps on Asaas, each one completed, in progress or ' +
            'waiting.',
        usage: '<WalletProgress steps={wallet.steps} />',
        Demo: DemoWalletProgress,
    },
    {
        name: 'MetricsSummary',
        description:
            'Summary of completed rides, amounts and ratings received per perspective. ' +
            'Without history it shows zeros and without scores it shows "Sem avaliações".',
        usage: '<MetricsSummary data={metrics} role="driver" />',
        Demo: DemoMetricsSummary,
    },
    {
        name: 'RecentRides',
        description:
            'Up to three completed rides of the selected perspective, with receipt, "Ver ' +
            'mais" when there are others, and loading, empty and error states.',
        usage: '<RecentRides state={history} role="passenger" onOpen={openReceipt} onViewMore={openHistory} onRetry={refresh} />',
        Demo: DemoRecentRides,
    },
    {
        name: 'HomeHeader',
        description:
            'Header of the Home tab: greeting with the first name, active mode question, ' +
            'avatar that opens the profile.',
        usage: '<HomeHeader greeting="Olá, Camila!" subtitle="Para onde vamos hoje?" userName={user.name} avatarUrl={user.avatarUrl} />',
        Demo: DemoHomeHeader,
    },
    {
        name: 'HomePendingRequestCard',
        description:
            'Passenger\'s request still waiting for the driver: clock icon, "Aguardando ' +
            'resposta do motorista" badge, path, departure and "Cancelar solicitação" while ' +
            'the ride is awaiting start.',
        usage: '<HomePendingRequestCard request={pending} onCancel={openCancel} />',
        Demo: DemoHomePendingRequestCard,
    },
    {
        name: 'HomeQuickAccess',
        description:
            'Passenger shortcuts on the Home tab: Buscar carona, Minhas viagens and ' +
            'Comprovantes (disabled, with a notice, until the ride history exists).',
        usage: '<HomeQuickAccess />',
        Demo: DemoHomeQuickAccess,
    },
    {
        name: 'HomeDriverMetrics',
        description:
            'Two driver metrics cards: earned this month and passengers transported. Real API ' +
            'values, including the no-history state.',
        usage: '<HomeDriverMetrics monthlyEarningsCents={0} passengersTransported={count} />',
        Demo: DemoHomeDriverMetrics,
    },
    {
        name: 'HomeUpcomingRideCard',
        description:
            "Driver's next departure on the Home tab: driver's photo or initials, name and " +
            'car, status badge, origin and destination with the dotted line, date, seats and ' +
            'total. Tapping opens the rides list or the path of the ride in progress.',
        usage: '<HomeUpcomingRideCard ride={ride} driverName={user.name} driverAvatarUrl={user.avatarUrl} onPress={openRide} />',
        Demo: DemoHomeUpcomingRideCard,
    },
    {
        name: 'Text',
        description: 'Text with Manrope size and weight variants and color tones.',
        usage: '<Text variant="title" tone="muted">...</Text>',
        Demo: DemoText,
    },
]);

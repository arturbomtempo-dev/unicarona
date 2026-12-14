import { Flag, MapPin, Navigation, Pencil, Play, X } from 'lucide-react-native';
import { View } from 'react-native';

import { StatusBadge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Text } from '@/components/ui/text';
import { useTheme } from '@/hooks/use-theme';
import { formatRideSchedule } from '@/lib/ride-form';
import { canStartRide, type Ride } from '@/lib/rides-api';
import { isSharingWindowOpen } from '@/lib/tracking-api';

export interface PublishedRideCardProps {
    ride: Ride;
    now?: number;
    onEdit: (ride: Ride) => void;
    onCancel: (ride: Ride) => void;
    onStart: (ride: Ride) => void;
    onComplete: (ride: Ride) => void;
    onOpenTracking?: (ride: Ride) => void;
}

export function PublishedRideCard({
    ride,
    now,
    onEdit,
    onCancel,
    onStart,
    onComplete,
    onOpenTracking,
}: PublishedRideCardProps) {
    const { colors } = useTheme();
    const editable = ride.status === 'published';
    const inProgress = ride.status === 'in_progress';
    const canFollowBeforeStart =
        editable && !!onOpenTracking && canStartRide(ride, now) && isSharingWindowOpen(ride, now);

    return (
        <Card>
            <View className="flex-row items-start justify-between gap-3">
                <View className="flex-1 gap-1">
                    <Text className="font-bold" numberOfLines={1}>
                        {ride.origin.label}
                    </Text>
                    <Text variant="caption" tone="muted" numberOfLines={2}>
                        até {ride.destination.label}
                    </Text>
                </View>
                <StatusBadge status={inProgress ? 'in-progress' : 'pending'} />
            </View>
            <Text className="font-bold">{formatRideSchedule(ride)}</Text>
            {canStartRide(ride, now) ? (
                <Button
                    label="Iniciar corrida"
                    icon={<Play size={18} color={colors['primary-foreground']} />}
                    onPress={() => onStart(ride)}
                />
            ) : null}
            {canFollowBeforeStart ? (
                <Button
                    label="Abrir trajeto"
                    variant="outline"
                    icon={<MapPin size={18} color={colors.foreground} />}
                    onPress={() => onOpenTracking(ride)}
                />
            ) : null}
            {inProgress && onOpenTracking ? (
                <Button
                    label="Abrir trajeto"
                    icon={<Navigation size={18} color={colors['primary-foreground']} />}
                    onPress={() => onOpenTracking(ride)}
                />
            ) : null}
            {inProgress ? (
                <Button
                    label="Concluir corrida"
                    variant={onOpenTracking ? 'outline' : 'default'}
                    icon={
                        <Flag
                            size={18}
                            color={
                                onOpenTracking ? colors.foreground : colors['primary-foreground']
                            }
                        />
                    }
                    onPress={() => onComplete(ride)}
                />
            ) : null}
            {editable ? (
                <View className="flex-row gap-3">
                    <Button
                        label="Editar"
                        variant="outline"
                        className="flex-1"
                        icon={<Pencil size={18} color={colors.foreground} />}
                        onPress={() => onEdit(ride)}
                    />
                    <Button
                        label="Cancelar"
                        variant="destructive"
                        className="flex-1"
                        icon={<X size={18} color={colors['destructive-foreground']} />}
                        onPress={() => onCancel(ride)}
                    />
                </View>
            ) : null}
        </Card>
    );
}

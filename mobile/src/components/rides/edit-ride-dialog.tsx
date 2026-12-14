import { useState } from 'react';
import { View } from 'react-native';

import { RideDialog } from '@/components/rides/ride-dialog';
import { Button } from '@/components/ui/button';
import { FormField } from '@/components/ui/form-field';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Text } from '@/components/ui/text';
import { formatCents } from '@/lib/money';
import {
    buildRideUpdate,
    formatSeats,
    maskTime,
    SEAT_OPTIONS,
    TIME_PLACEHOLDER,
    toTimeInput,
    validateDeparture,
} from '@/lib/ride-form';
import type { Ride, UpdateRideInput } from '@/lib/rides-api';

const SEAT_LABELS = SEAT_OPTIONS.map((seats) => formatSeats(Number(seats)));

export interface EditRideDialogProps {
    ride: Ride | null;
    onClose: () => void;
    onSave: (ride: Ride, update: UpdateRideInput) => Promise<string | undefined>;
}

export function EditRideDialog({ ride, onClose, onSave }: EditRideDialogProps) {
    const [saving, setSaving] = useState(false);

    return (
        <RideDialog visible={ride !== null} onClose={saving ? () => undefined : onClose}>
            {ride ? (
                <EditRideForm
                    key={ride.id}
                    ride={ride}
                    saving={saving}
                    setSaving={setSaving}
                    onClose={onClose}
                    onSave={onSave}
                />
            ) : null}
        </RideDialog>
    );
}

interface EditRideFormProps {
    ride: Ride;
    saving: boolean;
    setSaving: (saving: boolean) => void;
    onClose: () => void;
    onSave: EditRideDialogProps['onSave'];
}

function EditRideForm({ ride, saving, setSaving, onClose, onSave }: EditRideFormProps) {
    const [time, setTime] = useState(() => toTimeInput(ride.departureAt));
    const [seats, setSeats] = useState(() => formatSeats(ride.seats));
    const [error, setError] = useState<string>();

    async function save() {
        const update = buildRideUpdate(ride, time, SEAT_LABELS.indexOf(seats) + 1);
        if (time !== toTimeInput(ride.departureAt)) {
            const timeError = validateDeparture(new Date(ride.departureAt), time);
            if (timeError) return setError(timeError);
        }
        if (!update.departureAt && update.seats === undefined) return onClose();

        setSaving(true);
        try {
            setError(await onSave(ride, update));
        } finally {
            setSaving(false);
        }
    }

    return (
        <>
            <View className="gap-1">
                <Text variant="subtitle" accessibilityRole="header">
                    Editar carona
                </Text>
                <Text tone="muted">Altere horário e vagas. O valor permanece fixo.</Text>
            </View>
            <FormField label="Horário" error={error}>
                <Input
                    value={time}
                    onChangeText={(value) => {
                        setTime(maskTime(value));
                        setError(undefined);
                    }}
                    keyboardType="number-pad"
                    placeholder={TIME_PLACEHOLDER}
                    accessibilityLabel="Horário"
                    invalid={!!error}
                    editable={!saving}
                />
            </FormField>
            <FormField label="Vagas">
                <Select
                    value={seats}
                    options={SEAT_LABELS}
                    onChange={setSeats}
                    placeholder="Escolha as vagas"
                    title="Vagas"
                    accessibilityLabel="Vagas"
                    disabled={saving}
                />
            </FormField>
            <View className="flex-row items-center justify-between gap-3 rounded-2xl bg-accent px-4 py-3">
                <Text>Total por passageiro</Text>
                <Text tone="primary" className="text-lg font-extrabold">
                    {formatCents(ride.price.totalCents)}
                </Text>
            </View>
            <Button label="Salvar carona" variant="gradient" loading={saving} onPress={save} />
            <Button label="Cancelar" variant="outline" disabled={saving} onPress={onClose} />
        </>
    );
}

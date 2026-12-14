import { router } from 'expo-router';
import { ScrollView, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { driverProfileHref, passengerProfileHref, type PublicProfile } from '@/lib/public-profile';

const DRIVER_WITH_RATING: PublicProfile = {
    id: 'dev-driver-1',
    name: 'Lucas Fernandes',
    university: 'Engenharia Mecânica · CEFET-MG Nova Suíça',
    avatarUrl: null,
    rating: 4.7,
    ridesCount: 54,
};

const DRIVER_WITHOUT_RATING: PublicProfile = {
    id: 'dev-driver-2',
    name: 'Camila Ribeiro',
    university: 'Arquitetura e Urbanismo · PUC Minas',
    avatarUrl: null,
    rating: null,
    ridesCount: 0,
};

const PASSENGER_WITH_RATING: PublicProfile = {
    id: 'dev-passenger-1',
    name: 'Bruno Andrade',
    university: 'Ciência da Computação · PUC Minas',
    avatarUrl: null,
    rating: 4.9,
    ridesCount: 12,
};

const PASSENGER_WITHOUT_RATING: PublicProfile = {
    id: 'dev-passenger-2',
    name: 'Marina Costa',
    university: 'Direito · UFMG',
    avatarUrl: null,
    rating: null,
    ridesCount: 0,
};

function openDriver(profile: PublicProfile) {
    router.push(driverProfileHref(profile));
}

function openPassenger(profile: PublicProfile) {
    router.push(passengerProfileHref(profile));
}

export function DevShortcuts() {
    return (
        <ScrollView contentContainerClassName="gap-4 px-4 pb-8 pt-2">
            <View className="gap-1">
                <Text variant="subtitle">Driver public profile</Text>
                <Text tone="muted">
                    Opens the screen with sample data, until the ride search exists.
                </Text>
            </View>
            <Button label="Driver with rating" onPress={() => openDriver(DRIVER_WITH_RATING)} />
            <Button
                label="Driver without rating"
                variant="secondary"
                onPress={() => openDriver(DRIVER_WITHOUT_RATING)}
            />
            <View className="gap-1 pt-4">
                <Text variant="subtitle">Passenger public profile</Text>
                <Text tone="muted">View of the driver when rating a request.</Text>
            </View>
            <Button
                label="Passenger with rating"
                onPress={() => openPassenger(PASSENGER_WITH_RATING)}
            />
            <Button
                label="Passenger without rating"
                variant="secondary"
                onPress={() => openPassenger(PASSENGER_WITHOUT_RATING)}
            />
        </ScrollView>
    );
}

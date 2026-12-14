import { useLocalSearchParams } from 'expo-router';

import { PublicProfileView } from '@/components/public-profile-view';
import { parsePublicProfile, type PublicProfileParams } from '@/lib/public-profile';

export default function PassengerProfileScreen() {
    const params = useLocalSearchParams<PublicProfileParams>();
    return <PublicProfileView title="Perfil do passageiro" profile={parsePublicProfile(params)} />;
}

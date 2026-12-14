import { useLocalSearchParams } from 'expo-router';

import { PublicProfileView } from '@/components/public-profile-view';
import { parsePublicProfile, type PublicProfileParams } from '@/lib/public-profile';

export default function DriverProfileScreen() {
    const params = useLocalSearchParams<PublicProfileParams>();
    return <PublicProfileView title="Perfil do motorista" profile={parsePublicProfile(params)} />;
}

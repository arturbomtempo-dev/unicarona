import { useSession } from '@/hooks/use-session';
import { HOME_ROUTE, LOCATION_PERMISSION_ROUTE, LOGIN_ROUTE } from '@/lib/routes';
import { Redirect } from 'expo-router';

export default function IndexScreen() {
    const { status, onboarding } = useSession();
    if (status !== 'signed-in') return <Redirect href={LOGIN_ROUTE} />;
    return <Redirect href={onboarding ? LOCATION_PERMISSION_ROUTE : HOME_ROUTE} />;
}

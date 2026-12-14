import { useSession } from './use-session';

export type Mode = 'passenger' | 'driver';

export const MODE_LABEL: Record<Mode, string> = {
    passenger: 'passageira',
    driver: 'motorista',
};

export function useMode(): { mode: Mode } {
    const { user } = useSession();
    return { mode: user?.offersRides ? 'driver' : 'passenger' };
}

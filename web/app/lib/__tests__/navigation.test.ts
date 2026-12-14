import { describe, expect, it } from 'vitest';

import { dockNavigation, visibleNavigation } from '../navigation';

const routes = (offersRides: boolean) => visibleNavigation(offersRides).map((item) => item.to);
const dockRoutes = (offersRides: boolean) => dockNavigation(offersRides).map((item) => item.to);

describe('visibleNavigation', () => {
    it('shows the ride history to passengers and drivers', () => {
        expect(routes(false)).toContain('/historico');
        expect(routes(true)).toContain('/historico');
    });

    it('matches the passenger tabs of the app', () => {
        expect(routes(false)).toEqual(['/inicio', '/painel', '/historico', '/perfil']);
    });

    it('matches the driver tabs of the app', () => {
        expect(routes(true)).toEqual([
            '/inicio',
            '/caronas/nova',
            '/caronas',
            '/painel',
            '/historico',
            '/perfil',
        ]);
    });
});

describe('dockNavigation', () => {
    it('keeps five tabs on small screens, like the app', () => {
        expect(dockRoutes(false)).toEqual(['/inicio', '/painel', '/perfil']);
        expect(dockRoutes(true)).toEqual([
            '/inicio',
            '/caronas/nova',
            '/caronas',
            '/painel',
            '/perfil',
        ]);
    });
});

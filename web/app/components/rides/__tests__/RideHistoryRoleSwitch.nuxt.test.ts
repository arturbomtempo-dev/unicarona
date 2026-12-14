import { mountSuspended } from '@nuxt/test-utils/runtime';
import { describe, expect, it } from 'vitest';

import type { RideHistoryRole } from '@/lib/rides-api';
import RideHistoryRoleSwitch from '../RideHistoryRoleSwitch.vue';

async function openSwitch(role: RideHistoryRole) {
    const roleSwitch = await mountSuspended(RideHistoryRoleSwitch, {
        props: {
            modelValue: role,
            'onUpdate:modelValue': (value: RideHistoryRole) =>
                roleSwitch.setProps({ modelValue: value }),
        },
    });
    return roleSwitch;
}

describe('RideHistoryRoleSwitch', () => {
    it('offers the two roles and marks the current one', async () => {
        const roleSwitch = await openSwitch('passenger');

        expect(roleSwitch.attributes('role')).toBe('radiogroup');
        expect(roleSwitch.attributes('aria-label')).toBe('Ver o histórico como');
        const radios = roleSwitch.findAll('[role="radio"]');
        expect(radios.map((radio) => radio.text())).toEqual(['Passageiro', 'Motorista']);
        expect(radios.map((radio) => radio.attributes('aria-checked'))).toEqual(['true', 'false']);
    });

    it('switches to the role the person picks', async () => {
        const roleSwitch = await openSwitch('passenger');

        await roleSwitch.findAll('[role="radio"]')[1]!.trigger('click');

        expect(roleSwitch.emitted('update:modelValue')).toEqual([['driver']]);
        expect(
            roleSwitch.findAll('[role="radio"]').map((radio) => radio.attributes('aria-checked'))
        ).toEqual(['false', 'true']);
    });
});

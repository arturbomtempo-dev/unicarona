import * as Location from 'expo-location';
import Storage from 'expo-sqlite/kv-store';

import {
    BACKGROUND_LOCATION_TASK,
    askBackgroundLocationOnce,
    onBackgroundSend,
    sendBackgroundLocations,
    startBackgroundLocation,
    stopBackgroundLocation,
} from '../background-location';

type TaskBody = (input: {
    data?: { locations?: Location.LocationObject[] };
    error?: unknown;
}) => Promise<void>;

const mockSendLocation = jest.fn();
let mockTaskDefined = true;
let mockTask: TaskBody | undefined;

jest.mock('expo-location', () => ({
    Accuracy: { High: 4 },
    getBackgroundPermissionsAsync: jest.fn(),
    requestBackgroundPermissionsAsync: jest.fn(),
    hasStartedLocationUpdatesAsync: jest.fn(),
    startLocationUpdatesAsync: jest.fn(),
    stopLocationUpdatesAsync: jest.fn(),
}));
jest.mock('expo-task-manager', () => ({
    isTaskDefined: () => mockTaskDefined,
    defineTask: jest.fn((_name: string, body: TaskBody) => {
        mockTask = body;
    }),
}));
jest.mock('expo-sqlite/kv-store', () => ({
    __esModule: true,
    default: { getItemSync: jest.fn(), setItemSync: jest.fn(), removeItemSync: jest.fn() },
}));
jest.mock('../api', () => ({ api: {} }));
jest.mock('../tracking-api', () => ({
    SEND_INTERVAL_MS: 5_000,
    sendLocation: (...args: unknown[]) => mockSendLocation(...args),
}));

const current = jest.mocked(Location.getBackgroundPermissionsAsync);
const request = jest.mocked(Location.requestBackgroundPermissionsAsync);
const storage = jest.mocked(Storage);

const response = (granted: boolean, canAskAgain: boolean) =>
    ({ granted, canAskAgain }) as Location.LocationPermissionResponse;

const point = (latitude: number, accuracy: number | null = 8) =>
    ({
        coords: { latitude, longitude: -43.99, accuracy },
        timestamp: 0,
    }) as unknown as Location.LocationObject;

let clock = Date.UTC(2030, 9, 11, 7, 0);

function nextBatchAt(offsetMs = 60_000) {
    clock += offsetMs;
    jest.spyOn(Date, 'now').mockReturnValue(clock);
}

describe('askBackgroundLocationOnce', () => {
    it('opens the system prompt only the first time it is still pending', async () => {
        current.mockResolvedValue(response(false, true));
        request.mockResolvedValue(response(true, true));

        expect(await askBackgroundLocationOnce()).toBe('granted');
        expect(await askBackgroundLocationOnce()).toBe('denied');
        expect(request).toHaveBeenCalledTimes(1);
    });

    it('does not ask again once granted or blocked', async () => {
        request.mockClear();
        current.mockResolvedValue(response(true, true));
        expect(await askBackgroundLocationOnce()).toBe('granted');
        current.mockResolvedValue(response(false, false));
        expect(await askBackgroundLocationOnce()).toBe('blocked');
        expect(request).not.toHaveBeenCalled();
    });
});

describe('sendBackgroundLocations', () => {
    beforeEach(() => {
        mockSendLocation.mockReset().mockResolvedValue(undefined);
        storage.getItemSync.mockReset().mockReturnValue('ride-1');
        nextBatchAt();
    });

    afterEach(() => {
        jest.restoreAllMocks();
    });

    it('sends only the latest position of the batch for the followed ride', async () => {
        await sendBackgroundLocations([point(-19.91), point(-19.92), point(-19.93, 5)]);

        expect(storage.getItemSync).toHaveBeenCalledWith('unicarona.followed-ride');
        expect(mockSendLocation).toHaveBeenCalledTimes(1);
        expect(mockSendLocation).toHaveBeenCalledWith(expect.anything(), 'ride-1', {
            latitude: -19.93,
            longitude: -43.99,
            accuracyMeters: 5,
        });
    });

    it('sends the accuracy as null when the device does not report it', async () => {
        await sendBackgroundLocations([point(-19.93, null)]);

        expect(mockSendLocation.mock.calls[0][2].accuracyMeters).toBeNull();
    });

    it('waits 5 seconds between two sends, as the app does with the screen open', async () => {
        await sendBackgroundLocations([point(-19.91)]);
        nextBatchAt(4_000);
        await sendBackgroundLocations([point(-19.92)]);
        nextBatchAt(1_000);
        await sendBackgroundLocations([point(-19.93)]);

        expect(mockSendLocation.mock.calls.map(([, , location]) => location.latitude)).toEqual([
            -19.91, -19.93,
        ]);
    });

    it.each([
        [
            'no ride is being followed',
            () => storage.getItemSync.mockReturnValue(null),
            [point(-19.9)],
        ],
        [
            'the stored ride cannot be read',
            () =>
                storage.getItemSync.mockImplementation(() => {
                    throw new Error('database is locked');
                }),
            [point(-19.9)],
        ],
        ['the batch has no position', () => undefined, []],
    ])('sends nothing when %s', async (_, prepare, locations) => {
        prepare();

        await sendBackgroundLocations(locations);

        expect(mockSendLocation).not.toHaveBeenCalled();
    });

    it('tells the tracking screen when each position was sent', async () => {
        const listener = jest.fn();
        const unsubscribe = onBackgroundSend(listener);

        await sendBackgroundLocations([point(-19.91)]);

        expect(listener).toHaveBeenCalledWith({ sentAt: clock });
        unsubscribe();
    });

    it('tells the tracking screen when a send fails, so it can show the problem', async () => {
        const conflict = Object.assign(new Error('Conflict'), { status: 409 });
        mockSendLocation.mockRejectedValue(conflict);
        const listener = jest.fn();
        const unsubscribe = onBackgroundSend(listener);

        await expect(sendBackgroundLocations([point(-19.91)])).resolves.toBeUndefined();

        expect(listener).toHaveBeenCalledWith({ error: conflict });
        unsubscribe();
    });

    it('stops telling a screen that is no longer listening', async () => {
        const listener = jest.fn();
        onBackgroundSend(listener)();

        await sendBackgroundLocations([point(-19.91)]);

        expect(listener).not.toHaveBeenCalled();
    });
});

describe('starting and stopping the background sending', () => {
    const hasStarted = jest.mocked(Location.hasStartedLocationUpdatesAsync);
    const start = jest.mocked(Location.startLocationUpdatesAsync);
    const stop = jest.mocked(Location.stopLocationUpdatesAsync);

    beforeEach(() => {
        hasStarted.mockReset();
        start.mockReset().mockResolvedValue(undefined);
        stop.mockReset().mockResolvedValue(undefined);
        storage.setItemSync.mockReset();
        storage.removeItemSync.mockReset();
    });

    it('remembers the ride and starts the Android service with its fixed notification', async () => {
        hasStarted.mockResolvedValue(false);

        await startBackgroundLocation('ride-1');

        expect(storage.setItemSync).toHaveBeenCalledWith('unicarona.followed-ride', 'ride-1');
        expect(start).toHaveBeenCalledWith(BACKGROUND_LOCATION_TASK, {
            accuracy: Location.Accuracy.High,
            timeInterval: 5_000,
            distanceInterval: 0,
            pausesUpdatesAutomatically: false,
            foregroundService: {
                notificationTitle: 'Corrida em andamento',
                notificationBody: 'O UniCarona está enviando sua localização aos passageiros.',
            },
        });
    });

    it('only switches the followed ride when the service is already running', async () => {
        hasStarted.mockResolvedValue(true);

        await startBackgroundLocation('ride-2');

        expect(storage.setItemSync).toHaveBeenCalledWith('unicarona.followed-ride', 'ride-2');
        expect(start).not.toHaveBeenCalled();
    });

    it('forgets the ride and stops the running service', async () => {
        hasStarted.mockResolvedValue(true);

        await stopBackgroundLocation();

        expect(storage.removeItemSync).toHaveBeenCalledWith('unicarona.followed-ride');
        expect(stop).toHaveBeenCalledWith(BACKGROUND_LOCATION_TASK);
    });

    it('does not stop a service that is not running', async () => {
        hasStarted.mockResolvedValue(false);

        await stopBackgroundLocation();

        expect(stop).not.toHaveBeenCalled();
    });

    it('gives up quietly when the stored ride cannot be removed', async () => {
        storage.removeItemSync.mockImplementation(() => {
            throw new Error('database is locked');
        });

        await expect(stopBackgroundLocation()).resolves.toBeUndefined();
        expect(hasStarted).not.toHaveBeenCalled();
    });
});

describe('background task', () => {
    function loadWithTask(): TaskBody {
        mockTaskDefined = false;
        mockTask = undefined;
        jest.isolateModules(() => {
            jest.requireActual('../background-location');
        });
        mockTaskDefined = true;
        return mockTask!;
    }

    beforeEach(() => {
        mockSendLocation.mockReset().mockResolvedValue(undefined);
        storage.getItemSync.mockReset().mockReturnValue('ride-1');
        nextBatchAt();
    });

    afterEach(() => {
        jest.restoreAllMocks();
    });

    it('registers the task once, under the name the service uses', () => {
        const { defineTask } =
            jest.requireMock<typeof import('expo-task-manager')>('expo-task-manager');
        jest.mocked(defineTask).mockClear();

        loadWithTask();

        expect(defineTask).toHaveBeenCalledWith(BACKGROUND_LOCATION_TASK, expect.any(Function));
    });

    it('sends the positions the system delivers with the app minimized', async () => {
        const task = loadWithTask();

        await task({ data: { locations: [point(-19.95)] } });

        expect(mockSendLocation).toHaveBeenCalledWith(expect.anything(), 'ride-1', {
            latitude: -19.95,
            longitude: -43.99,
            accuracyMeters: 8,
        });
    });

    it.each([
        [
            'the system reports an error, even with a position',
            { error: new Error('location unavailable'), data: { locations: [point(-19.95)] } },
        ],
        ['the system delivers no position', { data: {} }],
    ])('sends nothing when %s', async (_, input) => {
        const task = loadWithTask();

        await task(input);

        expect(mockSendLocation).not.toHaveBeenCalled();
    });
});

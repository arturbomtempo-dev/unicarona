import { fireEvent, render, screen } from '@testing-library/react-native';
import { AvatarPicker } from '../avatar-picker';

const mockGetMediaLibraryPermissionsAsync = jest.fn();
const mockRequestMediaLibraryPermissionsAsync = jest.fn();
const mockLaunchImageLibraryAsync = jest.fn();
const mockGetCameraPermissionsAsync = jest.fn();
const mockRequestCameraPermissionsAsync = jest.fn();
const mockLaunchCameraAsync = jest.fn();

jest.mock('expo-image-picker', () => ({
    getMediaLibraryPermissionsAsync: (...args: unknown[]) =>
        mockGetMediaLibraryPermissionsAsync(...args),
    requestMediaLibraryPermissionsAsync: (...args: unknown[]) =>
        mockRequestMediaLibraryPermissionsAsync(...args),
    launchImageLibraryAsync: (...args: unknown[]) => mockLaunchImageLibraryAsync(...args),
    getCameraPermissionsAsync: (...args: unknown[]) => mockGetCameraPermissionsAsync(...args),
    requestCameraPermissionsAsync: (...args: unknown[]) =>
        mockRequestCameraPermissionsAsync(...args),
    launchCameraAsync: (...args: unknown[]) => mockLaunchCameraAsync(...args),
}));

jest.mock(
    'react-native-safe-area-context',
    () => jest.requireActual('react-native-safe-area-context/jest/mock').default
);

const asset = {
    uri: 'file:///photo.jpg',
    mimeType: 'image/jpeg',
    fileName: 'photo.jpg',
    fileSize: 1024,
};

async function renderPicker() {
    const onChange = jest.fn();
    const onInvalid = jest.fn();
    await render(<AvatarPicker value={null} onChange={onChange} onInvalid={onInvalid} />);
    return { onChange, onInvalid };
}

async function openSheetAndChoose(label: string) {
    await fireEvent.press(screen.getByRole('button', { name: 'Escolher foto de perfil' }));
    await fireEvent.press(screen.getByRole('button', { name: label }));
}

describe('AvatarPicker', () => {
    beforeEach(() => {
        jest.clearAllMocks();
    });

    it('picks a photo from the gallery when permission is already granted', async () => {
        mockGetMediaLibraryPermissionsAsync.mockResolvedValue({ granted: true, canAskAgain: true });
        mockLaunchImageLibraryAsync.mockResolvedValue({ canceled: false, assets: [asset] });
        const { onChange } = await renderPicker();

        await openSheetAndChoose('Escolher da galeria');

        expect(mockRequestMediaLibraryPermissionsAsync).not.toHaveBeenCalled();
        expect(onChange).toHaveBeenCalledWith(
            expect.objectContaining({ uri: asset.uri, mimeType: 'image/jpeg' })
        );
    });

    it('requests gallery permission when not yet granted and proceeds if accepted', async () => {
        mockGetMediaLibraryPermissionsAsync.mockResolvedValue({
            granted: false,
            canAskAgain: true,
        });
        mockRequestMediaLibraryPermissionsAsync.mockResolvedValue({ granted: true });
        mockLaunchImageLibraryAsync.mockResolvedValue({ canceled: false, assets: [asset] });
        const { onChange } = await renderPicker();

        await openSheetAndChoose('Escolher da galeria');

        expect(mockRequestMediaLibraryPermissionsAsync).toHaveBeenCalledTimes(1);
        expect(onChange).toHaveBeenCalled();
    });

    it('reports an error and does not open the gallery when permission is denied', async () => {
        mockGetMediaLibraryPermissionsAsync.mockResolvedValue({
            granted: false,
            canAskAgain: true,
        });
        mockRequestMediaLibraryPermissionsAsync.mockResolvedValue({ granted: false });
        const { onChange, onInvalid } = await renderPicker();

        await openSheetAndChoose('Escolher da galeria');

        expect(mockLaunchImageLibraryAsync).not.toHaveBeenCalled();
        expect(onChange).not.toHaveBeenCalled();
        expect(onInvalid).toHaveBeenCalledWith(
            'É preciso permitir o acesso às fotos para escolher uma imagem.'
        );
    });

    it('points to the device settings when gallery permission is permanently blocked', async () => {
        mockGetMediaLibraryPermissionsAsync.mockResolvedValue({
            granted: false,
            canAskAgain: false,
        });
        const { onInvalid } = await renderPicker();

        await openSheetAndChoose('Escolher da galeria');

        expect(mockRequestMediaLibraryPermissionsAsync).not.toHaveBeenCalled();
        expect(mockLaunchImageLibraryAsync).not.toHaveBeenCalled();
        expect(onInvalid).toHaveBeenCalledWith(
            'O acesso às fotos está bloqueado. Permita nas configurações do celular.'
        );
    });

    it('takes a photo with the camera when permission is granted', async () => {
        mockGetCameraPermissionsAsync.mockResolvedValue({ granted: true, canAskAgain: true });
        mockLaunchCameraAsync.mockResolvedValue({ canceled: false, assets: [asset] });
        const { onChange } = await renderPicker();

        await openSheetAndChoose('Tirar foto');

        expect(mockRequestCameraPermissionsAsync).not.toHaveBeenCalled();
        expect(onChange).toHaveBeenCalled();
    });

    it('reports an error and does not open the camera when permission is denied', async () => {
        mockGetCameraPermissionsAsync.mockResolvedValue({ granted: false, canAskAgain: true });
        mockRequestCameraPermissionsAsync.mockResolvedValue({ granted: false });
        const { onChange, onInvalid } = await renderPicker();

        await openSheetAndChoose('Tirar foto');

        expect(mockLaunchCameraAsync).not.toHaveBeenCalled();
        expect(onChange).not.toHaveBeenCalled();
        expect(onInvalid).toHaveBeenCalledWith(
            'É preciso permitir o acesso à câmera para tirar uma foto.'
        );
    });

    it('does nothing when the photo is canceled', async () => {
        mockGetCameraPermissionsAsync.mockResolvedValue({ granted: true, canAskAgain: true });
        mockLaunchCameraAsync.mockResolvedValue({ canceled: true });
        const { onChange, onInvalid } = await renderPicker();

        await openSheetAndChoose('Tirar foto');

        expect(onChange).not.toHaveBeenCalled();
        expect(onInvalid).not.toHaveBeenCalled();
    });

    it('shows the current server photo and lets the user remove it', async () => {
        const onChange = jest.fn();
        const onInvalid = jest.fn();
        const onRemoveCurrent = jest.fn();
        await render(
            <AvatarPicker
                value={null}
                currentUrl="https://example.com/avatar.jpg"
                onChange={onChange}
                onRemoveCurrent={onRemoveCurrent}
                onInvalid={onInvalid}
            />
        );

        expect(screen.getByRole('button', { name: 'Trocar foto de perfil' })).toBeTruthy();
        await fireEvent.press(screen.getByRole('button', { name: 'Remover foto' }));

        expect(onRemoveCurrent).toHaveBeenCalledTimes(1);
        expect(onChange).not.toHaveBeenCalled();
    });

    it('removes a newly picked photo without touching the current server photo', async () => {
        const onChange = jest.fn();
        const onInvalid = jest.fn();
        const onRemoveCurrent = jest.fn();
        await render(
            <AvatarPicker
                value={asset}
                currentUrl="https://example.com/avatar.jpg"
                onChange={onChange}
                onRemoveCurrent={onRemoveCurrent}
                onInvalid={onInvalid}
            />
        );

        await fireEvent.press(screen.getByRole('button', { name: 'Remover foto' }));

        expect(onChange).toHaveBeenCalledWith(null);
        expect(onRemoveCurrent).not.toHaveBeenCalled();
    });
});

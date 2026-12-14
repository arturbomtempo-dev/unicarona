import * as ImagePicker from 'expo-image-picker';
import { Camera, Image as ImageIcon, User } from 'lucide-react-native';
import { useState } from 'react';
import { Image, Pressable, View } from 'react-native';

import { useTheme } from '@/hooks/use-theme';
import { toAvatarImage } from '@/lib/avatar-image';
import { cn } from '@/lib/cn';
import type { PickedImage } from '@/lib/users-api';
import { radius, shadow } from '@/theme/tokens';

import { ActionSheet } from './action-sheet';
import { Text } from './text';

const PHOTO_SIZE = 112;
const USER_ICON_SIZE = 32;
const CAMERA_ICON_SIZE = 18;
const OPTION_ICON_SIZE = 20;
const IMAGE_QUALITY = 0.8;

const LIBRARY_PERMISSION_MESSAGE = 'É preciso permitir o acesso às fotos para escolher uma imagem.';
const LIBRARY_PERMISSION_BLOCKED_MESSAGE =
    'O acesso às fotos está bloqueado. Permita nas configurações do celular.';
const CAMERA_PERMISSION_MESSAGE = 'É preciso permitir o acesso à câmera para tirar uma foto.';
const CAMERA_PERMISSION_BLOCKED_MESSAGE =
    'O acesso à câmera está bloqueado. Permita nas configurações do celular.';

export interface AvatarPickerProps {
    value: PickedImage | null;
    currentUrl?: string | null;
    onChange: (image: PickedImage | null) => void;
    onRemoveCurrent?: () => void;
    onInvalid: (message: string) => void;
    error?: string;
    disabled?: boolean;
}

async function ensureLibraryPermission(): Promise<boolean> {
    const current = await ImagePicker.getMediaLibraryPermissionsAsync();
    if (current.granted) return true;
    if (!current.canAskAgain) throw new Error(LIBRARY_PERMISSION_BLOCKED_MESSAGE);
    const requested = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!requested.granted) throw new Error(LIBRARY_PERMISSION_MESSAGE);
    return true;
}

async function ensureCameraPermission(): Promise<boolean> {
    const current = await ImagePicker.getCameraPermissionsAsync();
    if (current.granted) return true;
    if (!current.canAskAgain) throw new Error(CAMERA_PERMISSION_BLOCKED_MESSAGE);
    const requested = await ImagePicker.requestCameraPermissionsAsync();
    if (!requested.granted) throw new Error(CAMERA_PERMISSION_MESSAGE);
    return true;
}

export function AvatarPicker({
    value,
    currentUrl,
    onChange,
    onRemoveCurrent,
    onInvalid,
    error,
    disabled,
}: AvatarPickerProps) {
    const { theme, colors } = useTheme();
    const [sheetOpen, setSheetOpen] = useState(false);
    const displayUrl = value?.uri ?? currentUrl ?? null;

    function removePhoto() {
        if (value) onChange(null);
        else onRemoveCurrent?.();
    }

    function handleResult(result: ImagePicker.ImagePickerResult) {
        if (result.canceled) return;
        const avatar = toAvatarImage(result.assets[0]!);
        if (avatar.ok) onChange(avatar.image);
        else onInvalid(avatar.message);
    }

    async function pickFromLibrary() {
        try {
            await ensureLibraryPermission();
            const result = await ImagePicker.launchImageLibraryAsync({
                mediaTypes: ['images'],
                allowsEditing: true,
                aspect: [1, 1],
                quality: IMAGE_QUALITY,
            });
            handleResult(result);
        } catch (permissionError) {
            onInvalid((permissionError as Error).message);
        }
    }

    async function takePhoto() {
        try {
            await ensureCameraPermission();
            const result = await ImagePicker.launchCameraAsync({
                mediaTypes: ['images'],
                allowsEditing: true,
                aspect: [1, 1],
                quality: IMAGE_QUALITY,
            });
            handleResult(result);
        } catch (permissionError) {
            onInvalid((permissionError as Error).message);
        }
    }

    function selectSource(key: string) {
        if (key === 'camera') void takePhoto();
        else void pickFromLibrary();
    }

    return (
        <View className="items-center gap-2">
            <Pressable
                accessibilityRole="button"
                accessibilityLabel={
                    displayUrl ? 'Trocar foto de perfil' : 'Escolher foto de perfil'
                }
                accessibilityHint="Escolher entre tirar uma foto ou selecionar da galeria"
                disabled={disabled}
                onPress={() => setSheetOpen(true)}
                className="active:opacity-90"
            >
                <View
                    className={cn(
                        'items-center justify-center overflow-hidden rounded-full border-4 border-background bg-secondary',
                        error && 'border-destructive'
                    )}
                    style={{
                        width: PHOTO_SIZE,
                        height: PHOTO_SIZE,
                        boxShadow: shadow['glass-card'][theme],
                    }}
                >
                    {displayUrl ? (
                        <Image
                            source={{ uri: displayUrl }}
                            accessibilityIgnoresInvertColors
                            style={{ width: PHOTO_SIZE, height: PHOTO_SIZE }}
                        />
                    ) : (
                        <User size={USER_ICON_SIZE} color={colors.primary} />
                    )}
                </View>
                <View
                    className="absolute -bottom-1 -right-1 size-10 items-center justify-center rounded-full border-4 border-background bg-primary"
                    style={{ borderRadius: radius.full, boxShadow: shadow.primary[theme] }}
                >
                    <Camera size={CAMERA_ICON_SIZE} color={colors['primary-foreground']} />
                </View>
            </Pressable>

            {displayUrl ? (
                <Pressable
                    accessibilityRole="button"
                    hitSlop={8}
                    disabled={disabled}
                    onPress={removePhoto}
                    className="rounded-full px-3 py-1 active:bg-accent"
                >
                    <Text variant="caption" tone="muted" className="font-bold">
                        Remover foto
                    </Text>
                </Pressable>
            ) : null}

            {error ? (
                <Text
                    variant="caption"
                    tone="danger"
                    accessibilityRole="alert"
                    accessibilityLiveRegion="polite"
                    className="text-center"
                >
                    {error}
                </Text>
            ) : null}

            <ActionSheet
                visible={sheetOpen}
                title="Foto de perfil"
                onClose={() => setSheetOpen(false)}
                onSelect={selectSource}
                actions={[
                    {
                        key: 'camera',
                        label: 'Tirar foto',
                        icon: <Camera size={OPTION_ICON_SIZE} color={colors.foreground} />,
                    },
                    {
                        key: 'library',
                        label: 'Escolher da galeria',
                        icon: <ImageIcon size={OPTION_ICON_SIZE} color={colors.foreground} />,
                    },
                ]}
            />
        </View>
    );
}

import type { ReactNode } from 'react';
import { Modal, Pressable, View } from 'react-native';

export interface RideDialogProps {
    visible: boolean;
    onClose: () => void;
    children: ReactNode;
}

export function RideDialog({ visible, onClose, children }: RideDialogProps) {
    return (
        <Modal
            visible={visible}
            transparent
            animationType="fade"
            statusBarTranslucent
            navigationBarTranslucent
            onRequestClose={onClose}
        >
            <View className="flex-1 items-center justify-center px-4">
                <Pressable
                    className="absolute inset-0 bg-scrim"
                    accessibilityRole="button"
                    accessibilityLabel="Fechar"
                    onPress={onClose}
                />
                <View className="w-full gap-4 rounded-3xl bg-popover p-6">{children}</View>
            </View>
        </Modal>
    );
}

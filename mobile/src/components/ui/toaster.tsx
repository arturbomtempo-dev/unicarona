import { CircleAlert, CircleCheck } from 'lucide-react-native';
import { Toaster as SonnerToaster } from 'sonner-native';

import { useTheme } from '@/hooks/use-theme';
import { fontFamily, radius, text } from '@/theme/tokens';

export { toast } from 'sonner-native';

const ICON_SIZE = 20;
const DURATION_MS = 4000;

export function Toaster() {
    const { theme, colors } = useTheme();
    return (
        <SonnerToaster
            theme={theme}
            position="top-center"
            duration={DURATION_MS}
            swipeToDismissDirection="up"
            icons={{
                success: <CircleCheck size={ICON_SIZE} color={colors.success} />,
                error: <CircleAlert size={ICON_SIZE} color={colors.destructive} />,
            }}
            toastOptions={{
                style: {
                    backgroundColor: colors.background,
                    borderColor: colors.border,
                    borderWidth: 1,
                    borderRadius: radius['2xl'],
                },
                titleStyle: {
                    fontFamily: fontFamily.bold,
                    fontSize: text.sm.size,
                    lineHeight: text.sm.lineHeight,
                    color: colors['popover-foreground'],
                },
                descriptionStyle: {
                    fontFamily: fontFamily.medium,
                    fontSize: text.sm.size,
                    lineHeight: text.sm.lineHeight,
                    color: colors['muted-foreground'],
                },
            }}
        />
    );
}

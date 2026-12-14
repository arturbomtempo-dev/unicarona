import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Text } from '@/components/ui/text';
import { api, getErrorMessage } from '@/lib/api';
import { env } from '@/lib/env';

type Status = 'loading' | 'online' | 'error';

export function HealthCard() {
    const [status, setStatus] = useState<Status>('loading');
    const [message, setMessage] = useState('');

    const [attempt, setAttempt] = useState(0);

    useEffect(() => {
        let active = true;
        api.get<{ status: string }>('/health')
            .then((response) => {
                if (!active) return;
                if (response.status === 'ok') {
                    setStatus('online');
                } else {
                    setStatus('error');
                    setMessage('O servidor respondeu, mas não está saudável.');
                }
            })
            .catch((error: unknown) => {
                if (!active) return;
                setStatus('error');
                setMessage(getErrorMessage(error));
            });
        return () => {
            active = false;
        };
    }, [attempt]);

    function retry() {
        setStatus('loading');
        setAttempt((n) => n + 1);
    }

    return (
        <Card>
            <View className="flex-row items-center justify-between gap-3">
                <Text variant="subtitle">Servidor</Text>
                {status === 'loading' ? <Badge label="Verificando" variant="muted" /> : null}
                {status === 'online' ? <Badge label="Online" variant="success" /> : null}
                {status === 'error' ? <Badge label="Indisponível" variant="danger" /> : null}
            </View>
            <Text variant="label" tone="muted" accessibilityLiveRegion="polite">
                {status === 'loading' ? 'Consultando o back-end.' : null}
                {status === 'online'
                    ? `O back-end respondeu em ${env.useMock ? 'modo de exemplo (mock)' : env.apiUrl}.`
                    : null}
                {status === 'error' ? message : null}
            </Text>
            {status === 'error' ? (
                <Button label="Tentar de novo" variant="outline" size="sm" onPress={retry} />
            ) : null}
        </Card>
    );
}

import { MapPin, Search, X } from 'lucide-react-native';
import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Text } from '@/components/ui/text';
import { useSearch, type Suggestion } from '@/hooks/use-search';
import { useTheme } from '@/hooks/use-theme';
import { cn } from '@/lib/cn';
import { splitByTerm } from '@/lib/highlight';
import { text } from '@/theme/tokens';

export interface SearchAutocompleteProps {
    search: (term: string) => Promise<Suggestion[]>;
    onSelect: (suggestion: Suggestion) => void;
    onDeselect?: () => void;
    placeholder?: string;
    delayMs?: number;
    minLength?: number;
    maxResults?: number;
    icon?: (color: string) => ReactNode;
    inputIcon?: (color: string) => ReactNode;
    initialValue?: string;
}

export function SearchAutocomplete({
    search,
    onSelect,
    onDeselect,
    placeholder = 'Buscar',
    delayMs,
    minLength,
    maxResults = 5,
    icon,
    inputIcon,
    initialValue,
}: SearchAutocompleteProps) {
    const { colors } = useTheme();
    const { query, setQuery, selected, status, suggestions, term, select, clear, retry } =
        useSearch({ search, delayMs, minLength, initialQuery: initialValue });

    const iconSize = text.base.size;

    function changeQuery(value: string) {
        if (selected !== null && value.trim() !== selected) onDeselect?.();
        setQuery(value);
    }

    function clearQuery() {
        if (selected !== null) onDeselect?.();
        clear();
    }

    return (
        <View className="gap-2">
            <View className="justify-center">
                <View pointerEvents="none" className="absolute left-4 z-10">
                    {inputIcon ? (
                        inputIcon(colors['muted-foreground'])
                    ) : (
                        <Search size={iconSize} color={colors['muted-foreground']} />
                    )}
                </View>
                <Input
                    value={query}
                    onChangeText={changeQuery}
                    placeholder={placeholder}
                    className="pl-12 pr-12"
                    autoCorrect={false}
                    returnKeyType="search"
                    accessibilityLabel={placeholder}
                />
                <View className="absolute right-1 z-10 size-control-md items-center justify-center">
                    {status === 'searching' ? (
                        <ActivityIndicator color={colors.primary} accessibilityLabel="Buscando" />
                    ) : query.length > 0 ? (
                        <Pressable
                            accessibilityRole="button"
                            accessibilityLabel="Limpar busca"
                            onPress={clearQuery}
                            className="size-control-md items-center justify-center rounded-full active:bg-accent"
                        >
                            <X size={iconSize} color={colors['muted-foreground']} />
                        </Pressable>
                    ) : null}
                </View>
            </View>

            {status !== 'idle' && status !== 'searching' ? (
                <View
                    className="overflow-hidden rounded-2xl border border-border bg-card"
                    accessibilityLiveRegion="polite"
                >
                    {status === 'ready'
                        ? suggestions.slice(0, maxResults).map((suggestion, index) => (
                              <Pressable
                                  key={suggestion.id}
                                  accessibilityRole="button"
                                  accessibilityLabel={[suggestion.title, suggestion.subtitle]
                                      .filter(Boolean)
                                      .join(', ')}
                                  onPress={() => {
                                      select(suggestion);
                                      onSelect(suggestion);
                                  }}
                                  className={cn(
                                      'flex-row items-center gap-3 px-4 py-3 active:bg-accent',
                                      index > 0 && 'border-t border-border'
                                  )}
                              >
                                  {icon ? (
                                      icon(colors['muted-foreground'])
                                  ) : (
                                      <MapPin size={iconSize} color={colors['muted-foreground']} />
                                  )}
                                  <View className="flex-1">
                                      <Text variant="label" numberOfLines={1}>
                                          {splitByTerm(suggestion.title, term).map((segment, i) => (
                                              <Text
                                                  key={i}
                                                  variant="label"
                                                  className={
                                                      segment.highlighted
                                                          ? 'text-primary font-extrabold'
                                                          : 'font-medium'
                                                  }
                                              >
                                                  {segment.text}
                                              </Text>
                                          ))}
                                      </Text>
                                      {suggestion.subtitle ? (
                                          <Text variant="caption" tone="muted" numberOfLines={1}>
                                              {suggestion.subtitle}
                                          </Text>
                                      ) : null}
                                  </View>
                              </Pressable>
                          ))
                        : null}

                    {status === 'empty' ? (
                        <View className="px-4 py-4">
                            <Text tone="muted">Nenhum resultado para “{term}”.</Text>
                        </View>
                    ) : null}

                    {status === 'error' ? (
                        <View className="gap-3 px-4 py-4">
                            <Text tone="danger">Não foi possível buscar agora.</Text>
                            <Button
                                label="Tentar de novo"
                                variant="outline"
                                size="sm"
                                onPress={retry}
                            />
                        </View>
                    ) : null}
                </View>
            ) : null}
        </View>
    );
}

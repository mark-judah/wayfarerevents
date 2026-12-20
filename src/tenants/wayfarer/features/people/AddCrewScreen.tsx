import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Screen } from '@/src/core/ui/Screen';
import { Button } from '@/src/core/ui/Button';
import { EmptyState } from '@/src/core/ui/EmptyState';
import { SearchField } from '@/src/core/ui/SearchField';
import { Spinner } from '@/src/core/ui/Spinner';
import { useToast } from '@/src/core/ui/Toast';
import { mapAxiosError } from '@/src/core/api/client';
import { useAuthStore } from '@/src/core/auth/store';
import { COLORS, fontFamily, fontSize, spacing, borderRadius } from '@/src/core/theme';
import { fetchCasualList } from '@/src/tenants/wayfarer/api/casuals-api';
import { addEventCrew } from '@/src/tenants/wayfarer/api/people-api';
import { canCreateCasuals, resolveRole } from '@/src/tenants/wayfarer/navigation';
import { mapCasualSummary, type CasualSummary } from '@/src/tenants/wayfarer/lib/casual-mappers';
import { EmploymentChip } from '../shared/PersonChips';
import { PersonPhoto } from '../shared/PersonPhoto';

export function AddCrewScreen() {
  const params = useLocalSearchParams<{ event?: string }>();
  const eventId = typeof params.event === 'string' ? params.event : '';
  const toast = useToast();
  const role = resolveRole(useAuthStore((s) => s.roles));
  const isManager = canCreateCasuals(role);

  const [query, setQuery] = useState('');
  const [results, setResults] = useState<CasualSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [addingId, setAddingId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const timer = setTimeout(() => {
      setLoading(true);
      setError(null);
      fetchCasualList({
        group: 'all',
        limit: 40,
        employmentType: isManager ? 'all' : 'casual',
        q: query.trim() || undefined,
      })
        .then((page) => {
          if (!active) return;
          setResults(page.data.map(mapCasualSummary));
          setLoading(false);
        })
        .catch((err) => {
          if (!active) return;
          setError(mapAxiosError(err).message);
          setLoading(false);
        });
    }, 250);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [query, isManager]);

  const add = async (person: CasualSummary) => {
    setAddingId(person.id);
    setError(null);
    try {
      await addEventCrew({ eventId, employeeId: person.id });
      toast.showSuccess(`${person.name} was added to the event team.`);
      router.back();
    } catch (err) {
      const message = mapAxiosError(err).message;
      setError(message);
      toast.showError(message);
    } finally {
      setAddingId(null);
    }
  };

  if (!eventId) {
    return <Screen title="Assign crew" back error="No event was chosen." />;
  }

  return (
    <Screen title="Assign crew" back scroll={false} contentPadded={false}>
      <View style={s.controls}>
        <SearchField
          value={query}
          onChangeText={setQuery}
          placeholder="Search name, phone or ID number"
        />
        {error ? <Text style={s.error}>{error}</Text> : null}
      </View>
      {loading ? (
        <Spinner label="Searching people…" />
      ) : results.length === 0 ? (
        <EmptyState
          icon="people-outline"
          title="No matches"
          body={
            query.trim()
              ? 'No one matches that search. Register them as a new crew member instead.'
              : 'No casuals found yet.'
          }
        />
      ) : (
        <ScrollView style={s.listScroll} contentContainerStyle={s.list} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          {results.map((person) => (
            <View key={person.id} style={s.card}>
              <View style={s.row}>
                <PersonPhoto photo={person.photo} name={person.name} size={44} />
                <View style={s.body}>
                  <Text style={s.name} numberOfLines={1}>{person.name}</Text>
                  <View style={s.chips}>
                    <EmploymentChip employmentType={person.employmentType} />
                  </View>
                  <Text style={s.meta} numberOfLines={1}>
                    {[person.phone, person.idNumber ? `ID ${person.idNumber}` : null]
                      .filter(Boolean)
                      .join(' · ') || person.id}
                  </Text>
                </View>
                <Button
                  label="Add"
                  size="sm"
                  loading={addingId === person.id}
                  disabled={addingId != null}
                  onPress={() => void add(person)}
                />
              </View>
            </View>
          ))}
        </ScrollView>
      )}
    </Screen>
  );
}

const s = StyleSheet.create({
  controls: { paddingHorizontal: spacing.gutter, paddingTop: 8 },
  error: {
    fontFamily: fontFamily.regular,
    fontSize: fontSize.xs,
    color: COLORS.danger,
    marginBottom: spacing.sm,
  },
  listScroll: { flex: 1 },
  list: { paddingHorizontal: spacing.gutter, paddingBottom: 32 },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: borderRadius.xl,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: spacing.md,
    marginBottom: 14,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  body: { flex: 1 },
  name: {
    fontFamily: fontFamily.bold,
    fontSize: 16.5,
    lineHeight: 22,
    color: COLORS.text,
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 3 },
  meta: {
    fontFamily: fontFamily.mono,
    fontSize: 11.5,
    lineHeight: 16,
    color: COLORS.textSecondary,
    marginTop: 3,
  },
});

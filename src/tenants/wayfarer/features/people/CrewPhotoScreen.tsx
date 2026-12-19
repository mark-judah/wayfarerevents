import { useEffect, useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Screen } from '@/src/core/ui/Screen';
import { Alert, Card } from '@/src/core/ui/Card';
import { Button } from '@/src/core/ui/Button';
import { useToast } from '@/src/core/ui/Toast';
import { mapAxiosError } from '@/src/core/api/client';
import { COLORS, fontFamily, fontSize, spacing } from '@/src/core/theme';
import { fetchCrewProfile, updateCrewPhoto } from '@/src/tenants/wayfarer/api/people-api';
import { PhotoPicker } from '../shared/PhotoPicker';

/** Photo-only update reachable from attendance: team leaders can give an
 *  existing crew member a photo without re-entering their personal details. */
export function CrewPhotoScreen() {
  const params = useLocalSearchParams<{ id?: string }>();
  const id = typeof params.id === 'string' ? params.id : '';
  const toast = useToast();
  const [name, setName] = useState('');
  const [image, setImage] = useState<string | null>(null);
  const [loading, setLoading] = useState(!!id);
  const [loadError, setLoadError] = useState<string | null>(id ? null : 'Choose a person.');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    let active = true;
    fetchCrewProfile(id)
      .then((profile) => {
        if (!active) return;
        setName(profile.name);
        setImage(profile.photo);
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setLoadError(mapAxiosError(err).message);
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id]);

  const save = async () => {
    if (!id) return;
    if (!image) {
      setError("Take or choose the person's photo before saving.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await updateCrewPhoto({ id, image });
      toast.showSuccess(`Photo saved for ${name || 'the crew member'}.`);
      router.back();
    } catch (err) {
      setError(mapAxiosError(err).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen
      title="Add photo"
      back
      loading={loading}
      error={loadError}
      footer={
        <Button
          label="Save photo"
          onPress={() => void save()}
          loading={saving}
          disabled={!image}
        />
      }
    >
      <Text style={s.lead}>
        Add a clear face photo{name ? ` for ${name}` : ''} so attendance can be marked. Only the
        photo changes; their personal details stay as they are.
      </Text>
      <Card title="Photo">
        <PhotoPicker
          value={image}
          name={name || 'Crew member'}
          onChange={(url) => {
            setImage(url);
            if (error) setError(null);
          }}
        />
      </Card>
      {error ? <Alert tone="danger">{error}</Alert> : null}
    </Screen>
  );
}

const s = StyleSheet.create({
  lead: {
    fontFamily: fontFamily.regular,
    fontSize: fontSize.sm,
    lineHeight: 20,
    color: COLORS.textSecondary,
    marginBottom: spacing.lg,
  },
});

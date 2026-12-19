import { useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { mapAxiosError } from '@/src/core/api/client';
import { newPhotoName, uploadFile } from '@/src/core/api/upload';
import { Button } from '@/src/core/ui/Button';
import { COLORS, fontFamily, fontSize, spacing } from '@/src/core/theme';
import { PersonPhoto } from './PersonPhoto';

/** Capture or choose a crew photo and upload it immediately to Frappe. The
 *  returned value is the uploaded file_url saved on Employee.image. */
function photoMimeType(asset: { mimeType?: string | null; fileName?: string | null; uri: string }): string {
  if (asset.mimeType && asset.mimeType.startsWith('image/')) return asset.mimeType;
  const name = `${asset.fileName ?? ''} ${asset.uri}`.toLowerCase();
  if (name.includes('.png')) return 'image/png';
  if (name.includes('.webp')) return 'image/webp';
  if (name.includes('.heic')) return 'image/heic';
  if (name.includes('.gif')) return 'image/gif';
  return 'image/jpeg';
}

export function PhotoPicker({
  value,
  name,
  onChange,
}: {
  value: string | null;
  name: string;
  onChange: (fileUrl: string | null) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const pick = async (fromCamera: boolean) => {
    setError(null);
    try {
      if (fromCamera) {
        const permission = await ImagePicker.requestCameraPermissionsAsync();
        if (!permission.granted) {
          setError('Camera access is needed to take a photo. Allow it in system settings.');
          return;
        }
      }
      const result = fromCamera
        ? await ImagePicker.launchCameraAsync({
            mediaTypes: ['images'],
            allowsEditing: true,
            aspect: [1, 1],
            quality: 0.6,
          })
        : await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ['images'],
            allowsEditing: true,
            aspect: [1, 1],
            quality: 0.6,
          });
      if (result.canceled || !result.assets || result.assets.length === 0) return;
      const asset = result.assets[0];
      setBusy(true);
      const uploaded = await uploadFile({
        uri: asset.uri,
        name: asset.fileName ?? newPhotoName(),
        mimeType: photoMimeType(asset),
        isPrivate: false,
      });
      onChange(uploaded.fileUrl);
    } catch (err) {
      setError(mapAxiosError(err).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={s.wrap}>
      <View style={s.previewRow}>
        <PersonPhoto photo={value} name={name || 'New crew'} size={92} />
        {busy ? <ActivityIndicator color={COLORS.primary} style={s.spinner} /> : null}
      </View>
      <View style={s.actions}>
        <Button
          label={value ? 'Retake photo' : 'Take photo'}
          iconLeft="camera-outline"
          size="sm"
          variant="outline"
          loading={busy}
          disabled={busy}
          onPress={() => void pick(true)}
          style={s.action}
        />
        <Button
          label="Choose photo"
          iconLeft="image-outline"
          size="sm"
          variant="outline"
          disabled={busy}
          onPress={() => void pick(false)}
          style={s.action}
        />
      </View>
      <Text style={s.hint}>
        {value
          ? 'Photo uploaded. Retake it if the face is not clear.'
          : 'A clear face photo is required so the team leader can verify the person at attendance.'}
      </Text>
      {error ? <Text style={s.error}>{error}</Text> : null}
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { marginBottom: spacing.lg },
  previewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginBottom: spacing.md,
  },
  spinner: { marginLeft: spacing.xs },
  actions: { flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap' },
  action: { flexGrow: 1, flexBasis: 140 },
  hint: {
    fontFamily: fontFamily.regular,
    fontSize: fontSize.xs,
    lineHeight: 16,
    color: COLORS.textSecondary,
    marginTop: spacing.sm,
  },
  error: {
    fontFamily: fontFamily.regular,
    fontSize: fontSize.xs,
    color: COLORS.danger,
    marginTop: spacing.xs,
  },
});

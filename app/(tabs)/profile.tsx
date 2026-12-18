import Ionicons from '@expo/vector-icons/Ionicons';
import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import { useBottomTabBarHeight } from 'expo-router/js-tabs';
import { useRef, useState } from 'react';
import {
  Image, Keyboard, Platform, Pressable, StyleSheet, Text, View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ActionButton, EmptyState, ErrorState, FloatingInput, FormScrollView, Skeleton, TabScreenHeader } from '../../components/UI';
import { fonts, radius } from '../../constants/theme';
import { useTheme } from '../../context/ThemeContext';
import { useProfile } from '../../hooks/useProfile';

type Feedback = { message: string; error?: boolean };

async function webAvatarBase64(uri: string): Promise<string> {
  try {
    const image = document.createElement('img');
    image.src = uri;
    await image.decode();

    const cropSize = Math.min(image.naturalWidth, image.naturalHeight);
    const size = Math.min(cropSize, 512);
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const context = canvas.getContext('2d');
    if (!context || size === 0) throw new Error('Image has no usable dimensions.');

    const left = (image.naturalWidth - cropSize) / 2;
    const top = (image.naturalHeight - cropSize) / 2;
    context.fillStyle = '#FFFFFF';
    context.fillRect(0, 0, size, size);
    context.drawImage(image, left, top, cropSize, cropSize, 0, 0, size, size);
    const jpegUrl = canvas.toDataURL('image/jpeg', 0.7);
    const jpegPrefix = 'data:image/jpeg;base64,';
    if (!jpegUrl.startsWith(jpegPrefix)) throw new Error('JPEG encoding failed.');
    return jpegUrl.slice(jpegPrefix.length);
  } catch {
    throw new Error('Couldn’t read the selected photo. Choose another image.');
  } finally {
    if (uri.startsWith('blob:')) URL.revokeObjectURL(uri);
  }
}

export default function ProfileScreen() {
  const router = useRouter();
  const paddingBottom = useBottomTabBarHeight() + 16;
  const { colors } = useTheme();
  const { profile, email, status, reload, retrySetup, saveName, uploadAvatar } = useProfile();
  const [draftName, setDraftName] = useState<string | null>(null);
  const [nameError, setNameError] = useState('');
  const [nameFeedback, setNameFeedback] = useState<Feedback | null>(null);
  const [photoFeedback, setPhotoFeedback] = useState<Feedback | null>(null);
  const [retryPhoto, setRetryPhoto] = useState<string | null>(null);
  const [failedAvatar, setFailedAvatar] = useState<string | null>(null);
  const [busy, setBusy] = useState<'name' | 'photo' | null>(null);
  const saving = useRef(false);
  const name = draftName ?? profile?.name ?? '';
  const avatarUrl = profile?.avatarUrl;
  const showAvatar = avatarUrl && avatarUrl !== failedAvatar;
  const canWrite = status === 'ready' && !!profile;

  async function save() {
    if (!canWrite || saving.current) return;
    if (!name.trim()) {
      setNameError('Enter your name.');
      setNameFeedback(null);
      return;
    }

    saving.current = true;
    setBusy('name');
    setNameError('');
    setNameFeedback(null);
    Keyboard.dismiss();
    try {
      await saveName(name);
      setDraftName(null);
      setNameFeedback({ message: 'Name saved.' });
    } catch (failure) {
      setNameFeedback({ message: failure instanceof Error ? failure.message : 'Couldn’t save your name. Try again.', error: true });
    } finally {
      saving.current = false;
      setBusy(null);
    }
  }

  async function changePhoto(previousSelection?: string) {
    if (!canWrite || saving.current) return;
    saving.current = true;
    setBusy('photo');
    setPhotoFeedback(null);
    try {
      let base64 = previousSelection;
      if (!base64) {
        const web = Platform.OS === 'web';
        const result = await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ['images'],
          ...(web ? {} : { allowsEditing: true, aspect: [1, 1], quality: 0.7, base64: true }),
        });
        if (result.canceled) return;
        setRetryPhoto(null);
        const asset = result.assets[0];
        base64 = asset && web ? await webAvatarBase64(asset.uri) : asset?.base64 ?? undefined;
        if (!base64) throw new Error('Couldn’t read the selected photo. Choose another image.');
      }
      setRetryPhoto(base64);
      await uploadAvatar(base64);
      setRetryPhoto(null);
      setPhotoFeedback({ message: 'Photo updated.' });
    } catch (failure) {
      setPhotoFeedback({ message: failure instanceof Error ? failure.message : 'Couldn’t update your photo. Try again.', error: true });
    } finally {
      saving.current = false;
      setBusy(null);
    }
  }

  function renderFeedback(feedback: Feedback | null) {
    if (!feedback) return null;
    return (
      <Text
        accessibilityRole={feedback.error ? 'alert' : undefined}
        accessibilityLiveRegion="polite"
        style={[styles.feedback, { color: colors.ink }]}
      >
        {feedback.message}
      </Text>
    );
  }

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={[styles.screen, { backgroundColor: colors.bg }]}>
      <View style={styles.content}>
        <TabScreenHeader
          title="Profile"
          actions={
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Settings"
              disabled={busy !== null}
              onPress={() => router.push('/settings')}
              style={[styles.settings, { backgroundColor: colors.surface, borderColor: colors.divider }]}
            >
              <Ionicons accessible={false} name="settings-outline" size={21} color={colors.ink} />
            </Pressable>
          }
        />
        <FormScrollView contentContainerStyle={[styles.scroll, { paddingBottom }]}>
          {status === 'error' ? <ErrorState title="Couldn’t load your profile" onRetry={reload} /> :
            !profile && status === 'loading' ? <Skeleton label="Loading profile" rows={2} /> :
            !profile ? (
              <EmptyState
                title="Profile unavailable"
                description="Try setting up your profile again."
                action={{ label: 'Retry Setup', onPress: retrySetup }}
              />
            ) : (
              <>
                <View style={[styles.photoCard, { backgroundColor: colors.surface, borderColor: colors.divider }]}>
                  <View style={[styles.avatar, { backgroundColor: colors.lime }]}>
                    {showAvatar ? (
                      <Image
                        accessible
                        accessibilityLabel="Profile photo"
                        source={{ uri: avatarUrl }}
                        style={styles.photo}
                        onError={() => setFailedAvatar(avatarUrl)}
                      />
                    ) : <Ionicons accessible={false} name="person-outline" size={39} color={colors.onLime} />}
                  </View>
                  <Text style={[styles.displayName, { color: colors.ink }]}>{profile.name || 'Profile photo'}</Text>
                  <ActionButton
                    label={avatarUrl ? 'Change Photo' : 'Choose Photo'}
                    onPress={() => changePhoto()}
                    tone="secondary"
                    busy={busy === 'photo'}
                    disabled={!canWrite || busy === 'name'}
                  />
                  {renderFeedback(photoFeedback)}
                  {!!retryPhoto && photoFeedback?.error && (
                    <ActionButton label="Retry Upload" onPress={() => changePhoto(retryPhoto)} disabled={!canWrite || busy !== null} />
                  )}
                </View>
                <View style={styles.fields}>
                  <FloatingInput
                    label="Display name"
                    value={name}
                    error={nameError}
                    onChangeText={(value) => { setDraftName(value); setNameError(''); setNameFeedback(null); }}
                    autoComplete="name"
                    autoCapitalize="words"
                    editable={busy === null && canWrite}
                  />
                  <View style={[styles.email, { backgroundColor: colors.surface, borderColor: colors.divider }]}>
                    <Text style={[styles.emailLabel, { color: colors.muted }]}>Email</Text>
                    <Text selectable style={[styles.emailValue, { color: colors.ink }]}>{email || 'Email unavailable'}</Text>
                  </View>
                  {renderFeedback(nameFeedback)}
                  <ActionButton label="Save Name" onPress={save} busy={busy === 'name'} disabled={!canWrite || busy === 'photo'} />
                </View>
              </>
            )}
        </FormScrollView>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, paddingHorizontal: 20 },
  content: { flex: 1, alignSelf: 'center', width: '100%', maxWidth: 560 },
  settings: { width: 46, height: 46, borderRadius: radius.pill, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  scroll: { gap: 17 },
  photoCard: { alignItems: 'center', gap: 10, padding: 18, borderRadius: radius.card, borderWidth: 1 },
  avatar: { width: 90, height: 90, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  photo: { width: '100%', height: '100%' },
  displayName: { fontFamily: fonts.displayHeavy, fontSize: 19, textAlign: 'center' },
  fields: { gap: 10 },
  email: { borderWidth: 1, borderRadius: radius.input, paddingHorizontal: 14, paddingVertical: 11, gap: 4 },
  emailLabel: { fontFamily: fonts.bodySemibold, fontSize: 12 },
  emailValue: { fontFamily: fonts.body, fontSize: 16 },
  feedback: { fontFamily: fonts.bodyMedium, fontSize: 14, lineHeight: 20 },
});

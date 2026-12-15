import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { mapProfile, type ProfileRow } from '../lib/mappers';
import type { UserProfile } from '../types';

type ProfileResult = {
  id: string;
  status: 'loading' | 'ready' | 'error';
  profile: UserProfile | null;
};

const profileColumns = 'id,name,avatar_url';
const base64Alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

function photoBytes(base64: string): ArrayBuffer {
  if (!base64 || base64.length % 4 !== 0 || !/^[A-Za-z0-9+/]+={0,2}$/.test(base64)) {
    throw new Error('Couldn’t read the selected photo. Choose another image.');
  }
  const padding = base64.endsWith('==') ? 2 : base64.endsWith('=') ? 1 : 0;
  const buffer = new ArrayBuffer((base64.length / 4) * 3 - padding);
  const bytes = new Uint8Array(buffer);

  // The image picker supplies standard base64-encoded JPEG bytes on both native platforms.
  for (let input = 0, output = 0; input < base64.length; input += 4) {
    const a = base64Alphabet.indexOf(base64[input]);
    const b = base64Alphabet.indexOf(base64[input + 1]);
    const c = Math.max(0, base64Alphabet.indexOf(base64[input + 2]));
    const d = Math.max(0, base64Alphabet.indexOf(base64[input + 3]));
    bytes[output++] = (a << 2) | (b >> 4);
    if (output < bytes.length) bytes[output++] = ((b & 15) << 4) | (c >> 2);
    if (output < bytes.length) bytes[output++] = ((c & 3) << 6) | d;
  }
  return buffer;
}

export function useProfile() {
  const { client, session, profileStatus, retryProfile } = useAuth();
  const id = session?.user.id;
  const email = session?.user.email ?? '';
  const [result, setResult] = useState<ProfileResult | null>(null);
  const [revision, setRevision] = useState(0);
  const reload = useCallback(() => setRevision((value) => value + 1), []);

  useFocusEffect(useCallback(() => {
    if (!client || !id || profileStatus === 'loading') return;
    const request = new AbortController();
    setResult((previous) => ({ id, status: 'loading', profile: previous?.id === id ? previous.profile : null }));

    const load = async () => {
      try {
        const { data, error } = await client.from('profiles')
          .select(profileColumns).eq('id', id).abortSignal(request.signal).maybeSingle();
        if (error) throw error;
        if (!request.signal.aborted) {
          setResult({ id, status: 'ready', profile: data ? mapProfile(data as ProfileRow, email) : null });
        }
      } catch {
        if (!request.signal.aborted) setResult({ id, status: 'error', profile: null });
      }
    };

    void load();
    return () => request.abort();
  }, [client, email, id, profileStatus, revision]));

  async function updateProfile(values: { name?: string; avatar_url?: string }) {
    if (!client || !id) throw new Error('Sign in to update your profile.');
    const { data, error } = await client.from('profiles')
      .update({ ...values, updated_at: new Date().toISOString() })
      .eq('id', id)
      .select(profileColumns)
      .maybeSingle();
    if (error || !data) throw new Error('Couldn’t update your profile. Try again.');
    setResult({ id, status: 'ready', profile: mapProfile(data as ProfileRow, email) });
    reload();
  }

  async function saveName(value: string) {
    const name = value.trim();
    if (!name) throw new Error('Enter your name.');
    await updateProfile({ name });
  }

  async function uploadAvatar(base64: string) {
    if (!client || !id) throw new Error('Sign in to update your photo.');
    const bucket = client.storage.from('avatars');
    const path = id + '/avatar.jpg';
    const { error } = await bucket.upload(path, photoBytes(base64), {
      contentType: 'image/jpeg',
      cacheControl: '0',
      upsert: true,
    });
    if (error) throw new Error('Couldn’t upload the photo. Try again.');

    const url = new URL(bucket.getPublicUrl(path).data.publicUrl);
    url.searchParams.set('v', Date.now().toString());
    await updateProfile({ avatar_url: url.toString() });
  }

  const current = result?.id === id ? result : null;
  return {
    email,
    profile: current?.profile ?? null,
    status: !client || !id ? 'error' : profileStatus === 'loading' ? 'loading' : (current?.status ?? 'loading'),
    reload, retrySetup: retryProfile, saveName, uploadAvatar,
  } as const;
}

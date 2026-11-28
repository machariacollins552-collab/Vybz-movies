import * as DocumentPicker from 'expo-document-picker';
import { supabase } from './supabase';

export type UploadKind = 'image' | 'video' | 'subtitle';

/** Supabase free plan allows files up to 50 MB. Raise the bucket limit (paid plan) to go bigger. */
export const MAX_UPLOAD_MB = 50;

const TYPES: Record<UploadKind, string[]> = {
  image: ['image/*'],
  video: ['video/*', 'audio/*'],
  subtitle: ['text/vtt', 'text/plain', 'application/octet-stream'],
};

/** Opens the phone's file picker, uploads the chosen file, returns its public https link (or null if cancelled). */
export async function pickAndUpload(kind: UploadKind): Promise<string | null> {
  const res = await DocumentPicker.getDocumentAsync({ type: TYPES[kind], copyToCacheDirectory: true, multiple: false });
  if (res.canceled || !res.assets?.[0]) return null;
  const a = res.assets[0];
  if (a.size && a.size > MAX_UPLOAD_MB * 1024 * 1024) {
    throw new Error(`That file is ${Math.round(a.size / 1048576)} MB. The limit is ${MAX_UPLOAD_MB} MB; paste a link for bigger files.`);
  }
  if (kind === 'subtitle' && !/\.vtt$/i.test(a.name)) throw new Error('Subtitles must be a .vtt file.');

  const safe = a.name.replace(/[^a-zA-Z0-9._-]+/g, '_').slice(-80);
  const path = `${kind}/${Date.now()}-${safe}`;
  const body = await (await fetch(a.uri)).arrayBuffer();
  const { error } = await supabase.storage.from('media').upload(path, body, {
    contentType: kind === 'subtitle' ? 'text/vtt' : a.mimeType ?? undefined,
    upsert: false,
  });
  if (error) throw new Error(error.message);
  return supabase.storage.from('media').getPublicUrl(path).data.publicUrl;
}

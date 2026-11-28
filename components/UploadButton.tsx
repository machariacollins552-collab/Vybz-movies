import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { Button } from './ui';
import { pickAndUpload, type UploadKind } from '@/lib/upload';
import { colors } from '@/lib/theme';

/** "Choose from phone" button: picks a file, uploads it, hands back the public link. */
export function UploadButton({ kind, label, onDone }: { kind: UploadKind; label: string; onDone: (url: string) => void }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const run = async () => {
    setErr(null);
    setBusy(true);
    try {
      const url = await pickAndUpload(kind);
      if (url) onDone(url);
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <View style={{ marginTop: -6, marginBottom: 14, alignItems: 'flex-start' }}>
      <Button label={busy ? 'Uploading…' : label} icon="cloud-upload-outline" variant="ghost" onPress={run} busy={busy} style={{ minHeight: 44 }} />
      {err ? <Text style={{ color: colors.danger, fontSize: 13, marginTop: 6 }}>{err}</Text> : null}
    </View>
  );
}

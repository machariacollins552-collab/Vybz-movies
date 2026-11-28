import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { StatusBar } from 'expo-status-bar';
import * as ScreenOrientation from 'expo-screen-orientation';
import { useVideoPlayer, VideoView } from 'expo-video';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Button, Focusable } from '@/components/ui';
import { fetchEpisodes, fetchProgress, fetchSources, fetchSubtitles, fetchTitle, saveProgress } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { colors, radius, serif } from '@/lib/theme';
import { getSettings, useSettings } from '@/lib/settings';
import { fmtTime, isHls, pickDefaultQuality, qualityRank } from '@/lib/util';
import { activeCue, parseVtt, type Cue } from '@/lib/vtt';

type Menu = null | 'quality' | 'subs' | 'speed';
const SPEEDS = [0.75, 1, 1.25, 1.5, 2];

export default function Player() {
  const { id, ep } = useLocalSearchParams<{ id: string; ep?: string }>();
  const router = useRouter();
  const qc = useQueryClient();
  const { session } = useAuth();
  const uid = session?.user.id;
  const target = ep ? { episodeId: ep } : { titleId: id };

  const title = useQuery({ queryKey: ['title', id], queryFn: () => fetchTitle(id!), enabled: !!id });
  const episodes = useQuery({
    queryKey: ['episodes', id],
    queryFn: () => fetchEpisodes(id!),
    enabled: title.data?.kind === 'series',
  });
  const sources = useQuery({ queryKey: ['sources', ep ?? id], queryFn: () => fetchSources(target), enabled: !!id });
  const subs = useQuery({ queryKey: ['subs', ep ?? id], queryFn: () => fetchSubtitles(target), enabled: !!id });
  const progress = useQuery({
    queryKey: ['progress', id, ep ?? null, uid],
    queryFn: () => fetchProgress(id!, ep ?? null),
    enabled: !!uid && !!id,
    staleTime: 0,
  });

  const currentEp = episodes.data?.find((e) => e.id === ep);
  const nextEp = useMemo(() => {
    if (!ep || !episodes.data) return undefined;
    const i = episodes.data.findIndex((e) => e.id === ep);
    return i >= 0 ? episodes.data[i + 1] : undefined;
  }, [ep, episodes.data]);

  const player = useVideoPlayer(null, (p) => {
    p.timeUpdateEventInterval = 0.5;
    p.loop = false;
  });

  const [srcId, setSrcId] = useState<string | null>(null);
  const [status, setStatus] = useState<string>('idle');
  const [error, setError] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);
  const [pos, setPos] = useState(0);
  const [dur, setDur] = useState(0);
  const [barW, setBarW] = useState(1);
  const [controls, setControls] = useState(true);
  const [menu, setMenu] = useState<Menu>(null);
  const [speed, setSpeed] = useState(1);
  const [subId, setSubId] = useState<string | null>(null);
  const [cues, setCues] = useState<Cue[]>([]);
  const [subError, setSubError] = useState(false);

  const posRef = useRef(0);
  const durRef = useRef(0);
  const pendingSeek = useRef(0);
  const firstLoad = useRef(true);
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isSong = title.data?.kind === 'song';

  // ── orientation: landscape on phones while watching
  useEffect(() => {
    if (Platform.OS === 'web') return;
    ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.LANDSCAPE).catch(() => {});
    return () => {
      ScreenOrientation.unlockAsync().catch(() => {});
    };
  }, []);

  // ── choose the default quality once sources arrive
  useEffect(() => {
    if (sources.data && srcId === null) setSrcId(pickDefaultQuality(sources.data, getSettings().dataSaver)?.id ?? null);
  }, [sources.data, srcId]);

  // ── honour "subtitles on by default" (English first, otherwise the first track)
  const [settings] = useSettings();
  const subsAuto = useRef(false);
  useEffect(() => {
    if (subsAuto.current || !settings.subtitlesByDefault || !subs.data?.length) return;
    subsAuto.current = true;
    const pick = subs.data.find((x) => /^en/i.test(x.language)) ?? subs.data[0];
    setSubId(pick.id);
  }, [subs.data, settings.subtitlesByDefault]);

  // ── load (or reload) the selected source; keep the position when switching quality
  const ready = sources.isSuccess && (!uid || progress.isFetched);
  const loadSource = useCallback(() => {
    const src = sources.data?.find((s) => s.id === srcId);
    if (!src) return;
    setError(null);
    let resume = 0;
    if (firstLoad.current) {
      const p = progress.data;
      resume = p && !p.completed && p.position_seconds > 15 ? Math.max(0, p.position_seconds - 3) : 0;
      firstLoad.current = false;
    } else {
      resume = posRef.current;
    }
    pendingSeek.current = resume;
    const source = { uri: src.url, ...(isHls(src.url) ? { contentType: 'hls' as const } : {}) };
    const p: any = player;
    const loading = typeof p.replaceAsync === 'function' ? p.replaceAsync(source) : p.replace(source);
    Promise.resolve(loading)
      .then(() => player.play())
      .catch((e: Error) => setError(e?.message ?? 'Could not load this video'));
  }, [sources.data, srcId, progress.data, player]);

  useEffect(() => {
    if (ready && srcId) loadSource();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, srcId]);

  // ── progress persistence
  const save = useCallback(
    (force?: number) => {
      if (!uid || !id) return;
      const d = durRef.current;
      const p = force ?? posRef.current;
      if (d <= 0 || p < 1) return;
      saveProgress(id, ep ?? null, p, d).catch(() => {});
    },
    [uid, id, ep]
  );
  const saveRef = useRef(save);
  saveRef.current = save;

  const goNext = useCallback(() => {
    if (nextEp) router.replace(`/player/${id}?ep=${nextEp.id}`);
  }, [nextEp, router, id]);
  const goNextRef = useRef(goNext);
  goNextRef.current = goNext;

  // ── player events
  useEffect(() => {
    const subsList = [
      player.addListener('timeUpdate', ({ currentTime }) => {
        posRef.current = currentTime;
        setPos(currentTime);
        if (player.duration > 0 && player.duration !== durRef.current) {
          durRef.current = player.duration;
          setDur(player.duration);
        }
      }),
      player.addListener('playingChange', ({ isPlaying }) => {
        setPlaying(isPlaying);
        if (!isPlaying) saveRef.current();
      }),
      player.addListener('statusChange', ({ status: s, error: err }) => {
        setStatus(s);
        if (s === 'error') setError(err?.message ?? 'This video could not be played.');
        if (s === 'readyToPlay') {
          if (player.duration > 0) {
            durRef.current = player.duration;
            setDur(player.duration);
          }
          if (pendingSeek.current > 0) {
            player.currentTime = pendingSeek.current;
            pendingSeek.current = 0;
          }
        }
      }),
      player.addListener('playToEnd', () => {
        saveRef.current(durRef.current);
        if (getSettings().autoplayNext) goNextRef.current();
      }),
    ];
    return () => subsList.forEach((s) => s.remove());
  }, [player]);

  useEffect(() => {
    const t = setInterval(() => player.playing && saveRef.current(), 15000);
    return () => {
      clearInterval(t);
      saveRef.current();
      ['continue', 'history', 'progress'].forEach((k) => qc.invalidateQueries({ queryKey: [k] }));
    };
  }, [player, qc]);

  // ── subtitles: fetch the chosen .vtt and render cues ourselves (works on every platform)
  useEffect(() => {
    setCues([]);
    setSubError(false);
    const s = subs.data?.find((x) => x.id === subId);
    if (!s) return;
    let alive = true;
    fetch(s.url)
      .then((r) => (r.ok ? r.text() : Promise.reject(new Error(String(r.status)))))
      .then((raw) => alive && setCues(parseVtt(raw)))
      .catch(() => alive && setSubError(true));
    return () => {
      alive = false;
    };
  }, [subId, subs.data]);
  const cue = cues.length ? activeCue(cues, pos) : null;

  // ── controls auto-hide
  const poke = useCallback(() => {
    setControls(true);
    if (hideTimer.current) clearTimeout(hideTimer.current);
    hideTimer.current = setTimeout(() => setControls(false), 3500);
  }, []);
  useEffect(() => {
    if (!playing || menu || error || isSong) {
      if (hideTimer.current) clearTimeout(hideTimer.current);
      setControls(true);
    } else poke();
    return () => {
      if (hideTimer.current) clearTimeout(hideTimer.current);
    };
  }, [playing, menu, error, isSong, poke]);

  const seekTo = (t: number) => {
    const clamped = Math.max(0, Math.min(dur || t, t));
    player.currentTime = clamped;
    posRef.current = clamped;
    setPos(clamped);
    poke();
  };
  const toggle = () => {
    if (playing) player.pause();
    else player.play();
    poke();
  };
  const setRate = (r: number) => {
    player.playbackRate = r;
    setSpeed(r);
    setMenu(null);
  };
  const exit = () => (router.canGoBack() ? router.back() : router.replace('/'));

  const qualityList = [...(sources.data ?? [])].sort((a, b) => qualityRank(b.quality) - qualityRank(a.quality));
  const buffering = !error && (status === 'loading' || (ready && !!srcId && status === 'idle'));
  const heading = currentEp ? `S${currentEp.season_number}:E${currentEp.episode_number}  ${currentEp.name}` : title.data?.title ?? '';

  if (sources.isSuccess && !sources.data.length) {
    return (
      <View style={styles.full}>
        <Ionicons name="alert-circle-outline" size={48} color={colors.muted} />
        <Text style={styles.msgTitle}>No video available yet</Text>
        <Text style={styles.msgBody}>This title hasn't been given a playable source.</Text>
        <Button label="Go back" variant="ghost" onPress={exit} style={{ marginTop: 18 }} />
      </View>
    );
  }
  if (sources.error) {
    return (
      <View style={styles.full}>
        <Text style={styles.msgTitle}>Couldn't load this video</Text>
        <Text style={styles.msgBody}>{(sources.error as Error).message}</Text>
        <Button label="Try again" variant="ghost" onPress={() => sources.refetch()} style={{ marginTop: 18 }} />
      </View>
    );
  }

  return (
    <View style={styles.root}>
      <StatusBar hidden />
      <VideoView player={player} style={StyleSheet.absoluteFill} contentFit="contain" nativeControls={false} fullscreenOptions={{ enable: false }} />

      {isSong && title.data?.poster_url ? (
        <View style={[StyleSheet.absoluteFill, styles.songArt]} pointerEvents="none">
          <Image source={{ uri: title.data.poster_url }} style={styles.songCover} contentFit="cover" />
        </View>
      ) : null}

      {/* tap target: toggles the controls */}
      <Pressable style={StyleSheet.absoluteFill} onPress={() => (controls ? setControls(false) : poke())} accessibilityLabel="Toggle controls" />

      {cue && !isSong ? (
        <View style={[styles.cueWrap, { bottom: controls ? 96 : 36 }]} pointerEvents="none">
          <Text style={styles.cue}>{cue.text}</Text>
        </View>
      ) : null}

      {buffering ? (
        <View style={styles.center} pointerEvents="none">
          <ActivityIndicator size="large" color={colors.accent} />
        </View>
      ) : null}

      {error ? (
        <View style={styles.center}>
          <View style={styles.errorCard}>
            <Ionicons name="warning-outline" size={32} color={colors.danger} />
            <Text style={styles.msgTitle}>Playback problem</Text>
            <Text style={styles.msgBody}>{error}</Text>
            <View style={{ flexDirection: 'row', gap: 10, marginTop: 14 }}>
              <Button label="Retry" onPress={loadSource} />
              {qualityList.length > 1 ? <Button label="Change quality" variant="ghost" onPress={() => setMenu('quality')} /> : null}
            </View>
          </View>
        </View>
      ) : null}

      {controls ? (
        <>
          <View style={styles.top}>
            <Focusable onPress={exit} accessibilityLabel="Back" style={styles.round}>
              <Ionicons name="chevron-back" size={24} color={colors.text} />
            </Focusable>
            <Text style={styles.heading} numberOfLines={1}>{heading}</Text>
            {!isSong && (subs.data?.length ?? 0) > 0 ? (
              <Focusable onPress={() => setMenu('subs')} accessibilityLabel="Subtitles" style={styles.round}>
                <Ionicons name={subId ? 'chatbox-ellipses' : 'chatbox-ellipses-outline'} size={22} color={subId ? colors.accent : colors.text} />
              </Focusable>
            ) : null}
            {qualityList.length > 1 ? (
              <Focusable onPress={() => setMenu('quality')} accessibilityLabel="Quality" style={styles.pill}>
                <Text style={styles.pillText}>{qualityList.find((s) => s.id === srcId)?.quality ?? 'Quality'}</Text>
              </Focusable>
            ) : null}
            <Focusable onPress={() => setMenu('speed')} accessibilityLabel="Playback speed" style={styles.pill}>
              <Text style={styles.pillText}>{speed}x</Text>
            </Focusable>
          </View>

          <View style={styles.mid} pointerEvents="box-none">
            <Focusable onPress={() => seekTo(pos - 10)} accessibilityLabel="Back 10 seconds" style={styles.round}>
              <Ionicons name="play-back" size={24} color={colors.text} />
            </Focusable>
            <Focusable onPress={toggle} accessibilityLabel={playing ? 'Pause' : 'Play'} style={styles.big}>
              <Ionicons name={playing ? 'pause' : 'play'} size={38} color={colors.accentText} />
            </Focusable>
            <Focusable onPress={() => seekTo(pos + 10)} accessibilityLabel="Forward 10 seconds" style={styles.round}>
              <Ionicons name="play-forward" size={24} color={colors.text} />
            </Focusable>
          </View>

          <View style={styles.bottom}>
            <Text style={styles.time}>{fmtTime(pos)}</Text>
            <Pressable
              style={styles.barHit}
              onLayout={(e) => setBarW(Math.max(1, e.nativeEvent.layout.width))}
              onPress={(e) => dur > 0 && seekTo((e.nativeEvent.locationX / barW) * dur)}
              accessibilityRole="adjustable"
              accessibilityLabel="Seek"
            >
              <View style={styles.barTrack}>
                <View style={[styles.barFill, { width: `${dur ? Math.min(100, (pos / dur) * 100) : 0}%` }]} />
              </View>
            </Pressable>
            <Text style={styles.time}>{fmtTime(dur)}</Text>
            {nextEp ? (
              <Focusable onPress={goNext} accessibilityLabel="Next episode" style={styles.pill}>
                <Text style={styles.pillText}>Next</Text>
                <Ionicons name="play-skip-forward" size={16} color={colors.text} />
              </Focusable>
            ) : null}
          </View>
        </>
      ) : null}

      {menu ? (
        <Pressable style={styles.menuBackdrop} onPress={() => setMenu(null)}>
          <View style={styles.menu} onStartShouldSetResponder={() => true}>
            <Text style={styles.menuTitle}>{menu === 'quality' ? 'Quality' : menu === 'subs' ? 'Subtitles' : 'Speed'}</Text>
            <ScrollView>
              {menu === 'quality' &&
                qualityList.map((s) => (
                  <Option key={s.id} label={s.quality} selected={s.id === srcId} onPress={() => { setSrcId(s.id); setMenu(null); }} />
                ))}
              {menu === 'subs' && (
                <>
                  <Option label="Off" selected={!subId} onPress={() => { setSubId(null); setMenu(null); }} />
                  {(subs.data ?? []).map((s) => (
                    <Option key={s.id} label={s.label} selected={s.id === subId} onPress={() => { setSubId(s.id); setMenu(null); }} />
                  ))}
                  {subError ? <Text style={[styles.msgBody, { padding: 12 }]}>That subtitle file couldn't be loaded.</Text> : null}
                </>
              )}
              {menu === 'speed' && SPEEDS.map((r) => <Option key={r} label={`${r}x`} selected={r === speed} onPress={() => setRate(r)} />)}
            </ScrollView>
          </View>
        </Pressable>
      ) : null}
    </View>
  );
}

function Option({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  return (
    <Focusable onPress={onPress} accessibilityLabel={label} style={styles.option}>
      <Text style={[styles.optionText, selected && { color: colors.accent, fontWeight: '700' }]}>{label}</Text>
      {selected ? <Ionicons name="checkmark" size={20} color={colors.accent} /> : null}
    </Focusable>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#000' },
  full: { flex: 1, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center', padding: 32, gap: 8 },
  msgTitle: { color: colors.text, fontFamily: serif, fontSize: 20, textAlign: 'center' },
  msgBody: { color: colors.muted, fontSize: 14, lineHeight: 20, textAlign: 'center', maxWidth: 420 },
  center: { ...StyleSheet.absoluteFillObject, alignItems: 'center', justifyContent: 'center' },
  errorCard: { backgroundColor: colors.scrim, borderRadius: radius.lg, padding: 24, alignItems: 'center', gap: 6, maxWidth: 440 },
  songArt: { alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bg },
  songCover: { width: '55%', aspectRatio: 1, maxWidth: 360, borderRadius: radius.lg },
  top: { position: 'absolute', top: 0, left: 0, right: 0, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 20, paddingTop: 16, paddingBottom: 24, backgroundColor: 'rgba(0,0,0,0.45)' },
  heading: { flex: 1, color: colors.text, fontFamily: serif, fontSize: 18 },
  mid: { ...StyleSheet.absoluteFillObject, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 36 },
  bottom: { position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 20, paddingTop: 24, paddingBottom: 18, backgroundColor: 'rgba(0,0,0,0.45)' },
  round: { width: 46, height: 46, borderRadius: 23, backgroundColor: 'rgba(20,38,42,0.75)', alignItems: 'center', justifyContent: 'center' },
  big: { width: 72, height: 72, borderRadius: 36, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 38, paddingHorizontal: 14, borderRadius: radius.pill, backgroundColor: 'rgba(20,38,42,0.75)' },
  pillText: { color: colors.text, fontSize: 14, fontWeight: '700' },
  time: { color: colors.text, fontSize: 13, fontVariant: ['tabular-nums'], minWidth: 44, textAlign: 'center' },
  barHit: { flex: 1, height: 36, justifyContent: 'center' },
  barTrack: { height: 5, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.28)', overflow: 'hidden' },
  barFill: { height: 5, backgroundColor: colors.accent },
  cueWrap: { position: 'absolute', left: 40, right: 40, alignItems: 'center' },
  cue: { color: '#fff', fontSize: 20, lineHeight: 28, textAlign: 'center', backgroundColor: 'rgba(0,0,0,0.6)', paddingHorizontal: 12, paddingVertical: 4, borderRadius: 6, overflow: 'hidden' },
  menuBackdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.5)', alignItems: 'flex-end' },
  menu: { width: 280, maxWidth: '60%', height: '100%', backgroundColor: colors.surface, paddingTop: 24, paddingHorizontal: 12 },
  menuTitle: { color: colors.text, fontFamily: serif, fontSize: 20, paddingHorizontal: 12, marginBottom: 8 },
  option: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 48, paddingHorizontal: 12, borderRadius: radius.md },
  optionText: { color: colors.text, fontSize: 16 },
});

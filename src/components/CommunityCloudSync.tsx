import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';
import { useApp } from '@/store/AppContext';
import { getCloudUid, newKnown, pullCloud, pushLocalChanges } from '@/lib/communityCloud';
import { isSupabaseConfigured } from '@/lib/supabase';

function computeCommunityFingerprint(
  posts: { id: string; likes?: string[] | number; comments?: unknown[] }[],
  groups: { id: string; members?: number; joined?: boolean; messages?: unknown[] }[],
  following: string[]
): string {
  const p = posts
    .map((x) => `${x.id}:${Array.isArray(x.likes) ? x.likes.length : (x.likes ?? 0)}:${x.comments?.length ?? 0}`)
    .join(',');
  const g = groups.map((x) => `${x.id}:${x.members ?? 0}:${x.joined ? 1 : 0}:${x.messages?.length ?? 0}`).join(',');
  const f = [...following].sort().join(',');
  return `${p}|${g}|${f}`;
}

/** Headless component: keeps community posts, follows, groups and group chat in sync with the cloud without blocking UI. */
export function CommunityCloudSync() {
  const { posts, groups, profile, mergeCloudCommunity } = useApp();
  const known = useRef(newKnown());
  const latest = useRef({ posts, groups, profile });
  const busy = useRef(false);
  const skipNextPushRef = useRef(false);
  const lastFingerprintRef = useRef<string>('');
  latest.current = { posts, groups, profile };

  const runCycle = useRef(async () => {});
  runCycle.current = async () => {
    if (!isSupabaseConfigured || busy.current) return;
    busy.current = true;
    try {
      const uid = await getCloudUid();
      const cur = latest.current;
      if (uid) {
        await pushLocalChanges({ uid, profile: cur.profile, posts: cur.posts, groups: cur.groups, known: known.current });
      }
      const snap = await pullCloud(uid, latest.current.profile, known.current);
      if (snap) {
        const nextFp = computeCommunityFingerprint(snap.posts, snap.groups, snap.following);
        const curFp = computeCommunityFingerprint(
          latest.current.posts,
          latest.current.groups,
          latest.current.profile.following ?? []
        );
        // Only trigger state update + AsyncStorage write if cloud data actually changed!
        if (nextFp !== curFp && nextFp !== lastFingerprintRef.current) {
          lastFingerprintRef.current = nextFp;
          skipNextPushRef.current = true;
          const pendingGroupIds = new Set(
            latest.current.groups.filter((g) => g.joined && !known.current.members.has(g.id)).map((g) => g.id)
          );
          mergeCloudCommunity(snap, { postIds: new Set(), groupIds: pendingGroupIds });
        }
      }
    } catch {
      // offline or not configured: keep working locally
    } finally {
      busy.current = false;
    }
  };

  // Delayed initial sync + calm 60s background poll + on-foreground sync
  useEffect(() => {
    const bootTimer = setTimeout(() => {
      void runCycle.current();
    }, 3500);
    const timer = setInterval(() => {
      if (AppState.currentState === 'active') {
        void runCycle.current();
      }
    }, 60_000);
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') void runCycle.current();
    });
    return () => {
      clearTimeout(bootTimer);
      clearInterval(timer);
      sub.remove();
    };
  }, []);

  // Push after genuine local user edits (never re-trigger right after a cloud merge!)
  useEffect(() => {
    if (skipNextPushRef.current) {
      skipNextPushRef.current = false;
      return;
    }
    const t = setTimeout(() => {
      void runCycle.current();
    }, 2500);
    return () => clearTimeout(t);
  }, [posts, groups, profile.following]);

  return null;
}

import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';
import { useApp } from '@/store/AppContext';
import { getCloudUid, newKnown, pullCloud, pushLocalChanges } from '@/lib/communityCloud';
import { isSupabaseConfigured } from '@/lib/supabase';

/** Headless component: keeps community posts, follows, groups and group chat in sync with the cloud. */
export function CommunityCloudSync() {
  const { posts, groups, profile, mergeCloudCommunity } = useApp();
  const known = useRef(newKnown());
  const latest = useRef({ posts, groups, profile });
  const busy = useRef(false);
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
        const pendingGroupIds = new Set(
          latest.current.groups.filter((g) => g.joined && !known.current.members.has(g.id)).map((g) => g.id)
        );
        mergeCloudCommunity(snap, { postIds: new Set(), groupIds: pendingGroupIds });
      }
    } catch {
      // offline or not configured: keep working locally
    } finally {
      busy.current = false;
    }
  };

  // Periodic + on-foreground sync
  useEffect(() => {
    runCycle.current();
    const timer = setInterval(() => runCycle.current(), 8000);
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') runCycle.current();
    });
    return () => {
      clearInterval(timer);
      sub.remove();
    };
  }, []);

  // Push quickly after local edits
  useEffect(() => {
    const t = setTimeout(() => runCycle.current(), 1200);
    return () => clearTimeout(t);
  }, [posts, groups, profile.following]);

  return null;
}

/**
 * Community cloud sync (Supabase). Mirrors posts, likes, comments, follows, study groups and group chat
 * between the local app state and the shared `cloud_*` tables (see supabase/migrations/20261212_community_cloud.sql).
 *
 * Local ids use the profile id (`user-me`); the cloud uses the Supabase auth uid. We translate at the boundary.
 * Sync only runs when the user is signed in (so writes satisfy RLS); reading public content works for everyone.
 */
import { supabase, isSupabaseConfigured } from '@/lib/supabase';
import type { CommunityComment, CommunityPost, StudyGroup, StudentProfile } from '@/types/models';

export interface CloudKnown {
  posts: Set<string>; // post ids that exist in the cloud
  likes: Set<string>; // post ids I have liked in the cloud
  comments: Set<string>;
  follows: Set<string>;
  groups: Set<string>;
  members: Set<string>; // group ids I am a member of in the cloud
  msgs: Set<string>;
}

export const newKnown = (): CloudKnown => ({
  posts: new Set(),
  likes: new Set(),
  comments: new Set(),
  follows: new Set(),
  groups: new Set(),
  members: new Set(),
  msgs: new Set(),
});

export interface CloudSnapshot {
  posts: CommunityPost[];
  groups: StudyGroup[];
  following: string[];
}

export function relativeTime(iso: string): string {
  const t = new Date(iso).getTime();
  if (!Number.isFinite(t)) return '';
  const s = Math.max(0, Math.floor((Date.now() - t) / 1000));
  if (s < 45) return 'Just now';
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  if (s < 86400 * 7) return `${Math.floor(s / 86400)}d ago`;
  return new Date(t).toLocaleDateString();
}

export async function getCloudUid(): Promise<string | null> {
  if (!isSupabaseConfigured || !supabase) return null;
  try {
    const { data } = await supabase.auth.getSession();
    return data.session?.user?.id ?? null;
  } catch {
    return null;
  }
}

const mine = (id: string, me: string, uid: string) => (id === me ? uid : id);
const fromCloudId = (id: string, me: string, uid: string | null) => (uid && id === uid ? me : id);

export interface PushInput {
  uid: string;
  profile: StudentProfile;
  posts: CommunityPost[];
  groups: StudyGroup[];
  known: CloudKnown;
}

/** Push local changes (new posts/comments/likes/follows/groups/members/messages) to the cloud. */
export async function pushLocalChanges({ uid, profile, posts, groups, known }: PushInput): Promise<void> {
  if (!supabase) return;
  const me = profile.id;

  // Posts authored by me
  const newPosts = posts.filter((p) => p.authorId === me && !known.posts.has(p.id) && !p.id.startsWith('seed-'));
  if (newPosts.length) {
    const rows = newPosts.map((p) => ({
      id: p.id,
      author_id: uid,
      author_name: p.authorName,
      author_username: p.authorUsername,
      author_avatar: p.authorAvatar,
      author_bg: p.authorBg,
      subject_tag: p.subjectTag ?? null,
      content: p.content,
      image_uri: p.imageUri && /^https?:|^data:/.test(p.imageUri) ? p.imageUri : null,
      group_id: p.groupId ?? null,
    }));
    const { error } = await supabase.from('cloud_posts').upsert(rows, { onConflict: 'id' });
    if (!error) newPosts.forEach((p) => known.posts.add(p.id));
  }

  // Deleted posts (mine, known in cloud, gone locally)
  const localIds = new Set(posts.map((p) => p.id));
  const gone = [...known.posts].filter((id) => !localIds.has(id));
  for (const id of gone) {
    const { error } = await supabase.from('cloud_posts').delete().eq('id', id).eq('author_id', uid);
    if (!error) known.posts.delete(id);
  }

  // Likes + comments only for posts that exist in the cloud
  for (const p of posts) {
    if (!known.posts.has(p.id)) continue;
    const liked = p.likes.includes(me);
    const had = known.likes.has(p.id);
    if (liked && !had) {
      const { error } = await supabase.from('cloud_post_likes').upsert({ post_id: p.id, user_id: uid });
      if (!error) known.likes.add(p.id);
    } else if (!liked && had) {
      const { error } = await supabase.from('cloud_post_likes').delete().eq('post_id', p.id).eq('user_id', uid);
      if (!error) known.likes.delete(p.id);
    }
    for (const c of p.comments) {
      if (c.authorId !== me || known.comments.has(c.id)) continue;
      const { error } = await supabase.from('cloud_post_comments').upsert({
        id: c.id,
        post_id: p.id,
        author_id: uid,
        author_name: c.authorName,
        author_username: c.authorUsername,
        author_avatar: c.authorAvatar,
        content: c.content,
      });
      if (!error) known.comments.add(c.id);
    }
  }

  // Follows
  const following = new Set(profile.following);
  for (const f of following) {
    if (known.follows.has(f)) continue;
    const { error } = await supabase.from('cloud_follows').upsert({ follower_id: uid, followee_id: f });
    if (!error) known.follows.add(f);
  }
  for (const f of [...known.follows]) {
    if (following.has(f)) continue;
    const { error } = await supabase.from('cloud_follows').delete().eq('follower_id', uid).eq('followee_id', f);
    if (!error) known.follows.delete(f);
  }

  // Groups I created (local `grp-` ids that the cloud doesn't know yet)
  for (const g of groups) {
    if (!g.joined) continue;
    if (g.id.startsWith('grp-') && !known.groups.has(g.id)) {
      const { error } = await supabase.from('cloud_groups').upsert({
        id: g.id,
        owner_id: uid,
        name: g.name,
        subject: g.subject,
        description: g.description,
        is_private: g.isPrivate,
        invite_code: g.inviteCode ?? null,
        meta: {
          aiEnabled: g.aiEnabled ?? false,
          aiTeacherIds: g.aiTeacherIds ?? [],
          billingMode: g.billingMode ?? 'personal',
          dailyQuizPrompt: g.dailyQuizPrompt ?? '',
        },
      });
      if (!error) known.groups.add(g.id);
    }
    if (known.groups.has(g.id) && !known.members.has(g.id)) {
      const { error } = await supabase.from('cloud_group_members').upsert({ group_id: g.id, user_id: uid });
      if (!error) known.members.add(g.id);
    }
    if (!known.groups.has(g.id)) continue;
    for (const m of g.messages) {
      if (m.senderId !== me || known.msgs.has(m.id)) continue;
      const { error } = await supabase.from('cloud_group_messages').upsert({
        id: m.id,
        group_id: g.id,
        sender_id: uid,
        sender_name: m.senderName,
        sender_avatar: m.senderAvatar,
        body: m.text,
        created_at: m.ts ? new Date(m.ts).toISOString() : undefined,
      });
      if (!error) known.msgs.add(m.id);
    }
  }
  // Left groups
  for (const g of groups) {
    if (!g.joined && known.members.has(g.id)) {
      const { error } = await supabase.from('cloud_group_members').delete().eq('group_id', g.id).eq('user_id', uid);
      if (!error) known.members.delete(g.id);
    }
  }
}

/** Pull the shared world: public posts, likes, comments, my follows, public groups + my groups + chat. */
export async function pullCloud(
  uid: string | null,
  profile: StudentProfile,
  known: CloudKnown
): Promise<CloudSnapshot | null> {
  if (!supabase) return null;
  const me = profile.id;
  try {
    const { data: postRows, error: pErr } = await supabase
      .from('cloud_posts')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(120);
    if (pErr) return null;
    const ids = (postRows ?? []).map((r: any) => r.id);
    const [likesRes, commentsRes] = ids.length
      ? await Promise.all([
          supabase.from('cloud_post_likes').select('post_id,user_id').in('post_id', ids),
          supabase.from('cloud_post_comments').select('*').in('post_id', ids).order('created_at', { ascending: true }),
        ])
      : [{ data: [] as any[] }, { data: [] as any[] }];

    const likesBy: Record<string, string[]> = {};
    for (const l of (likesRes.data ?? []) as any[]) {
      (likesBy[l.post_id] ||= []).push(fromCloudId(l.user_id, me, uid));
      if (uid && l.user_id === uid) known.likes.add(l.post_id);
    }
    const commentsBy: Record<string, CommunityComment[]> = {};
    for (const c of (commentsRes.data ?? []) as any[]) {
      known.comments.add(c.id);
      (commentsBy[c.post_id] ||= []).push({
        id: c.id,
        authorId: fromCloudId(c.author_id, me, uid),
        authorName: c.author_name,
        authorUsername: c.author_username,
        authorAvatar: c.author_avatar,
        content: c.content,
        createdAt: relativeTime(c.created_at),
      });
    }
    const posts: CommunityPost[] = (postRows ?? []).map((r: any) => {
      known.posts.add(r.id);
      return {
        id: r.id,
        authorId: fromCloudId(r.author_id, me, uid),
        authorName: r.author_name,
        authorUsername: r.author_username,
        authorAvatar: r.author_avatar,
        authorBg: r.author_bg,
        subjectTag: r.subject_tag ?? undefined,
        content: r.content,
        imageUri: r.image_uri ?? undefined,
        likes: likesBy[r.id] ?? [],
        bookmarks: [],
        comments: commentsBy[r.id] ?? [],
        groupId: r.group_id ?? undefined,
        createdAt: relativeTime(r.created_at),
      } as CommunityPost;
    });

    let following: string[] = [];
    let myGroupIds: string[] = [];
    if (uid) {
      const [f, m] = await Promise.all([
        supabase.from('cloud_follows').select('followee_id').eq('follower_id', uid),
        supabase.from('cloud_group_members').select('group_id').eq('user_id', uid),
      ]);
      following = ((f.data ?? []) as any[]).map((r) => r.followee_id);
      following.forEach((x) => known.follows.add(x));
      myGroupIds = ((m.data ?? []) as any[]).map((r) => r.group_id);
      myGroupIds.forEach((x) => known.members.add(x));
    }

    const { data: pubGroups } = await supabase.from('cloud_groups').select('*').eq('is_private', false).limit(100);
    let mineGroups: any[] = [];
    if (myGroupIds.length) {
      const { data } = await supabase.from('cloud_groups').select('*').in('id', myGroupIds);
      mineGroups = (data ?? []) as any[];
    }
    const byId = new Map<string, any>();
    [...((pubGroups ?? []) as any[]), ...mineGroups].forEach((g) => byId.set(g.id, g));
    const gids = [...byId.keys()];
    gids.forEach((id) => known.groups.add(id));

    const counts: Record<string, number> = {};
    const msgsBy: Record<string, StudyGroup['messages']> = {};
    if (gids.length) {
      const { data: mem } = await supabase.from('cloud_group_members').select('group_id').in('group_id', gids);
      ((mem ?? []) as any[]).forEach((r) => (counts[r.group_id] = (counts[r.group_id] ?? 0) + 1));
      if (myGroupIds.length) {
        const { data: msgs } = await supabase
          .from('cloud_group_messages')
          .select('*')
          .in('group_id', myGroupIds)
          .order('created_at', { ascending: true })
          .limit(600);
        for (const m of (msgs ?? []) as any[]) {
          known.msgs.add(m.id);
          (msgsBy[m.group_id] ||= []).push({
            id: m.id,
            senderId: fromCloudId(m.sender_id, me, uid),
            senderName: m.sender_name,
            senderAvatar: m.sender_avatar,
            text: m.body,
            createdAt: relativeTime(m.created_at),
            ts: new Date(m.created_at).getTime(),
          });
        }
      }
    }

    const groups: StudyGroup[] = gids.map((id) => {
      const g = byId.get(id);
      const meta = g.meta ?? {};
      return {
        id,
        name: g.name,
        subject: g.subject,
        description: g.description,
        isPrivate: g.is_private,
        inviteCode: g.owner_id === uid ? g.invite_code ?? undefined : undefined,
        aiEnabled: meta.aiEnabled,
        aiTeacherIds: meta.aiTeacherIds,
        billingMode: meta.billingMode,
        dailyQuizPrompt: meta.dailyQuizPrompt,
        memberCount: Math.max(1, counts[id] ?? 1),
        joined: myGroupIds.includes(id),
        messages: msgsBy[id] ?? [],
      } as StudyGroup;
    });

    return { posts, groups, following };
  } catch {
    return null;
  }
}

/** Join a private group with its invite code. Returns the group id on success. */
export async function joinGroupByInviteCode(code: string): Promise<{ ok: boolean; groupId?: string; error?: string }> {
  const uid = await getCloudUid();
  if (!supabase || !uid) return { ok: false, error: 'Sign in to join a group.' };
  const { data, error } = await supabase
    .from('cloud_groups')
    .select('id')
    .eq('invite_code', code.trim().toUpperCase())
    .maybeSingle();
  if (error || !data) return { ok: false, error: 'No group found for that code.' };
  const { error: e2 } = await supabase.from('cloud_group_members').upsert({ group_id: data.id, user_id: uid });
  if (e2) return { ok: false, error: e2.message };
  return { ok: true, groupId: data.id };
}

export { mine as _mineId };

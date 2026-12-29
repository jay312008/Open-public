import AsyncStorage from '@react-native-async-storage/async-storage';

export const COMMUNITY_IMAGE_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days

const AFFINITY_STORAGE_KEY = 'learnymol_feed_affinity_v1';

export interface UserFeedAffinity {
  likedSubjects: Record<string, number>;
  likedAuthors: Record<string, number>;
}

export interface RankablePost {
  id: string;
  authorName: string;
  subjectTag?: string;
  subject?: string;
  content?: string;
  likes: number | string[];
  comments?: unknown[];
  commentsCount?: number;
  createdAt?: string | number;
  imageUri?: string;
  imageExpiresAt?: number;
}

export function isCommunityImageExpired(expiresAt?: number): boolean {
  if (!expiresAt) return false;
  return Date.now() > expiresAt;
}

export async function loadUserFeedAffinity(): Promise<UserFeedAffinity> {
  try {
    const raw = await AsyncStorage.getItem(AFFINITY_STORAGE_KEY);
    if (!raw) return { likedSubjects: {}, likedAuthors: {} };
    return JSON.parse(raw) as UserFeedAffinity;
  } catch {
    return { likedSubjects: {}, likedAuthors: {} };
  }
}

export async function recordPostInteraction(subject: string, authorName: string, weight = 1): Promise<UserFeedAffinity> {
  const current = await loadUserFeedAffinity();
  const subKey = (subject || 'general').trim().toLowerCase();
  const authKey = (authorName || 'student').trim().toLowerCase();
  const updated: UserFeedAffinity = {
    likedSubjects: {
      ...current.likedSubjects,
      [subKey]: Math.min(20, (current.likedSubjects[subKey] || 0) + weight),
    },
    likedAuthors: {
      ...current.likedAuthors,
      [authKey]: Math.min(20, (current.likedAuthors[authKey] || 0) + weight),
    },
  };
  await AsyncStorage.setItem(AFFINITY_STORAGE_KEY, JSON.stringify(updated)).catch(() => {});
  return updated;
}

/**
 * Educational Social Feed Ranking Algorithm:
 * Tailors the Community feed per student based on:
 * 1. Enrolled subjects match (+35)
 * 2. Education level match (+20)
 * 3. Learned user affinity from likes/interactions (up to +40)
 * 4. Quality engagement (likes & comments)
 * 5. Freshness + light user-seeded discovery diversity so every student gets a personalized feed.
 */
export function rankCommunityPosts<T extends RankablePost>(
  posts: T[],
  params: {
    userId: string;
    enrolledSubjects: string[];
    educationLevel?: string;
    affinity: UserFeedAffinity;
  }
): T[] {
  const enrolledSet = new Set(params.enrolledSubjects.map((s) => s.trim().toLowerCase()));
  const lvl = (params.educationLevel || '').toLowerCase();

  // Stable per-user hash seed so different students get personalized discovery order
  let userSeed = 0;
  for (let i = 0; i < params.userId.length; i += 1) {
    userSeed = (userSeed * 31 + params.userId.charCodeAt(i)) % 997;
  }

  const scored = posts.map((post, idx) => {
    const sub = (post.subjectTag || post.subject || 'general').trim().toLowerCase();
    const auth = (post.authorName || '').trim().toLowerCase();
    const text = (post.content || '').toLowerCase();

    let score = 0;
    // 1. Enrolled subject relevance
    if (enrolledSet.has(sub)) score += 35;
    // 2. Education level relevance
    if (lvl && (text.includes(lvl) || sub.includes(lvl))) score += 20;
    // 3. Learned affinity from likes & interactions
    score += Math.min(30, (params.affinity.likedSubjects[sub] || 0) * 6);
    score += Math.min(15, (params.affinity.likedAuthors[auth] || 0) * 4);
    // 4. Engagement quality
    const likeCount = Array.isArray(post.likes) ? post.likes.length : Math.max(0, post.likes);
    const commentCount = Array.isArray(post.comments) ? post.comments.length : Math.max(0, post.commentsCount || 0);
    const engagement = Math.log1p(likeCount + commentCount * 2);
    score += engagement * 8;
    // 5. Recency & personalized discovery diversity (0..12 pts)
    const diversity = ((userSeed + idx * 17) % 13);
    score += diversity;

    return { post, score };
  });

  return scored.sort((a, b) => b.score - a.score).map((item) => item.post);
}

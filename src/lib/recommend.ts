export interface RecommendationItem {
  id: string;
  url: string;
  title: string;
  date: string;
  summary: string;
  category: string;
  borough: string;
  neighborhood: string;
  tags: string[];
  price?: string;
  verdict?: string;
  coverSrc?: string;
  coverAlt?: string;
  draft: boolean;
}

export interface ScoredRecommendation {
  item: RecommendationItem;
  score: number;
  matchScore: number;
  reasons: string[];
}

export const CATEGORY_LABELS: Record<string, string> = {
  food: 'Food',
  coffee: 'Coffee',
  shop: 'Shop',
  bakery: 'Bakery',
  other: 'Other',
};

export function getCategoryLabel(category: string): string {
  return CATEGORY_LABELS[category] ?? category;
}

/**
 * Score candidate posts relative to the current post.
 * Weights:
 * - matching neighborhood: +5
 * - matching borough: +3
 * - matching category: +3
 * - shared tags: +2 each
 * - mild recency boost: up to +1.5 decayed over 365 days
 */
export function scoreRecommendations(
  current: Pick<
    RecommendationItem,
    'id' | 'neighborhood' | 'borough' | 'category' | 'tags'
  >,
  candidates: RecommendationItem[],
  nowMs = Date.now(),
): ScoredRecommendation[] {
  const currentNeighborhood = current.neighborhood.trim().toLowerCase();
  const currentTags = new Set(current.tags.map((t) => t.trim().toLowerCase()));

  const scored: ScoredRecommendation[] = [];

  for (const candidate of candidates) {
    if (candidate.id === current.id || candidate.draft) {
      continue;
    }

    let matchScore = 0;
    const reasons: string[] = [];

    if (candidate.neighborhood.trim().toLowerCase() === currentNeighborhood) {
      matchScore += 5;
      reasons.push(candidate.neighborhood);
    }

    if (candidate.borough === current.borough) {
      matchScore += 3;
      if (reasons.length === 0) {
        reasons.push(candidate.borough);
      }
    }

    if (candidate.category === current.category) {
      matchScore += 3;
      reasons.push(getCategoryLabel(candidate.category));
    }

    let sharedTags = 0;
    for (const tag of candidate.tags) {
      if (currentTags.has(tag.trim().toLowerCase())) {
        sharedTags += 1;
      }
    }
    if (sharedTags > 0) {
      matchScore += sharedTags * 2;
      reasons.push(`${sharedTags} shared ${sharedTags === 1 ? 'tag' : 'tags'}`);
    }

    const publishedMs = new Date(candidate.date).getTime();
    const ageDays = Number.isFinite(publishedMs)
      ? Math.max(0, (nowMs - publishedMs) / (1000 * 60 * 60 * 24))
      : 365;
    const recencyBoost = Math.max(0, 1.5 * (1 - Math.min(ageDays, 365) / 365));

    scored.push({
      item: candidate,
      score: Number((matchScore + recencyBoost).toFixed(3)),
      matchScore,
      reasons,
    });
  }

  return scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return new Date(b.item.date).getTime() - new Date(a.item.date).getTime();
  });
}

/**
 * Pick 3-5 recommended posts, falling back to recent posts when fewer than 3
 * candidates share attributes with the current post.
 */
export function selectRecommendations(
  scored: ScoredRecommendation[],
  count = 4,
  offset = 0,
): ScoredRecommendation[] {
  if (scored.length === 0) return [];
  const targetCount = Math.min(Math.max(3, count), 5, scored.length);

  const matched = scored.filter((entry) => entry.matchScore > 0);
  const recentFallback = [...scored]
    .filter((entry) => entry.matchScore === 0)
    .sort(
      (a, b) =>
        new Date(b.item.date).getTime() - new Date(a.item.date).getTime(),
    );

  // Ordered pool: strong/nearby matches first, then recent fallback posts
  const orderedPool =
    matched.length >= 3 ? matched : [...matched, ...recentFallback];

  if (orderedPool.length <= targetCount) {
    return orderedPool;
  }

  const normalizedOffset =
    ((offset % orderedPool.length) + orderedPool.length) % orderedPool.length;
  const result: ScoredRecommendation[] = [];
  for (let i = 0; i < targetCount; i += 1) {
    result.push(orderedPool[(normalizedOffset + i) % orderedPool.length]);
  }
  return result;
}

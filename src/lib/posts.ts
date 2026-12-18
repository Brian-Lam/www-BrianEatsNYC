import { getCollection, type CollectionEntry } from 'astro:content';
import { getImage } from 'astro:assets';
import { BOROUGH_VALUES, CATEGORY_VALUES } from '../content.config';
import type { RecommendationItem } from './recommend';

export type PostEntry = CollectionEntry<'posts'>;

export const BOROUGHS = BOROUGH_VALUES;
export const CATEGORIES = CATEGORY_VALUES;

export const SITE_TITLE = 'Brian Eats NYC';
export const SITE_DOMAIN = 'BrianEatsNYC.com';
export const SITE_TAGLINE = 'Food and small local spots across NYC';
export const SITE_URL = 'https://brianeatsnyc.com';

export function sortPostsByDate(posts: PostEntry[]): PostEntry[] {
  return [...posts].sort(
    (a, b) => b.data.date.getTime() - a.data.date.getTime(),
  );
}

/**
 * Posts visible on the site:
 * - In `npm run dev` (DEV): includes `draft: true` posts for local previewing.
 * - In `npm run build` (PROD): strictly excludes all `draft: true` posts.
 */
export async function getVisiblePosts(): Promise<PostEntry[]> {
  const posts = await getCollection('posts', ({ data }) =>
    import.meta.env.DEV ? true : !data.draft,
  );
  return sortPostsByDate(posts);
}

/**
 * Strictly published posts only (`draft !== true`), regardless of dev/prod mode.
 * Used for RSS, recommendations index, and production-only feeds.
 */
export async function getPublishedPosts(): Promise<PostEntry[]> {
  const posts = await getCollection('posts', ({ data }) => !data.draft);
  return sortPostsByDate(posts);
}

export function getPostUrl(id: string): string {
  return `/posts/${id}/`;
}

export function formatPostDate(date: Date): string {
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(date);
}

export function formatIsoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export async function toRecommendationItems(
  posts: PostEntry[],
): Promise<RecommendationItem[]> {
  return Promise.all(
    posts.map(async (post) => {
      const thumb = await getImage({
        src: post.data.coverImage,
        width: 240,
        height: 180,
        format: 'webp',
      });

      return {
        id: post.id,
        url: getPostUrl(post.id),
        title: post.data.title,
        date: post.data.date.toISOString(),
        summary: post.data.summary,
        category: post.data.category,
        borough: post.data.borough,
        neighborhood: post.data.neighborhood,
        tags: post.data.tags,
        price: post.data.price,
        verdict: post.data.verdict,
        coverSrc: thumb.src,
        coverAlt: post.data.coverAlt ?? post.data.title,
        draft: post.data.draft,
      };
    }),
  );
}

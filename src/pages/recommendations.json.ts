import type { APIRoute } from 'astro';
import { getPublishedPosts, toRecommendationItems } from '../lib/posts';

export const GET: APIRoute = async () => {
  const publishedPosts = await getPublishedPosts();
  const items = await toRecommendationItems(publishedPosts);

  return new Response(JSON.stringify(items, null, 2), {
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
    },
  });
};

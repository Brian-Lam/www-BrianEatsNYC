import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

export const BOROUGH_VALUES = [
  'Queens',
  'Brooklyn',
  'Manhattan',
  'Bronx',
  'Staten Island',
] as const;

export const CATEGORY_VALUES = [
  'food',
  'coffee',
  'shop',
  'bakery',
  'other',
] as const;

export const PRICE_VALUES = ['$', '$$', '$$$'] as const;

const emptyToUndefined = (val: unknown) =>
  val === '' || val === null ? undefined : val;

const optionalString = () => z.preprocess(emptyToUndefined, z.string().optional());

const posts = defineCollection({
  loader: glob({ pattern: '**/*.{md,mdx}', base: './src/content/posts' }),
  schema: ({ image }) =>
    z.object({
      title: z.string().min(1),
      date: z.coerce.date(),
      summary: z.string().min(1),
      coverImage: image(),
      coverAlt: optionalString(),
      category: z.enum(CATEGORY_VALUES),
      borough: z.enum(BOROUGH_VALUES),
      neighborhood: z.string().min(1),
      tags: z.preprocess(
        (val) => (val == null ? [] : val),
        z.array(z.string()).default([]),
      ),
      address: optionalString(),
      mapsUrl: z.preprocess(emptyToUndefined, z.url().optional()),
      price: z.preprocess(emptyToUndefined, z.enum(PRICE_VALUES).optional()),
      whatToTry: optionalString(),
      verdict: optionalString(),
      draft: z.boolean().default(false),
      gallery: z.preprocess(
        (val) => (Array.isArray(val) && val.length === 0 ? undefined : val),
        z
          .array(
            z.object({
              src: image(),
              alt: z.string().min(1),
              caption: optionalString(),
            }),
          )
          .optional(),
      ),
    }),
});

export const collections = { posts };

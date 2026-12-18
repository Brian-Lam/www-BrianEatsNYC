# BrianEatsNYC.com

**Food and small local spots across NYC** — a fast, warm, editorial static blog built with [Astro](https://astro.build), TypeScript, and Tailwind CSS, deployed to GitHub Pages via GitHub Actions.

## Prerequisites

- **Node.js 20+** (tested with Node 24 LTS) and `npm`

> **Windows PowerShell note:** If PowerShell blocks `npm` due to execution policy (`npm.ps1 cannot be loaded`), either run `npm.cmd <command>` or enable local scripts once with `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`.

## Local development

Install dependencies and start the local dev server:

```bash
npm install
npm run dev
```

Visit `http://localhost:4321` to browse the site.

## Writing posts in the browser with Pages CMS

This repo includes a [`.pages.yml`](.pages.yml) configuration for [Pages CMS](https://pagescms.org), giving you a visual web editor for creating posts, editing frontmatter, and uploading photos directly to GitHub:

1. Push this repository to GitHub.
2. Go to [app.pagescms.org](https://app.pagescms.org) and sign in with your GitHub account.
3. Select the `www-BrianEatsNYC` repository (branch `main`).
4. Click **NYC Spots** to create or edit posts, toggle **Draft**, and upload photos straight into `src/assets/posts/`.
5. Saving in Pages CMS commits directly to `main`, which automatically triggers GitHub Actions to optimize your photos and deploy the updated site.

## Creating and previewing drafts locally

Scaffold a new Markdown post and matching asset folder with:

```bash
npm run new-post -- "Your Spot Name"
```

Pass `--mdx` if you want an `.mdx` post so you can embed Astro components like `<PhotoGrid />` directly inside the article body:

```bash
npm run new-post -- "Your Spot Name" --mdx
```

This creates:
- `src/content/posts/<slug>.md` (or `.mdx`) with `draft: true` and today's date
- `src/assets/posts/<slug>/cover.png` (a starter placeholder image so `npm run dev` renders immediately)

### Draft behavior

- **During `npm run dev`:** `draft: true` posts appear on the homepage, archive, and their own `/posts/<slug>/` page with a visible **DRAFT** badge so you can preview layout and photos locally.
- **During `npm run build`:** All `draft: true` posts are strictly excluded from generated HTML pages, `/sitemap-index.xml`, and `/recommendations.json`.
- When you are ready to publish, change `draft: false` in the post's frontmatter.

## Adding optimized photos

Store all images for a post in its dedicated folder under `src/assets/posts/<slug>/`.

### How Astro optimizes photos (no extra command needed)

You do **not** need to run a separate resize or compression script before committing photos—drop full-resolution `.jpg`, `.png`, or `.webp` files directly into `src/assets/posts/<slug>/`.

Whenever `npm run build` runs (locally or automatically in GitHub Actions on `git push`), Astro's built-in `astro:assets` image pipeline (using Sharp) automatically:

- **Validates paths at build time** so broken image references fail fast instead of shipping broken images.
- **Generates responsive sizes** (`srcset`) tailored to each layout (cards, hero covers, `PhotoGrid` galleries, `1200x630` social share previews, and `240x180` thumbnails for `/recommendations.json`).
- **Converts and compresses** images to modern `.webp` assets with content-hashed filenames in `dist/_astro/` for long-term browser caching, while leaving your original files in `src/assets/posts/` untouched.
- **Applies a subtle "Brian Eats NYC" watermark** at the bottom-right corner of full-size photos (configured in [`src/services/watermark-service.ts`](src/services/watermark-service.ts) and [`astro.config.mjs`](astro.config.mjs); skipped on small sidebar thumbnails).

> **Important:** Keep post photos inside `src/assets/posts/` rather than `public/`. Files in `public/` are copied verbatim without resizing, watermarking, or `.webp` conversion.

## Drafting posts with Gemini

See [`GEMINI_POST_INSTRUCTIONS.md`](GEMINI_POST_INSTRUCTIONS.md) for a copy-pasteable prompt you can give to Gemini along with your rough notes and photo filenames to generate the CLI command, filepaths, and complete `.md` post in your voice.

1. **Cover photo:** Replace `src/assets/posts/<slug>/cover.png` (or update `coverImage` in frontmatter to point to `../../assets/posts/<slug>/your-photo.jpg`).
2. **Photo grid via frontmatter (Markdown or MDX):** Add a `gallery` array to your post frontmatter:

   ```yaml
   gallery:
     - src: "../../assets/posts/my-spot/detail-1.jpg"
       alt: "Counter seating by the window"
       caption: "Morning light at the espresso bar."
     - src: "../../assets/posts/my-spot/detail-2.jpg"
       alt: "Fresh pastries on a wooden board"
   ```

3. **Photo grid inline (MDX posts):** Import and use `<PhotoGrid />`:

   ```mdx
   import PhotoGrid from '../../components/PhotoGrid.astro';
   import detailOne from '../../assets/posts/my-spot/detail-1.jpg';
   import detailTwo from '../../assets/posts/my-spot/detail-2.jpg';

   <PhotoGrid
     photos={[
       { src: detailOne, alt: 'First photo', caption: 'Optional caption' },
       { src: detailTwo, alt: 'Second photo' },
     ]}
   />
   ```

## Frontmatter schema

Posts live in `src/content/posts/` and are validated at build time in `src/content.config.ts`:

| Field | Required | Notes |
| --- | --- | --- |
| `title` | Yes | Post headline |
| `date` | Yes | `YYYY-MM-DD` |
| `summary` | Yes | One-sentence summary for cards and meta tags |
| `coverImage` | Yes | Relative path to image in `src/assets/posts/<slug>/` |
| `coverAlt` | No | Accessible alt text (defaults to `title`) |
| `category` | Yes | `food`, `coffee`, `shop`, `bakery`, or `other` |
| `borough` | Yes | `Queens`, `Brooklyn`, `Manhattan`, `Bronx`, or `Staten Island` |
| `neighborhood` | Yes | e.g., `Jackson Heights`, `Carroll Gardens` |
| `tags` | No | Array of strings (defaults to `[]`) |
| `address` | No | Street address |
| `mapsUrl` | No | Full Google Maps URL |
| `price` | No | `$`, `$$`, or `$$$` |
| `whatToTry` | No | Standout dishes or items shown in the top info box |
| `verdict` | No | Short one-line takeaway (also used as fallback in the info box) |
| `draft` | No | Boolean (defaults to `false`) |
| `gallery` | No | Array of `{ src, alt, caption? }` photos |

## Production build & publishing via GitHub Pages

Test the production build locally before pushing:

```bash
npm run build
npm run preview
```

Publishing happens automatically via [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml) whenever you push to `main`:

```bash
git add .
git commit -m "Publish new NYC spot"
git push origin main
```

In your GitHub repository settings (**Settings → Pages**), set **Source** to **GitHub Actions**. Custom domain routing is configured via [`public/CNAME`](public/CNAME) (`brianeatsnyc.com`) and `site: 'https://brianeatsnyc.com'` in [`astro.config.mjs`](astro.config.mjs).

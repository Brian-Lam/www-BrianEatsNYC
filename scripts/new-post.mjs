#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const args = process.argv.slice(2);
const useMdx = args.includes('--mdx');
const titleParts = args.filter((arg) => arg !== '--mdx');
const rawTitle = titleParts.join(' ').trim();

if (!rawTitle) {
  console.error('Usage: npm run new-post -- "Post Title" [--mdx]');
  process.exit(1);
}

const slug = rawTitle
  .toLowerCase()
  .normalize('NFKD')
  .replace(/[\u0300-\u036f]/g, '')
  .replace(/[^a-z0-9]+/g, '-')
  .replace(/^-+|-+$/g, '');

if (!slug) {
  console.error('Could not derive a valid slug from title:', rawTitle);
  process.exit(1);
}

const rootDir = process.cwd();
const ext = useMdx ? 'mdx' : 'md';
const postPath = path.join(rootDir, 'src', 'content', 'posts', `${slug}.${ext}`);
const assetsDir = path.join(rootDir, 'src', 'assets', 'posts', slug);
const placeholderCoverPath = path.join(assetsDir, 'cover.png');

if (fs.existsSync(postPath)) {
  console.error(`Post already exists: ${path.relative(rootDir, postPath)}`);
  process.exit(1);
}

fs.mkdirSync(path.dirname(postPath), { recursive: true });
fs.mkdirSync(assetsDir, { recursive: true });

/**
 * Generate a lightweight valid RGBA PNG placeholder (1200x750) in warm editorial tones
 * so `npm run dev` validates `coverImage` immediately before real photos are added.
 */
function createEditorialPlaceholderPng(width = 1200, height = 750) {
  const crcTable = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let c = n;
    for (let k = 0; k < 8; k += 1) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    crcTable[n] = c >>> 0;
  }

  function crc32(buf) {
    let c = 0xffffffff;
    for (let i = 0; i < buf.length; i += 1) {
      c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
    }
    return (c ^ 0xffffffff) >>> 0;
  }

  function makeChunk(type, data) {
    const typeBuf = Buffer.from(type, 'ascii');
    const lenBuf = Buffer.alloc(4);
    lenBuf.writeUInt32BE(data.length, 0);
    const crcBuf = Buffer.alloc(4);
    crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
    return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
  }

  const rowSize = 1 + width * 4;
  const raw = Buffer.alloc(rowSize * height);

  for (let y = 0; y < height; y += 1) {
    const rowStart = y * rowSize;
    raw[rowStart] = 0; // filter type None
    const isBand = y >= Math.floor(height * 0.42) && y <= Math.floor(height * 0.58);
    for (let x = 0; x < width; x += 1) {
      const px = rowStart + 1 + x * 4;
      const border = x < 24 || x >= width - 24 || y < 24 || y >= height - 24;
      if (border) {
        // Warm paper border (#FAF8F5)
        raw[px] = 250;
        raw[px + 1] = 248;
        raw[px + 2] = 245;
        raw[px + 3] = 255;
      } else if (isBand && x >= 120 && x <= width - 120) {
        // Terracotta accent stripe (#B84A2D)
        raw[px] = 184;
        raw[px + 1] = 74;
        raw[px + 2] = 45;
        raw[px + 3] = 255;
      } else {
        // Warm sand background (#ECE5D8)
        raw[px] = 236;
        raw[px + 1] = 229;
        raw[px + 2] = 216;
        raw[px + 3] = 255;
      }
    }
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // color type RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const compressed = zlib.deflateSync(raw);
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

  return Buffer.concat([
    signature,
    makeChunk('IHDR', ihdr),
    makeChunk('IDAT', compressed),
    makeChunk('IEND', Buffer.alloc(0)),
  ]);
}

if (!fs.existsSync(placeholderCoverPath)) {
  fs.writeFileSync(placeholderCoverPath, createEditorialPlaceholderPng());
}

const now = new Date();
const yyyy = now.getFullYear();
const mm = String(now.getMonth() + 1).padStart(2, '0');
const dd = String(now.getDate()).padStart(2, '0');
const today = `${yyyy}-${mm}-${dd}`;
const escapedTitle = rawTitle.replace(/"/g, '\\"');

const mdxImport = useMdx
  ? `\nimport PhotoGrid from '../../components/PhotoGrid.astro';\n`
  : '';

const galleryHint = useMdx
  ? `\n{/* Drop extra photos in src/assets/posts/${slug}/ and render them with <PhotoGrid /> */}\n`
  : `\n<!-- Drop extra photos in src/assets/posts/${slug}/ and add them to gallery: in frontmatter or inline Markdown -->\n`;

const frontmatter = `---
title: "${escapedTitle}"
date: ${today}
summary: "Short one-sentence description of the spot and why it is worth a detour."
coverImage: "../../assets/posts/${slug}/cover.png"
coverAlt: "${escapedTitle}"
category: "food"
borough: "Manhattan"
neighborhood: "Lower East Side"
tags:
  - neighborhood
  - local
address: ""
mapsUrl: "https://maps.google.com/?q=${encodeURIComponent(rawTitle + ' New York NY')}"
price: "$$"
whatToTry: "One or two standout dishes or items to order."
verdict: "Short one-liner takeaway goes here."
draft: true
---
${mdxImport}${galleryHint}
Write your notes here: what you ordered, how the room or counter felt, and what you would get next time.
`;

fs.writeFileSync(postPath, frontmatter, 'utf8');

console.log('Created draft post and image folder:');
console.log(`  Post:   ${path.relative(rootDir, postPath)}`);
console.log(`  Assets: ${path.relative(rootDir, assetsDir)}${path.sep}`);
console.log('');
console.log('Next steps:');
console.log(`  1. Replace ${path.relative(rootDir, placeholderCoverPath)} with your photo (or update coverImage).`);
console.log('  2. Run `npm run dev` to preview this draft locally.');
console.log('  3. Set `draft: false` when ready to publish.');

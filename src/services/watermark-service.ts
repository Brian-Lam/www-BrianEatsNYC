import type { LocalImageService } from 'astro';
import sharpService, { resolveSharpEncoderOptions } from 'astro/assets/services/sharp';

const WATERMARK_TEXT = 'Brian Eats NYC';
const MIN_WATERMARK_WIDTH = 320;
const MIN_WATERMARK_HEIGHT = 200;

let sharpLoader: Promise<typeof import('sharp')> | undefined;

async function getSharp() {
  if (!sharpLoader) {
    sharpLoader = import('sharp');
  }
  const mod = await sharpLoader;
  const sharp = mod.default;
  sharp.cache(false);
  return sharp;
}

function buildWatermarkSvg(imageWidth: number): Buffer {
  const fontSize = Math.min(34, Math.max(13, Math.round(imageWidth * 0.025)));
  const padX = Math.max(12, Math.round(fontSize * 0.85));
  const padY = Math.max(10, Math.round(fontSize * 0.7));
  const svgWidth = Math.round(fontSize * 8.6) + padX * 2;
  const svgHeight = Math.round(fontSize * 1.4) + padY * 2;

  const textX = svgWidth - padX;
  const textY = svgHeight - padY;

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${svgWidth}" height="${svgHeight}" viewBox="0 0 ${svgWidth} ${svgHeight}">
  <defs>
    <filter id="wm-shadow" x="-20%" y="-20%" width="140%" height="140%">
      <feDropShadow dx="0" dy="1" stdDeviation="1.6" flood-color="#000000" flood-opacity="0.65" />
    </filter>
  </defs>
  <text
    x="${textX}"
    y="${textY}"
    text-anchor="end"
    font-family="Inter, -apple-system, BlinkMacSystemFont, Segoe UI, sans-serif"
    font-size="${fontSize}"
    font-weight="600"
    letter-spacing="0.4"
    fill="#FAF8F5"
    fill-opacity="0.86"
    filter="url(#wm-shadow)"
  >${WATERMARK_TEXT}</text>
</svg>`;

  return Buffer.from(svg);
}

const watermarkService: LocalImageService = {
  validateOptions: sharpService.validateOptions,
  getURL: sharpService.getURL,
  parseURL: sharpService.parseURL,
  getHTMLAttributes: sharpService.getHTMLAttributes,
  getSrcSet: sharpService.getSrcSet,
  getRemoteSize: sharpService.getRemoteSize,
  propertiesToHash: [
    'src',
    'width',
    'height',
    'format',
    'quality',
    'fit',
    'position',
    'background',
  ],

  async transform(inputBuffer, transformOptions, config, logger) {
    const { data, format } = await sharpService.transform(
      inputBuffer,
      transformOptions,
      config,
      logger,
    );

    if (format === 'svg') {
      return { data, format };
    }

    const sharp = await getSharp();
    const metadata = await sharp(data).metadata();
    const width = metadata.width ?? 0;
    const height = metadata.height ?? 0;

    if (width < MIN_WATERMARK_WIDTH || height < MIN_WATERMARK_HEIGHT) {
      return { data, format };
    }

    const watermarkSvg = buildWatermarkSvg(width);
    const pipeline = sharp(data).composite([
      {
        input: watermarkSvg,
        gravity: 'southeast',
      },
    ]);

    const encoderOptions = resolveSharpEncoderOptions(
      {
        format,
        quality: transformOptions.quality,
      },
      format,
      config.service.config,
    );

    if (format === 'webp') {
      pipeline.webp(encoderOptions);
    } else if (format === 'png') {
      pipeline.png(encoderOptions);
    } else if (format === 'avif') {
      pipeline.avif(encoderOptions);
    } else if (format === 'jpeg' || format === 'jpg') {
      pipeline.jpeg(encoderOptions);
    } else {
      pipeline.toFormat(format as keyof import('sharp').FormatEnum, encoderOptions);
    }

    const output = await pipeline.toBuffer();
    const needsCopy =
      'buffer' in output && output.buffer instanceof SharedArrayBuffer;

    return {
      data: needsCopy ? new Uint8Array(output) : output,
      format,
    };
  },
};

export default watermarkService;

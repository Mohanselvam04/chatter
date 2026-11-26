import sharp from 'sharp';
import zlib from 'zlib';

/**
 * Compress an image buffer before uploading to Cloudflare R2
 * Uses sharp to optimize dimensions, convert to webp/compressed jpeg, strip EXIF
 */
export async function compressImage(buffer, mimeType) {
  try {
    const isPng = mimeType.includes('png');
    const isWebp = mimeType.includes('webp');

    let pipeline = sharp(buffer).rotate(); // auto-rotate based on EXIF

    const metadata = await pipeline.metadata();
    // Downscale if unreasonably large (e.g. > 2560px)
    if ((metadata.width && metadata.width > 2560) || (metadata.height && metadata.height > 2560)) {
      pipeline = pipeline.resize({
        width: 2560,
        height: 2560,
        fit: 'inside',
        withoutEnlargement: true
      });
    }

    if (isWebp || isPng) {
      const compressed = await pipeline
        .webp({ quality: 80, effort: 4 })
        .toBuffer();
      return {
        buffer: compressed,
        contentType: 'image/webp',
        compressed: true,
        originalSize: buffer.length,
        compressedSize: compressed.length
      };
    } else {
      const compressed = await pipeline
        .jpeg({ quality: 82, mozjpeg: true })
        .toBuffer();
      return {
        buffer: compressed,
        contentType: 'image/jpeg',
        compressed: true,
        originalSize: buffer.length,
        compressedSize: compressed.length
      };
    }
  } catch (err) {
    console.warn('[Compression Service] Image compression skipped, using original:', err.message);
    return {
      buffer,
      contentType: mimeType,
      compressed: false,
      originalSize: buffer.length,
      compressedSize: buffer.length
    };
  }
}

/**
 * Compress JSON data or text logs using Gzip before storing in Cloudflare R2
 */
export function compressJsonData(dataObject) {
  try {
    const jsonStr = typeof dataObject === 'string' ? dataObject : JSON.stringify(dataObject);
    const compressed = zlib.gzipSync(Buffer.from(jsonStr));
    return {
      buffer: compressed,
      contentEncoding: 'gzip',
      contentType: 'application/json'
    };
  } catch (err) {
    const jsonStr = typeof dataObject === 'string' ? dataObject : JSON.stringify(dataObject);
    return {
      buffer: Buffer.from(jsonStr),
      contentEncoding: 'identity',
      contentType: 'application/json'
    };
  }
}

/**
 * Decompress Gzip data retrieved from Cloudflare R2
 */
export function decompressJsonData(buffer) {
  try {
    const decompressed = zlib.gunzipSync(buffer);
    return JSON.parse(decompressed.toString('utf-8'));
  } catch (_e) {
    // If not gzipped, parse directly
    return JSON.parse(buffer.toString('utf-8'));
  }
}

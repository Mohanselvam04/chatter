import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
  HeadBucketCommand
} from '@aws-sdk/client-s3';
import dotenv from 'dotenv';
import { compressImage, compressJsonData, decompressJsonData } from './compressionService.js';

dotenv.config();

let s3Client = null;

// User specified Cloudflare R2 bucket and folder prefix
const BUCKET_NAME = process.env.CLOUDFLARE_R2_BUCKET_NAME || 'student-lib';
const FOLDER_PREFIX = process.env.CLOUDFLARE_R2_FOLDER || 'chatter';

export function getCloudflareS3Client() {
  if (!s3Client) {
    const endpoint = process.env.CLOUDFLARE_R2_ENDPOINT;
    const accessKeyId = process.env.CLOUDFLARE_R2_ACCESS_KEY_ID;
    const secretAccessKey = process.env.CLOUDFLARE_R2_SECRET_ACCESS_KEY;

    if (endpoint && accessKeyId && secretAccessKey) {
      s3Client = new S3Client({
        region: 'auto',
        endpoint,
        credentials: {
          accessKeyId,
          secretAccessKey
        },
        forcePathStyle: true
      });
    }
  }
  return s3Client;
}

export function isCloudflareConfigured() {
  return Boolean(
    process.env.CLOUDFLARE_R2_ENDPOINT &&
    process.env.CLOUDFLARE_R2_ACCESS_KEY_ID &&
    process.env.CLOUDFLARE_R2_SECRET_ACCESS_KEY
  );
}

function resolveKey(subPath) {
  const cleanSub = subPath.startsWith('/') ? subPath.slice(1) : subPath;
  return `${FOLDER_PREFIX}/${cleanSub}`;
}

// 1. Upload & Compress Media (Photos, Videos, Files)
export async function uploadMediaToCloudflare(fileBuffer, rawFilename, mimeType) {
  const client = getCloudflareS3Client();
  if (!client) return null;

  try {
    let finalBuffer = fileBuffer;
    let finalContentType = mimeType;
    let compressedInfo = null;

    // Compress photos if image
    if (mimeType.startsWith('image/')) {
      const result = await compressImage(fileBuffer, mimeType);
      finalBuffer = result.buffer;
      finalContentType = result.contentType;
      compressedInfo = {
        originalSize: result.originalSize,
        compressedSize: result.compressedSize,
        savingsPercent: Math.round(((result.originalSize - result.compressedSize) / result.originalSize) * 100)
      };
      console.log(`[Cloudflare R2] Compressed photo: ${compressedInfo.originalSize}B -> ${compressedInfo.compressedSize}B (${compressedInfo.savingsPercent}% savings)`);
    }

    const key = resolveKey(`media/${Date.now()}_${rawFilename.replace(/\s+/g, '_')}`);

    await client.send(
      new PutObjectCommand({
        Bucket: BUCKET_NAME,
        Key: key,
        Body: finalBuffer,
        ContentType: finalContentType
      })
    );

    const publicUrl = `/api/cloudflare/media/${encodeURIComponent(key)}`;

    return {
      success: true,
      key,
      url: publicUrl,
      bucket: BUCKET_NAME,
      folder: FOLDER_PREFIX,
      size: finalBuffer.length,
      compressedInfo,
      storage: `Cloudflare R2 (${BUCKET_NAME}/${FOLDER_PREFIX})`
    };
  } catch (err) {
    console.error(`[Cloudflare R2] Upload error for ${rawFilename}:`, err.message);
    return null;
  }
}

// 2. Fetch Media Stream from Cloudflare
export async function getMediaFromCloudflare(key, range) {
  const client = getCloudflareS3Client();
  if (!client) return null;

  try {
    // If key does not start with chatter/, prepend it
    const fullKey = key.startsWith(`${FOLDER_PREFIX}/`) ? key : resolveKey(key);
    const params = {
      Bucket: BUCKET_NAME,
      Key: fullKey
    };
    if (range) {
      params.Range = range;
    }
    const res = await client.send(new GetObjectCommand(params));
    return res;
  } catch (err) {
    // Try raw key as fallback
    try {
      const fallbackParams = { Bucket: BUCKET_NAME, Key: key };
      if (range) fallbackParams.Range = range;
      return await client.send(new GetObjectCommand(fallbackParams));
    } catch (_fallbackErr) {
      return null;
    }
  }
}

// 3. Compress & Sync Chat Data to Cloudflare R2
export async function saveChatToCloudflare(chatId, messages) {
  const client = getCloudflareS3Client();
  if (!client) return false;

  try {
    const key = resolveKey(`chats/${chatId}/messages.json`);
    const payload = {
      chatId,
      syncedAt: new Date().toISOString(),
      bucket: BUCKET_NAME,
      folder: FOLDER_PREFIX,
      count: messages.length,
      messages
    };

    // Compress JSON snapshot with Gzip
    const { buffer, contentEncoding, contentType } = compressJsonData(payload);

    await client.send(
      new PutObjectCommand({
        Bucket: BUCKET_NAME,
        Key: key,
        Body: buffer,
        ContentType: contentType,
        ContentEncoding: contentEncoding
      })
    );

    console.log(`[Cloudflare R2] Synced & compressed ${messages.length} messages to ${BUCKET_NAME}/${key}`);
    return true;
  } catch (err) {
    console.warn(`[Cloudflare R2] Save chat data warning: ${err.message}`);
    return false;
  }
}

// 4. Fetch Chat Data from Cloudflare R2
export async function fetchChatFromCloudflare(chatId) {
  const client = getCloudflareS3Client();
  if (!client) return null;

  try {
    const key = resolveKey(`chats/${chatId}/messages.json`);
    const res = await client.send(
      new GetObjectCommand({
        Bucket: BUCKET_NAME,
        Key: key
      })
    );
    const byteArray = await res.Body.transformToByteArray();
    return decompressJsonData(Buffer.from(byteArray));
  } catch (err) {
    return null;
  }
}

// 5. Store Password Reset Record in Cloudflare R2
export async function savePasswordResetToCloudflare(username, resetRecord) {
  const client = getCloudflareS3Client();
  if (!client) return false;

  try {
    const key = resolveKey(`auth/resets/${username.toLowerCase()}.json`);
    await client.send(
      new PutObjectCommand({
        Bucket: BUCKET_NAME,
        Key: key,
        Body: Buffer.from(JSON.stringify(resetRecord, null, 2)),
        ContentType: 'application/json'
      })
    );
    return true;
  } catch (err) {
    console.warn(`[Cloudflare R2] Save reset record warning: ${err.message}`);
    return false;
  }
}

// 6. Get Password Reset Record from Cloudflare R2
export async function getPasswordResetFromCloudflare(username) {
  const client = getCloudflareS3Client();
  if (!client) return null;

  try {
    const key = resolveKey(`auth/resets/${username.toLowerCase()}.json`);
    const res = await client.send(
      new GetObjectCommand({
        Bucket: BUCKET_NAME,
        Key: key
      })
    );
    const bodyString = await res.Body.transformToString();
    return JSON.parse(bodyString);
  } catch (err) {
    return null;
  }
}

// 7. Delete Password Reset Record from Cloudflare R2
export async function deletePasswordResetFromCloudflare(username) {
  const client = getCloudflareS3Client();
  if (!client) return false;

  try {
    const key = resolveKey(`auth/resets/${username.toLowerCase()}.json`);
    await client.send(
      new DeleteObjectCommand({
        Bucket: BUCKET_NAME,
        Key: key
      })
    );
    return true;
  } catch (err) {
    return false;
  }
}

// 7b. Store Registration Verification OTP in Cloudflare R2
export async function saveRegistrationOtpToCloudflare(email, record) {
  const client = getCloudflareS3Client();
  if (!client) return false;

  try {
    const safeEmail = email.toLowerCase().replace(/[^a-z0-9_.-]/g, '_');
    const key = resolveKey(`auth/verifications/${safeEmail}.json`);
    await client.send(
      new PutObjectCommand({
        Bucket: BUCKET_NAME,
        Key: key,
        Body: Buffer.from(JSON.stringify(record, null, 2)),
        ContentType: 'application/json'
      })
    );
    return true;
  } catch (err) {
    console.warn(`[Cloudflare R2] Save registration OTP warning: ${err.message}`);
    return false;
  }
}

export async function getRegistrationOtpFromCloudflare(email) {
  const client = getCloudflareS3Client();
  if (!client) return null;

  try {
    const safeEmail = email.toLowerCase().replace(/[^a-z0-9_.-]/g, '_');
    const key = resolveKey(`auth/verifications/${safeEmail}.json`);
    const res = await client.send(
      new GetObjectCommand({
        Bucket: BUCKET_NAME,
        Key: key
      })
    );
    const bodyString = await res.Body.transformToString();
    return JSON.parse(bodyString);
  } catch (err) {
    return null;
  }
}

export async function deleteRegistrationOtpFromCloudflare(email) {
  const client = getCloudflareS3Client();
  if (!client) return false;

  try {
    const safeEmail = email.toLowerCase().replace(/[^a-z0-9_.-]/g, '_');
    const key = resolveKey(`auth/verifications/${safeEmail}.json`);
    await client.send(
      new DeleteObjectCommand({
        Bucket: BUCKET_NAME,
        Key: key
      })
    );
    return true;
  } catch (err) {
    return false;
  }
}

// 8. Health and Status
export async function checkCloudflareStatus() {
  if (!isCloudflareConfigured()) {
    return {
      connected: false,
      configured: false,
      message: 'Cloudflare credentials not configured in .env'
    };
  }

  const client = getCloudflareS3Client();
  try {
    await client.send(new HeadBucketCommand({ Bucket: BUCKET_NAME }));
    return {
      connected: true,
      configured: true,
      bucket: BUCKET_NAME,
      folder: FOLDER_PREFIX,
      endpoint: process.env.CLOUDFLARE_R2_ENDPOINT,
      compression: 'Active (Sharp WebP/JPEG + Gzip JSON)',
      features: ['Photo & Video Compression', 'Chat Archiving', 'Cloudflare-Backed Password Recovery']
    };
  } catch (err) {
    return {
      connected: false,
      configured: true,
      error: err.message
    };
  }
}

// 9. Direct 1-to-1 Messages Sync (Student_Libary compatibility: messages/{conversationId}.json)
export async function saveDirectMessageToCloudflare(conversationId, message) {
  const client = getCloudflareS3Client();
  if (!client) return false;
  try {
    const key = `messages/${conversationId}.json`;
    let allMessages = [];
    try {
      const res = await client.send(new GetObjectCommand({ Bucket: BUCKET_NAME, Key: key }));
      const str = await res.Body.transformToString();
      allMessages = JSON.parse(str);
    } catch (_e) {
      allMessages = [];
    }

    allMessages.push(message);
    if (allMessages.length > 50) {
      allMessages = allMessages.slice(-50);
    }

    await client.send(
      new PutObjectCommand({
        Bucket: BUCKET_NAME,
        Key: key,
        Body: Buffer.from(JSON.stringify(allMessages, null, 2)),
        ContentType: 'application/json'
      })
    );
    return true;
  } catch (err) {
    console.warn(`[Cloudflare R2] Direct message sync warning:`, err.message);
    return false;
  }
}

export async function getDirectMessagesFromCloudflare(conversationId) {
  const client = getCloudflareS3Client();
  if (!client) return null;
  try {
    const key = `messages/${conversationId}.json`;
    const res = await client.send(new GetObjectCommand({ Bucket: BUCKET_NAME, Key: key }));
    const str = await res.Body.transformToString();
    return JSON.parse(str);
  } catch (_e) {
    return null;
  }
}

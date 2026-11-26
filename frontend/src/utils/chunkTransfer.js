export const CHUNK_SIZE = 16 * 1024 * 1024; // 16 MB

export async function computeSHA256Preview(file) {
  const slice = file.slice(0, Math.min(file.size, 1024 * 1024));
  const buffer = await slice.arrayBuffer();
  const hashBuffer = await crypto.subtle.digest('SHA-256', buffer);
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

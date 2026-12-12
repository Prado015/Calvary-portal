// Shrinks a chosen picture in the browser before upload: large photos become 1920px-wide WebP files that load fast.
export const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
export const MAX_PICK_BYTES = 12 * 1024 * 1024; // what a person may pick; it is compressed before it is sent

export async function optimizeImage(file: File, maxWidth: number, maxHeight: number, quality = 0.85): Promise<Blob> {
  if (!ALLOWED_IMAGE_TYPES.includes(file.type)) throw new Error('Please choose a JPG, PNG or WebP image.');
  if (file.size > MAX_PICK_BYTES) throw new Error('That image is larger than 12 MB. Please choose a smaller one.');
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => { const i = new Image(); i.onload = () => resolve(i); i.onerror = () => reject(new Error('That file could not be read as an image.')); i.src = url; });
    const scale = Math.min(1, maxWidth / img.naturalWidth, maxHeight / img.naturalHeight);
    const w = Math.max(1, Math.round(img.naturalWidth * scale)), h = Math.max(1, Math.round(img.naturalHeight * scale));
    const canvas = document.createElement('canvas'); canvas.width = w; canvas.height = h;
    canvas.getContext('2d')!.drawImage(img, 0, 0, w, h);
    const blob: Blob | null = await new Promise((r) => canvas.toBlob(r, 'image/webp', quality));
    // Keep the original if re-encoding failed or somehow made it bigger.
    if (blob && blob.type === 'image/webp' && (blob.size < file.size || scale < 1)) return blob;
    return file;
  } finally { URL.revokeObjectURL(url); }
}

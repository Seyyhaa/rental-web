"use client";

// Media accepts at most 16 megapixels and 5 MB (2 MB for logos), and nginx rejects
// larger bodies before the app can answer. Shrink large photos in the browser first.
const MAX_EDGE = 3000;
const ACCEPTED = ["image/jpeg", "image/png", "image/webp"];

export class UploadError extends Error {}

function encode(canvas: HTMLCanvasElement, type: string, quality?: number) {
  return new Promise<Blob | null>(resolve => canvas.toBlob(resolve, type, quality));
}

export async function prepareImage(file: File, maxBytes = 5 * 1024 * 1024): Promise<Blob> {
  if (!ACCEPTED.includes(file.type)) throw new UploadError("Choose a JPEG, PNG or WebP image.");
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    if (file.size <= maxBytes) return file;
    throw new UploadError("This image could not be read. Choose a smaller JPEG, PNG or WebP image.");
  }
  try {
    const edge = Math.max(bitmap.width, bitmap.height);
    if (file.size <= maxBytes && edge <= MAX_EDGE) return file;
    const transparent = file.type !== "image/jpeg";
    for (const limit of [MAX_EDGE, 2000, 1400]) {
      const scale = Math.min(1, limit / edge);
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(bitmap.width * scale);
      canvas.height = Math.round(bitmap.height * scale);
      canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      let blob = transparent ? await encode(canvas, "image/webp", 0.85) : null;
      if (!blob || blob.type !== "image/webp") blob = await encode(canvas, "image/jpeg", 0.85);
      if (blob && blob.size <= maxBytes) return blob;
    }
  } finally {
    bitmap.close();
  }
  throw new UploadError(`Image is too large. Choose one under ${Math.round(maxBytes / 1024 / 1024)} MB.`);
}

export async function uploadInit(file: File, maxBytes?: number): Promise<RequestInit> {
  const body = await prepareImage(file, maxBytes);
  return { method: "POST", body, headers: { "Content-Type": body.type || file.type } };
}

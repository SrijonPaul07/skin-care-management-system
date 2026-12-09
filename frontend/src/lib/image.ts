// Shrink a photo in the browser before upload, so it fits the 400 KB limit
// of the progress_photos table and uploads quickly on a phone connection.

export const MAX_PHOTO_BYTES = 400_000;

function canvasToBlob(canvas: HTMLCanvasElement, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
}

/** Returns a JPEG of at most 1280px on the long side and under MAX_PHOTO_BYTES. */
export async function preparePhoto(file: File): Promise<Blob> {
  if (!file.type.startsWith("image/")) throw new Error("Choose an image file (JPEG, PNG or WebP).");
  const bitmap = await createImageBitmap(file).catch(() => {
    throw new Error("This image could not be read. Try a JPEG or PNG.");
  });

  let maxSide = 1280;
  for (let attempt = 0; attempt < 6; attempt += 1) {
    const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    for (const quality of [0.85, 0.7, 0.55]) {
      const blob = await canvasToBlob(canvas, quality);
      if (blob && blob.size <= MAX_PHOTO_BYTES) return blob;
    }
    maxSide = Math.round(maxSide * 0.75);
  }
  throw new Error("This photo is too large even after shrinking it. Try another one.");
}

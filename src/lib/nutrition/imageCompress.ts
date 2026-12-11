export interface CompressedImageResult {
  dataUrl: string;
  base64: string;
  mimeType: "image/jpeg";
  width: number;
  height: number;
}

const SUPPORTED_INPUT_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/heic",
  "image/heif",
]);

export async function compressFoodPhoto(
  file: File,
  maxDimension = 1024,
  quality = 0.78
): Promise<CompressedImageResult> {
  if (file.type && !SUPPORTED_INPUT_TYPES.has(file.type.toLowerCase())) {
    throw new Error("Please select a JPEG, PNG, or WebP image.");
  }
  if (file.size > 15 * 1024 * 1024) {
    throw new Error("Image file is too large (max 15 MB before compression).");
  }

  const bitmapUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Could not read this image file."));
      el.src = bitmapUrl;
    });

    const scale = Math.min(1, maxDimension / Math.max(img.width, img.height));
    const width = Math.max(1, Math.round(img.width * scale));
    const height = Math.max(1, Math.round(img.height * scale));

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("Image compression is unavailable in this browser.");
    }
    ctx.drawImage(img, 0, 0, width, height);

    const dataUrl = canvas.toDataURL("image/jpeg", quality);
    const base64 = dataUrl.replace(/^data:image\/jpeg;base64,/, "");
    return {
      dataUrl,
      base64,
      mimeType: "image/jpeg",
      width,
      height,
    };
  } finally {
    URL.revokeObjectURL(bitmapUrl);
  }
}

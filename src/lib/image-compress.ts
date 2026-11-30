"use client";

const DIRECT_SUPPORTED_MIMES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
]);

export async function compressImageForUpload(
  file: File,
  maxDimension = 1800,
  quality = 0.86
): Promise<File> {
  if (!file.type.startsWith("image/") && !/\.(png|jpe?g|webp|gif|bmp|avif|jfif)$/i.test(file.name)) {
    return file;
  }

  const needsFormatConversion = !DIRECT_SUPPORTED_MIMES.has(
    file.type.toLowerCase()
  );

  return new Promise((resolve) => {
    const img = new Image();
    const objectUrl = URL.createObjectURL(file);

    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      let { width, height } = img;
      if (
        !needsFormatConversion &&
        width <= maxDimension &&
        height <= maxDimension &&
        file.size <= 900_000
      ) {
        resolve(file);
        return;
      }

      const ratio = Math.min(maxDimension / width, maxDimension / height, 1);
      width = Math.max(1, Math.round(width * ratio));
      height = Math.max(1, Math.round(height * ratio));

      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        resolve(file);
        return;
      }
      ctx.drawImage(img, 0, 0, width, height);

      const keepAlpha =
        file.type === "image/png" ||
        file.type === "image/webp" ||
        file.type === "image/svg+xml" ||
        file.type === "image/gif";
      const targetMime = keepAlpha ? "image/png" : "image/jpeg";

      canvas.toBlob(
        (blob) => {
          if (!blob) {
            resolve(file);
            return;
          }
          if (!needsFormatConversion && blob.size >= file.size && file.size <= 2_500_000) {
            resolve(file);
            return;
          }
          const ext = targetMime === "image/png" ? "png" : "jpg";
          const baseName = file.name.replace(/\.[^.]+$/, "") || "imagem";
          resolve(new File([blob], `${baseName}.${ext}`, { type: targetMime }));
        },
        targetMime,
        quality
      );
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(file);
    };

    img.src = objectUrl;
  });
}

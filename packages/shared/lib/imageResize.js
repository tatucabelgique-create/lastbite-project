// Repris tel quel de relief-project/src/lib/imageResize.js — mêmes
// constantes, même raisonnement (photos de commerçants à 5-6 Mo pièce
// depuis un téléphone, redimensionnées/compressées avant l'upload).
const MAX_DIMENSION = 1600;
const JPEG_QUALITY = 0.82;

export async function resizeImageFile(file, { maxDimension = MAX_DIMENSION, quality = JPEG_QUALITY, keepTransparency = false } = {}) {
  if (!file.type.startsWith("image/")) return file;

  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxDimension / Math.max(bitmap.width, bitmap.height));
  const width = Math.round(bitmap.width * scale);
  const height = Math.round(bitmap.height * scale);

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();

  // Les logos ont souvent un fond transparent (PNG) — les convertir en JPEG
  // écraserait cette transparence en un fond opaque. Les bannières n'ont pas
  // de transparence à préserver : JPEG compresse bien mieux dans ce cas.
  const outputType = keepTransparency ? "image/png" : "image/jpeg";
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, outputType, keepTransparency ? undefined : quality));
  if (!blob) return file; // conversion échouée : on garde l'original plutôt que de bloquer l'upload

  const ext = keepTransparency ? ".png" : ".jpg";
  const newName = file.name.replace(/\.[^.]+$/, "") + ext;
  return new File([blob], newName, { type: outputType });
}

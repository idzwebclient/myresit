/*! © Trulab Production. Developed by Trulab Studio Division. */
export const PHOTO_EDGE = 1280;

const toBlob = (canvas: HTMLCanvasElement, type: string, quality?: number) =>
  new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality));

export async function encode(canvas: HTMLCanvasElement, logo = false): Promise<Blob> {
  const webp = await toBlob(canvas, "image/webp", 0.72);
  if (webp?.type === "image/webp") return webp;
  const fallback = await toBlob(canvas, logo ? "image/png" : "image/jpeg", 0.75);
  if (!fallback) throw new Error("Gagal proses gambar");
  return fallback;
}

export function draw(source: CanvasImageSource, sx: number, sy: number, sw: number, sh: number, edge: number) {
  const scale = Math.min(1, edge / Math.max(sw, sh));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(sw * scale);
  canvas.height = Math.round(sh * scale);
  canvas.getContext("2d")!.drawImage(source, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);
  return canvas;
}

export async function shrink(file: Blob, logo = false): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const canvas = draw(bitmap, 0, 0, bitmap.width, bitmap.height, logo ? 512 : PHOTO_EDGE);
  bitmap.close();
  const small = await encode(canvas, logo);
  return small.size < file.size ? small : file;
}

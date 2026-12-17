/*! © Trulab Production. Developed by Trulab Studio Division. */
const QUALITY = 0.82;

export async function shrink(file: Blob, logo = false): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, (logo ? 600 : 1600) / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("Gagal proses gambar"))), logo ? "image/png" : "image/jpeg", QUALITY),
  );
}

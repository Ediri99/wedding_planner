import "server-only";
import sharp from "sharp";

/**
 * Upload checks (spec section 21): size, declared type and the file's own
 * magic bytes must agree. Photos are then re-encoded, which drops EXIF, GPS
 * location, camera details and any other embedded metadata (the image is
 * rotated upright first, so dropping the orientation tag does not turn it on
 * its side). Files are stored in private buckets and served only through
 * short-lived signed URLs; product photos are the one public exception.
 */
export const MAX_UPLOAD_BYTES = 4 * 1024 * 1024;

/** Refuse images larger than this before decoding (decompression bombs). */
const MAX_PIXELS = 40_000_000;

type ImageMime = "image/jpeg" | "image/png" | "image/webp";
type UploadMime = ImageMime | "application/pdf";

const signatures: { mime: UploadMime; ext: string; test: (b: Uint8Array) => boolean }[] = [
  { mime: "image/jpeg", ext: "jpg", test: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  {
    mime: "image/png",
    ext: "png",
    test: (b) => [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a].every((v, i) => b[i] === v),
  },
  {
    mime: "image/webp",
    ext: "webp",
    test: (b) => String.fromCharCode(...b.slice(0, 4)) === "RIFF" && String.fromCharCode(...b.slice(8, 12)) === "WEBP",
  },
  { mime: "application/pdf", ext: "pdf", test: (b) => String.fromCharCode(...b.slice(0, 5)) === "%PDF-" },
];

export type CheckedUpload = { ok: true; bytes: Uint8Array; mime: UploadMime; ext: string; width?: number; height?: number };

/**
 * Re-encodes a photo in its own format with no metadata. Throws if the file
 * is not a decodable image, which also catches files that only pretend to be
 * one.
 */
export async function stripImageMetadata(
  bytes: Uint8Array,
  mime: ImageMime,
  opts: { maxSide?: number; toWebp?: boolean } = {},
): Promise<{ bytes: Uint8Array; mime: ImageMime; ext: string; width: number; height: number }> {
  let img = sharp(bytes, { limitInputPixels: MAX_PIXELS, failOn: "error" }).rotate();
  if (opts.maxSide) img = img.resize({ width: opts.maxSide, height: opts.maxSide, fit: "inside", withoutEnlargement: true });
  // sharp writes no EXIF, XMP, IPTC or ICC data unless asked to (keepMetadata / withMetadata).
  const target: ImageMime = opts.toWebp ? "image/webp" : mime;
  if (target === "image/jpeg") img = img.jpeg({ quality: 90, mozjpeg: true });
  else if (target === "image/png") img = img.png({ compressionLevel: 9 });
  else img = img.webp({ quality: 88 });
  const { data, info } = await img.toBuffer({ resolveWithObject: true });
  const ext = target === "image/jpeg" ? "jpg" : target === "image/png" ? "png" : "webp";
  return { bytes: new Uint8Array(data), mime: target, ext, width: info.width, height: info.height };
}

export async function checkUpload(
  value: FormDataEntryValue | null,
  opts: { imagesOnly?: boolean; maxSide?: number; toWebp?: boolean } = {},
): Promise<CheckedUpload | { ok: false; error: string }> {
  if (!(value instanceof File) || value.size === 0) return { ok: false, error: "Choose a file to upload" };
  if (value.size > MAX_UPLOAD_BYTES) return { ok: false, error: "That file is over 4 MB. Please upload a smaller one." };
  const bytes = new Uint8Array(await value.arrayBuffer());
  const match = signatures.find((s) => s.test(bytes));
  if (!match || (opts.imagesOnly && match.mime === "application/pdf")) {
    return { ok: false, error: opts.imagesOnly ? "Upload a JPG, PNG or WebP image" : "Upload a JPG, PNG, WebP or PDF file" };
  }
  if (value.type && value.type !== match.mime) {
    return { ok: false, error: "The file type does not match its contents" };
  }
  if (match.mime === "application/pdf") return { ok: true, bytes, mime: match.mime, ext: match.ext };
  try {
    const clean = await stripImageMetadata(bytes, match.mime, opts);
    if (clean.bytes.byteLength > MAX_UPLOAD_BYTES) {
      return { ok: false, error: "That image is too large once processed. Please upload a smaller one." };
    }
    return { ok: true, ...clean };
  } catch {
    return { ok: false, error: "We could not read that image. Please upload a different file." };
  }
}

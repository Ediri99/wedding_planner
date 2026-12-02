import "server-only";

/**
 * Upload checks (spec section 21): size, declared type and the file's own
 * magic bytes must agree. Files are stored in private buckets and only ever
 * served through short-lived signed URLs.
 * TODO (admin stage): strip EXIF from photos before storing.
 */
export const MAX_UPLOAD_BYTES = 4 * 1024 * 1024;

const signatures: { mime: string; ext: string; test: (b: Uint8Array) => boolean }[] = [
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

export async function checkUpload(
  value: FormDataEntryValue | null,
): Promise<{ ok: true; bytes: Uint8Array; mime: string; ext: string } | { ok: false; error: string }> {
  if (!(value instanceof File) || value.size === 0) return { ok: false, error: "Choose a file to upload" };
  if (value.size > MAX_UPLOAD_BYTES) return { ok: false, error: "That file is over 4 MB. Please upload a smaller one." };
  const bytes = new Uint8Array(await value.arrayBuffer());
  const match = signatures.find((s) => s.test(bytes));
  if (!match) return { ok: false, error: "Upload a JPG, PNG, WebP or PDF file" };
  if (value.type && value.type !== match.mime) {
    return { ok: false, error: "The file type does not match its contents" };
  }
  return { ok: true, bytes, mime: match.mime, ext: match.ext };
}

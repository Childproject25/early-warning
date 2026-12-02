import { put, get } from "@vercel/blob";
import { randomBytes } from "crypto";
import { q, one, Row } from "./db";
import { HttpError } from "./http";

export const MAX_UPLOAD_BYTES = 4 * 1024 * 1024; // Vercel function request bodies are limited to 4.5 MB.
const ALLOWED =
  /^(image\/(jpeg|png|webp|gif|heic|heif)|application\/pdf|video\/(mp4|quicktime|webm|3gpp)|audio\/(mpeg|mp4|webm|ogg|wav|x-m4a|aac))$/;
export const PURPOSES = ["report", "private", "sighting", "document", "news"] as const;

export interface StoredFile {
  id: string;
  name: string;
  mime: string;
  size: number;
}

function safeName(name: string) {
  const cleaned = name.replace(/[^\w.\-]+/g, "_").slice(-60);
  return cleaned || "file";
}

/**
 * Save an uploaded file. Uses a private Vercel Blob store when BLOB_READ_WRITE_TOKEN is set,
 * otherwise keeps the bytes in the database (local development or no Blob store attached).
 */
export async function saveUpload(file: File, ownerId: number, purpose: string, isPublic = false): Promise<StoredFile> {
  if (!PURPOSES.includes(purpose as (typeof PURPOSES)[number])) throw new HttpError(400, "نوع الرفع غير معروف");
  if (!file || typeof file.arrayBuffer !== "function") throw new HttpError(400, "لم يتم إرفاق ملف");
  if (file.size === 0) throw new HttpError(400, "الملف فارغ");
  if (file.size > MAX_UPLOAD_BYTES) throw new HttpError(413, "حجم الملف يتجاوز 4 ميغابايت");
  const mime = file.type || "application/octet-stream";
  if (!ALLOWED.test(mime)) throw new HttpError(415, "نوع الملف غير مدعوم. المسموح: صور، PDF، فيديو، صوت");

  const id = randomBytes(12).toString("hex");
  const buf = Buffer.from(await file.arrayBuffer());
  let blobPath: string | null = null;
  let dataB64: string | null = null;

  if (process.env.BLOB_READ_WRITE_TOKEN) {
    const pathname = `early-warning/${purpose}/${id}-${safeName(file.name)}`;
    try {
      const res = await put(pathname, buf, { access: "private", contentType: mime, addRandomSuffix: false });
      blobPath = res.pathname;
    } catch (e) {
      // A public store rejects private writes; fall back so uploads still work.
      console.warn("[storage] private put failed, retrying as public", (e as Error).message);
      const res = await put(pathname, buf, { access: "public", contentType: mime, addRandomSuffix: true });
      blobPath = res.url;
    }
  } else {
    dataB64 = buf.toString("base64");
  }

  await q(
    `insert into files (id, owner_id, name, mime, size, purpose, is_public, blob_path, data_b64)
     values ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
    [id, ownerId, file.name.slice(0, 200) || "file", mime, file.size, purpose, isPublic, blobPath, dataB64],
  );
  return { id, name: file.name, mime, size: file.size };
}

export async function getFileRow(id: string): Promise<Row | null> {
  if (!/^[a-f0-9]{24}$/.test(id)) return null;
  return one(`select id, owner_id, name, mime, size, purpose, is_public, blob_path, data_b64 from files where id = $1`, [id]);
}

export async function fileBody(row: Row): Promise<BodyInit> {
  if (row.data_b64) return new Uint8Array(Buffer.from(row.data_b64, "base64"));
  if (row.blob_path?.startsWith("http")) {
    const res = await fetch(row.blob_path);
    if (!res.ok || !res.body) throw new HttpError(404, "الملف غير متاح");
    return res.body;
  }
  if (row.blob_path) {
    const res = await get(row.blob_path, { access: "private" });
    if (!res || !("stream" in res) || !res.stream) throw new HttpError(404, "الملف غير متاح");
    return res.stream as ReadableStream;
  }
  throw new HttpError(404, "الملف غير متاح");
}

/** Attach uploaded files (owned by the user) to a report. */
export async function attachFiles(reportId: number, fileIds: string[], ownerId: number) {
  const ids = [...new Set(fileIds)].filter((f) => /^[a-f0-9]{24}$/.test(f)).slice(0, 6);
  for (const fid of ids) {
    await q(
      `insert into report_files (report_id, file_id)
       select $1, id from files where id = $2 and owner_id = $3
       on conflict do nothing`,
      [reportId, fid, ownerId],
    );
  }
}

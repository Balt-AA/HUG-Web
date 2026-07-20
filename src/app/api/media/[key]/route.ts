import { del, head } from "@vercel/blob";
import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { createReadStream, existsSync, statSync } from "node:fs";
import { mkdir, unlink, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { Readable } from "node:stream";
import { NextResponse } from "next/server";
import { getDataDir, dbGet, dbRun } from "@/server/db";
import { errorResponse, HttpError, requireProfile, requireSameOrigin } from "@/server/http";

const mediaConfig = {
  "orientation-video": {
    maxBytes: 500 * 1024 * 1024,
    accepts: (type: string) => type.startsWith("video/"),
    allowedContentTypes: ["video/*"],
    downloadName: "orientation-video",
  },
  "training-principles-pdf": {
    maxBytes: 40 * 1024 * 1024,
    accepts: (type: string) => type === "application/pdf",
    allowedContentTypes: ["application/pdf"],
    downloadName: "training-principles.pdf",
  },
} as const;

type MediaKey = keyof typeof mediaConfig;
interface MediaRow {
  media_key: MediaKey;
  mime_type: string;
  size: number;
  file_name: string;
  storage_url: string | null;
}

interface UploadTokenPayload {
  key: MediaKey;
  uploaderId: string;
  originalFileName: string;
}

function keyFrom(value: string): MediaKey {
  if (!(value in mediaConfig)) throw new HttpError("지원하지 않는 미디어 항목입니다.", 404);
  return value as MediaKey;
}

function mediaPath(key: MediaKey) {
  return resolve(getDataDir(), "uploads", key);
}

async function metadata(key: MediaKey) {
  return dbGet<MediaRow>("select media_key, mime_type, size, file_name, storage_url from media_files where media_key = ?", key);
}

async function routeKey(params: Promise<{ key: string }>) {
  return keyFrom(decodeURIComponent((await params).key));
}

export async function HEAD(_request: Request, { params }: { params: Promise<{ key: string }> }) {
  try {
    const key = await routeKey(params);
    const row = await metadata(key);
    if (!row || (!row.storage_url && !existsSync(mediaPath(key)))) throw new HttpError("업로드된 파일이 없습니다.", 404);
    return new Response(null, { headers: { "Content-Type": row.mime_type, "Content-Length": String(row.size), "Cache-Control": "no-store" } });
  } catch (error) { return errorResponse(error); }
}

export async function GET(request: Request, { params }: { params: Promise<{ key: string }> }) {
  try {
    const key = await routeKey(params);
    const row = await metadata(key);
    if (!row) throw new HttpError("업로드된 파일이 없습니다.", 404);
    if (row.storage_url) return NextResponse.redirect(row.storage_url, 307);

    const path = mediaPath(key);
    if (!existsSync(path)) throw new HttpError("업로드된 파일이 없습니다.", 404);
    const size = statSync(path).size;
    const range = request.headers.get("range");
    let start = 0;
    let end = size - 1;
    let status = 200;
    if (range) {
      const match = /^bytes=(\d*)-(\d*)$/.exec(range);
      if (!match) return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${size}` } });
      start = match[1] ? Number(match[1]) : 0;
      end = match[2] ? Math.min(Number(match[2]), size - 1) : size - 1;
      if (start > end || start >= size) return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${size}` } });
      status = 206;
    }
    const stream = Readable.toWeb(createReadStream(path, { start, end }));
    const headers: Record<string, string> = {
      "Content-Type": row.mime_type,
      "Content-Length": String(end - start + 1),
      "Accept-Ranges": "bytes",
      "Cache-Control": "private, max-age=0, must-revalidate",
      "Content-Disposition": `inline; filename="${mediaConfig[key].downloadName}"`,
    };
    if (status === 206) headers["Content-Range"] = `bytes ${start}-${end}/${size}`;
    return new Response(stream as unknown as BodyInit, { status, headers });
  } catch (error) { return errorResponse(error); }
}

export async function PUT(request: Request, { params }: { params: Promise<{ key: string }> }) {
  try {
    requireSameOrigin(request);
    const profile = await requireProfile(request, ["admin"]);
    if (process.env.BLOB_READ_WRITE_TOKEN) throw new HttpError("클라우드에서는 직접 업로드 방식을 사용하세요.", 409);
    const key = await routeKey(params);
    const form = await request.formData();
    const file = form.get("file");
    if (!(file instanceof File)) throw new HttpError("업로드할 파일을 선택하세요.");
    if (file.size <= 0 || file.size > mediaConfig[key].maxBytes) throw new HttpError("파일 크기가 허용 범위를 벗어났습니다.");
    if (!mediaConfig[key].accepts(file.type)) throw new HttpError("올바른 파일 형식이 아닙니다.");
    const uploadDir = resolve(getDataDir(), "uploads");
    await mkdir(uploadDir, { recursive: true });
    await writeFile(mediaPath(key), Buffer.from(await file.arrayBuffer()));
    await dbRun(`insert into media_files (media_key, file_name, mime_type, size, storage_url, updated_by, updated_at)
      values (?, ?, ?, ?, null, ?, ?) on conflict(media_key) do update set file_name=excluded.file_name, mime_type=excluded.mime_type,
      size=excluded.size, storage_url=null, updated_by=excluded.updated_by, updated_at=excluded.updated_at`,
    key, file.name.slice(0, 255), file.type, file.size, profile.id, new Date().toISOString());
    return NextResponse.json({ ok: true, url: `/api/media/${key}?v=${Date.now()}` });
  } catch (error) { return errorResponse(error); }
}

export async function POST(request: Request, { params }: { params: Promise<{ key: string }> }) {
  try {
    if (!process.env.BLOB_READ_WRITE_TOKEN) throw new HttpError("클라우드 미디어 저장소가 설정되지 않았습니다.", 503);
    const key = await routeKey(params);
    const body = await request.json() as HandleUploadBody;
    const result = await handleUpload({
      request,
      body,
      onBeforeGenerateToken: async (pathname, clientPayload) => {
        requireSameOrigin(request);
        const profile = await requireProfile(request, ["admin"]);
        if (!pathname.startsWith(`web-hug/${key}/`)) throw new HttpError("허용되지 않은 업로드 경로입니다.", 400);
        const input = JSON.parse(clientPayload || "{}") as { fileName?: string };
        const tokenPayload: UploadTokenPayload = {
          key,
          uploaderId: profile.id,
          originalFileName: String(input.fileName || mediaConfig[key].downloadName).slice(0, 255),
        };
        return {
          allowedContentTypes: [...mediaConfig[key].allowedContentTypes],
          maximumSizeInBytes: mediaConfig[key].maxBytes,
          addRandomSuffix: true,
          tokenPayload: JSON.stringify(tokenPayload),
        };
      },
      onUploadCompleted: async ({ blob, tokenPayload }) => {
        const payload = JSON.parse(tokenPayload || "{}") as UploadTokenPayload;
        if (payload.key !== key || !payload.uploaderId) throw new Error("업로드 완료 정보가 올바르지 않습니다.");
        const actual = await head(blob.url);
        if (!mediaConfig[key].accepts(actual.contentType) || actual.size > mediaConfig[key].maxBytes) {
          await del(blob.url);
          throw new Error("허용되지 않은 미디어 파일입니다.");
        }
        const previous = await metadata(key);
        await dbRun(`insert into media_files (media_key, file_name, mime_type, size, storage_url, updated_by, updated_at)
          values (?, ?, ?, ?, ?, ?, ?) on conflict(media_key) do update set file_name=excluded.file_name, mime_type=excluded.mime_type,
          size=excluded.size, storage_url=excluded.storage_url, updated_by=excluded.updated_by, updated_at=excluded.updated_at`,
        key, payload.originalFileName, actual.contentType, actual.size, blob.url, payload.uploaderId, new Date().toISOString());
        if (previous?.storage_url && previous.storage_url !== blob.url) await del(previous.storage_url).catch(() => undefined);
      },
    });
    return NextResponse.json(result);
  } catch (error) { return errorResponse(error); }
}

export async function DELETE(request: Request, { params }: { params: Promise<{ key: string }> }) {
  try {
    requireSameOrigin(request);
    await requireProfile(request, ["admin"]);
    const key = await routeKey(params);
    const row = await metadata(key);
    if (row?.storage_url) await del(row.storage_url);
    else await unlink(mediaPath(key)).catch(() => undefined);
    await dbRun("delete from media_files where media_key = ?", key);
    return NextResponse.json({ ok: true });
  } catch (error) { return errorResponse(error); }
}

export function mediaFileUrl(key: string) {
  return `/api/media/${encodeURIComponent(key)}`;
}

async function readError(response: Response) {
  const body = await response.json().catch(() => ({})) as { error?: string };
  return body.error || "미디어 파일을 처리하지 못했습니다.";
}

export async function hasMediaFile(key: string) {
  return (await fetch(mediaFileUrl(key), { method: "HEAD", cache: "no-store" })).ok;
}

export async function saveMediaFile(key: string, file: File): Promise<string> {
  const form = new FormData();
  form.set("file", file);
  const response = await fetch(mediaFileUrl(key), { method: "PUT", body: form });
  if (!response.ok) throw new Error(await readError(response));
  const body = await response.json() as { url: string };
  return body.url;
}

export async function deleteMediaFile(key: string): Promise<void> {
  const response = await fetch(mediaFileUrl(key), { method: "DELETE" });
  if (!response.ok) throw new Error(await readError(response));
}

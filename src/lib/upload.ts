import { sb } from "./supabase";

export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Uploads an image to a Supabase bucket (3 attempts) and returns its public URL. */
export async function uploadSingleImg(
  file: File,
  bucket: string,
  pathPfx: string,
): Promise<string> {
  if (file.size > 10 * 1024 * 1024) throw new Error("File too large (max 10 MB)");
  if (!file.type.startsWith("image/")) throw new Error("Images only");
  const safeName = file.name.replace(/[^a-z0-9._-]/gi, "_").toLowerCase();
  const path =
    (pathPfx || "") +
    Date.now() +
    "-" +
    Math.random().toString(36).slice(2, 6) +
    "-" +
    safeName;
  let lastErr: unknown;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const { error } = await sb.storage.from(bucket).upload(path, file, {
        cacheControl: "3600",
        upsert: false,
        contentType: file.type,
      });
      if (error) throw error;
      const { data } = sb.storage.from(bucket).getPublicUrl(path);
      if (!data?.publicUrl) throw new Error("No public URL");
      return data.publicUrl;
    } catch (err) {
      lastErr = err;
      if (attempt < 3) await sleep(400 * attempt);
    }
  }
  throw lastErr;
}

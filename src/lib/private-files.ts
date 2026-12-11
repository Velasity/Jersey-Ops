import { del, get, put } from "@vercel/blob";
import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";

type PrivateFileCategory = "mockups" | "payment-proofs" | "payment-methods";

const keyPatterns: Record<PrivateFileCategory, RegExp> = {
  mockups: /^[\da-f-]{36}\.(png|jpg|pdf)$/,
  "payment-proofs": /^[\da-f-]{36}\.(png|jpg|pdf)$/,
  "payment-methods": /^[\da-f-]{36}\.(png|jpg)$/,
};

function getLocalPath(category: PrivateFileCategory, storageKey: string) {
  if (!keyPatterns[category].test(storageKey)) {
    throw new Error("Invalid private file storage key.");
  }
  return path.join(process.cwd(), "storage", category, storageKey);
}

export async function savePrivateFile(
  category: PrivateFileCategory,
  storageKey: string,
  bytes: Uint8Array,
  contentType: string,
) {
  getLocalPath(category, storageKey);
  if (process.env.VERCEL === "1") {
    await put(storageKey, Buffer.from(bytes), {
      access: "private",
      addRandomSuffix: false,
      contentType,
    });
    return;
  }

  const filePath = getLocalPath(category, storageKey);
  await mkdir(path.dirname(filePath), { recursive: true });
  await writeFile(filePath, bytes, { flag: "wx" });
}

export async function readPrivateFile(category: PrivateFileCategory, storageKey: string) {
  getLocalPath(category, storageKey);
  if (process.env.VERCEL === "1") {
    const blob = await get(storageKey, { access: "private" });
    if (blob?.statusCode !== 200 || !blob.stream) return null;
    return new Uint8Array(await new Response(blob.stream).arrayBuffer());
  }

  try {
    return await readFile(getLocalPath(category, storageKey));
  } catch (error) {
    if (error instanceof Error && "code" in error && error.code === "ENOENT") return null;
    throw error;
  }
}

export async function deletePrivateFile(category: PrivateFileCategory, storageKey: string) {
  getLocalPath(category, storageKey);
  if (process.env.VERCEL === "1") {
    await del(storageKey);
    return;
  }

  try {
    await unlink(getLocalPath(category, storageKey));
  } catch (error) {
    if (!(error instanceof Error && "code" in error && error.code === "ENOENT")) throw error;
  }
}

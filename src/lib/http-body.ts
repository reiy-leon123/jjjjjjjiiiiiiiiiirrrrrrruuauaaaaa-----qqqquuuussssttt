export class JsonBodyError extends Error {
  constructor(
    message: string,
    readonly status: 400 | 413 | 415,
  ) {
    super(message);
    this.name = "JsonBodyError";
  }
}

export const DEFAULT_MAX_JSON_BYTES = 65_536;
export const INTERNAL_MP_MAX_BYTES = 262_144;

async function readBoundedBytes(
  request: Request,
  maxBytes: number,
): Promise<Uint8Array> {
  if (!Number.isSafeInteger(maxBytes) || maxBytes < 1) {
    throw new Error("Batas payload tidak valid.");
  }

  const rawLength = request.headers.get("content-length");
  if (rawLength !== null && rawLength.trim() !== "") {
    const declaredLength = Number(rawLength);
    if (Number.isFinite(declaredLength) && declaredLength > maxBytes) {
      throw new JsonBodyError("Payload permintaan terlalu besar.", 413);
    }
  }

  if (!request.body) return new Uint8Array();

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;

  try {
    while (true) {
      const chunk = await reader.read();
      if (chunk.done) break;
      totalBytes += chunk.value.byteLength;
      if (totalBytes > maxBytes) {
        await reader.cancel().catch(() => undefined);
        throw new JsonBodyError("Payload permintaan terlalu besar.", 413);
      }
      chunks.push(chunk.value);
    }
  } finally {
    reader.releaseLock();
  }

  const merged = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return merged;
}

export async function readBoundedTextBody(
  request: Request,
  maxBytes = DEFAULT_MAX_JSON_BYTES,
): Promise<string> {
  const bytes = await readBoundedBytes(request, maxBytes);
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    throw new JsonBodyError("Encoding payload UTF-8 tidak valid.", 400);
  }
}

export async function readBoundedJsonBody<T = unknown>(
  request: Request,
  maxBytes = DEFAULT_MAX_JSON_BYTES,
  options?: { allowEmpty?: boolean },
): Promise<T> {
  const contentType = request.headers.get("content-type")?.toLowerCase() ?? "";
  const isJsonType = contentType.startsWith("application/json");

  if (!isJsonType && !options?.allowEmpty) {
    throw new JsonBodyError("Content-Type harus application/json.", 415);
  }

  const text = await readBoundedTextBody(request, maxBytes);
  if (text.trim().length === 0) {
    if (options?.allowEmpty) {
      return {} as T;
    }
    throw new JsonBodyError("Body JSON tidak boleh kosong.", 400);
  }

  if (!isJsonType) {
    throw new JsonBodyError("Content-Type harus application/json.", 415);
  }

  try {
    return JSON.parse(text) as T;
  } catch {
    throw new JsonBodyError("Format JSON tidak valid.", 400);
  }
}

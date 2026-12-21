/** Thrown by `limitBytes` when a stream exceeds its byte budget. */
export class StreamLimitError extends Error {
  constructor(readonly limit: number) {
    super(`Stream exceeded ${limit} bytes.`);
    this.name = "StreamLimitError";
  }
}

/** Yields non-empty chunks and releases the reader lock even if iteration stops early. */
export async function* readableStreamToAsyncIterable<T extends ArrayBufferView>(
  stream: ReadableStream<T>,
): AsyncIterable<T> {
  const reader = stream.getReader();

  try {
    while (true) {
      const result = await reader.read();
      if (result.done) return;
      if (result.value.byteLength > 0) yield result.value;
    }
  } finally {
    reader.releaseLock();
  }
}

/** Passes chunks through until more than `maxBytes` have been seen, then throws. */
export async function* limitBytes<T extends ArrayBufferView>(
  source: AsyncIterable<T>,
  maxBytes: number,
): AsyncIterable<T> {
  let total = 0;

  for await (const chunk of source) {
    total += chunk.byteLength;
    if (total > maxBytes) throw new StreamLimitError(maxBytes);
    yield chunk;
  }
}

/** Reads a whole stream into one buffer; throws `StreamLimitError` past `maxBytes`. */
export async function collectBytes(
  source: AsyncIterable<Uint8Array>,
  maxBytes: number,
): Promise<Uint8Array<ArrayBuffer>> {
  const chunks: Uint8Array[] = [];
  let total = 0;

  for await (const chunk of limitBytes(source, maxBytes)) {
    chunks.push(chunk);
    total += chunk.byteLength;
  }

  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return bytes;
}

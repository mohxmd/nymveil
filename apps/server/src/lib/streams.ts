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

/** Pull-based, so the source is only read as fast as the consumer asks. */
export function asyncIterableToReadableStream<T>(source: AsyncIterable<T>): ReadableStream<T> {
  const iterator = source[Symbol.asyncIterator]();

  return new ReadableStream<T>({
    async pull(controller) {
      try {
        const result = await iterator.next();
        if (result.done) {
          controller.close();
          return;
        }
        controller.enqueue(result.value);
      } catch (error) {
        controller.error(error);
      }
    },
    cancel() {
      void iterator.return?.();
    },
  });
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

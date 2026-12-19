import { describe, expect, test } from "bun:test";

import {
  asyncIterableToReadableStream,
  limitBytes,
  readableStreamToAsyncIterable,
  StreamLimitError,
} from "./streams";

async function* chunks(...sizes: number[]): AsyncIterable<Uint8Array> {
  for (const size of sizes) yield new Uint8Array(size);
}

async function collect<T>(source: AsyncIterable<T>): Promise<T[]> {
  const items: T[] = [];
  for await (const item of source) items.push(item);
  return items;
}

describe("lib/streams", () => {
  test("round-trips chunks through ReadableStream and skips empty ones", async () => {
    const stream = asyncIterableToReadableStream(chunks(2, 0, 3));
    const result = await collect(readableStreamToAsyncIterable(stream));
    expect(result.map((chunk) => chunk.byteLength)).toEqual([2, 3]);
  });

  test("limitBytes throws once the budget is exceeded", async () => {
    await expect(collect(limitBytes(chunks(4, 4), 8))).resolves.toHaveLength(2);
    await expect(collect(limitBytes(chunks(4, 5), 8))).rejects.toBeInstanceOf(StreamLimitError);
  });
});

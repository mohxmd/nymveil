import { describe, expect, test } from "bun:test";

import {
  collectBytes,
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
  test("reads a ReadableStream and skips empty chunks", async () => {
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        for (const size of [2, 0, 3]) controller.enqueue(new Uint8Array(size));
        controller.close();
      },
    });
    const result = await collect(readableStreamToAsyncIterable(stream));
    expect(result.map((chunk) => chunk.byteLength)).toEqual([2, 3]);
  });

  test("collectBytes joins chunks and enforces the budget", async () => {
    const bytes = await collectBytes(
      (async function* () {
        yield Uint8Array.of(1, 2);
        yield Uint8Array.of(3);
      })(),
      8,
    );
    expect(Array.from(bytes)).toEqual([1, 2, 3]);
    await expect(collectBytes(chunks(4, 5), 8)).rejects.toBeInstanceOf(StreamLimitError);
  });

  test("limitBytes throws once the budget is exceeded", async () => {
    await expect(collect(limitBytes(chunks(4, 4), 8))).resolves.toHaveLength(2);
    await expect(collect(limitBytes(chunks(4, 5), 8))).rejects.toBeInstanceOf(StreamLimitError);
  });
});

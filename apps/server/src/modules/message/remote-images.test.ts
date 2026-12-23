import { afterEach, describe, expect, mock, test } from "bun:test";

import { fetchRemoteImages } from "./remote-images";

const originalFetch = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = originalFetch;
});

function serve(respond: (url: string) => Response) {
  const fetchMock = mock(async (url: string, _init?: RequestInit) => respond(url));
  globalThis.fetch = fetchMock as unknown as typeof fetch;
  return fetchMock;
}

const image = (bytes: number | Uint8Array, type = "image/png") =>
  new Response(new Uint8Array(bytes as number), { headers: { "content-type": type } });

describe("remote images", () => {
  test("embeds images, following redirects to another host", async () => {
    const fetchMock = serve((url) =>
      url.includes("track.test")
        ? new Response(null, { status: 302, headers: { location: "https://cdn.test/a.png" } })
        : image(new Uint8Array([1, 2, 3])),
    );

    const images = await fetchRemoteImages(["https://track.test/a", "https://track.test/a"]);

    expect([...images]).toEqual([["https://track.test/a", "data:image/png;base64,AQID"]]);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  test("never contacts private hosts, directly or through a redirect", async () => {
    const fetchMock = serve(
      () => new Response(null, { status: 302, headers: { location: "http://169.254.169.254/" } }),
    );

    const images = await fetchRemoteImages(["http://localhost/a.png", "https://shop.test/a.png"]);

    expect(images.size).toBe(0);
    expect(fetchMock.mock.calls.map(([url]) => url)).toEqual(["https://shop.test/a.png"]);
  });

  test("skips failures, SVG and other types without losing the rest", async () => {
    serve((url) => {
      if (url.endsWith("svg")) return image(1, "image/svg+xml");
      if (url.endsWith("html")) return image(1, "text/html");
      if (url.endsWith("404")) return new Response("no", { status: 404 });
      if (url.endsWith("down")) throw new Error("offline");
      return image(1, "image/JPEG; charset=binary");
    });

    const images = await fetchRemoteImages(
      ["svg", "html", "404", "down", "ok"].map((path) => `https://shop.test/${path}`),
    );

    expect([...images]).toEqual([["https://shop.test/ok", "data:image/jpeg;base64,AA=="]]);
  });

  test("limits the size of each image, their total, and their number", async () => {
    const mb = 1024 * 1024;
    const urls = Array.from({ length: 50 }, (_, index) => `https://shop.test/${index}`);

    serve(() => image(2 * mb + 1));
    expect((await fetchRemoteImages(urls.slice(0, 1))).size).toBe(0);

    serve(() => image(1.5 * mb));
    expect((await fetchRemoteImages(urls.slice(0, 6))).size).toBe(3);

    const fetchMock = serve(() => image(1));
    expect((await fetchRemoteImages(urls)).size).toBe(40);
    expect(fetchMock).toHaveBeenCalledTimes(40);
  });
});

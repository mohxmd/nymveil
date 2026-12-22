import { describe, expect, test } from "bun:test";

import { attachmentDisposition } from "./content-disposition";

describe("attachmentDisposition", () => {
  test("keeps ordinary names", () => {
    expect(attachmentDisposition("invoice.pdf")).toBe(
      `attachment; filename="invoice.pdf"; filename*=UTF-8''invoice.pdf`,
    );
  });

  test("cannot break the header or escape the download folder", () => {
    const value = attachmentDisposition('../../evil"\r\nSet-Cookie: x=1.html');
    expect(value).not.toMatch(/[\r\n]/);
    expect(value).toStartWith(`attachment; filename="evilSet-Cookie: x=1.html";`);
  });

  test("encodes Unicode and falls back when nothing is left", () => {
    expect(attachmentDisposition("résumé.pdf")).toBe(
      `attachment; filename="r_sum_.pdf"; filename*=UTF-8''r%C3%A9sum%C3%A9.pdf`,
    );
    expect(attachmentDisposition(null)).toStartWith(`attachment; filename="attachment"`);
    expect(attachmentDisposition("...")).toStartWith(`attachment; filename="attachment"`);
  });
});

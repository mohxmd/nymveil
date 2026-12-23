/**
 * Email HTML sanitizer built on HTMLRewriter (native in Workers and Bun).
 *
 * This is the first layer. Clients must still render the result in a sandboxed
 * iframe with a CSP that blocks scripts and remote loads; neither layer is
 * enough alone.
 */

export interface SanitizeOptions {
  /** Returns a `data:` URL for an inline `cid:` image, or `null` to drop it. */
  resolveContentId?: (contentId: string) => string | null;
  /** Returns a `data:` URL for a remote image, or `null` to block it. Blocks all by default. */
  resolveRemoteImage?: (url: string) => string | null;
}

export interface SanitizedHtml {
  html: string;
  /** Remote images and stylesheet URLs that were blocked; lets a client offer "load images". */
  blockedRemoteContent: number;
}

/** Removed together with everything inside them. */
const DROPPED_ELEMENTS = [
  "applet",
  "audio",
  "base",
  "canvas",
  "embed",
  "frame",
  "frameset",
  "iframe",
  "input",
  "link",
  "math",
  "meta",
  "noscript",
  "object",
  "portal",
  "script",
  "select",
  "svg",
  "template",
  "textarea",
  "video",
];

/** Removed, but their text stays readable. */
const UNWRAPPED_ELEMENTS = ["button", "form"];

/** Attributes that load or submit to a URL and have no safe use in a message. */
const DROPPED_ATTRIBUTES = new Set([
  "action",
  "data",
  "dynsrc",
  "formaction",
  "lowsrc",
  "ping",
  "poster",
  "srcdoc",
  "srcset",
  "xlink:href",
]);

/** Room for a full-size email plus its remote images. Without it, one image used a thousand times would exhaust memory. */
const MAX_INLINED_CHARS = 18 * 1024 * 1024;

const SAFE_LINK = /^(https?:|mailto:|tel:|#)/i;
const REMOTE_URL = /^(https?:)?\/\//i;
// SVG is excluded: it can carry script.
const INLINE_IMAGE = /^data:image\/(png|gif|jpe?g|webp|bmp);/i;
const CONTENT_ID = /^cid:/i;
const CSS_URL = /url\(\s*(['"]?)(.*?)\1\s*\)/gi;
const UNSAFE_CSS =
  /@import[^;]*;?|expression\s*\(|behavior\s*:|-moz-binding\s*:|javascript:|image-set\s*\(/gi;

const NAMED_ENTITIES: Record<string, string> = {
  amp: "&",
  apos: "'",
  bsol: "\\",
  colon: ":",
  comma: ",",
  gt: ">",
  lpar: "(",
  lt: "<",
  nbsp: "\u00a0",
  num: "#",
  period: ".",
  quot: '"',
  rpar: ")",
  semi: ";",
  sol: "/",
};

/**
 * HTMLRewriter hands over attribute values undecoded, so `url&#40;` would slip past a
 * check that the browser later decodes to `url(`. Values are decoded, checked, and
 * written back through `encodeAttribute`, so the browser sees exactly what was checked.
 * Unknown entities stay literal, which is safe for the same reason.
 */
function decodeAttribute(value: string): string {
  return value.replace(/&(#x[0-9a-f]+|#[0-9]+|[a-z]+);?/gi, (match, body: string) => {
    if (body.startsWith("#")) {
      const hex = body[1] === "x" || body[1] === "X";
      const code = Number.parseInt(body.slice(hex ? 2 : 1), hex ? 16 : 10);
      return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : "\ufffd";
    }
    return NAMED_ENTITIES[body.toLowerCase()] ?? match;
  });
}

// HTMLRewriter escapes quotes in attribute values but leaves `&` alone.
function encodeAttribute(value: string): string {
  return value.replaceAll("&", "&amp;");
}

export async function sanitizeEmailHtml(
  html: string,
  options: SanitizeOptions = {},
): Promise<SanitizedHtml> {
  let blockedRemoteContent = 0;
  let inlinedChars = 0;

  function inline(dataUrl: string | null | undefined): string | null {
    if (!dataUrl || inlinedChars + dataUrl.length > MAX_INLINED_CHARS) return null;
    inlinedChars += dataUrl.length;
    return dataUrl;
  }

  function resolveImage(source: string): string | null {
    const trimmed = source.trim();
    if (INLINE_IMAGE.test(trimmed)) return trimmed;
    if (CONTENT_ID.test(trimmed)) {
      return inline(options.resolveContentId?.(trimmed.slice(4).replace(/^<|>$/g, "")));
    }
    if (!REMOTE_URL.test(trimmed)) return null;

    const url = trimmed.startsWith("//") ? `https:${trimmed}` : trimmed;
    const image = inline(options.resolveRemoteImage?.(url));
    if (!image) blockedRemoteContent += 1;
    return image;
  }

  function sanitizeCss(css: string): string {
    // CSS escapes can spell `url(` without the letters; email styles never need them.
    // `<` goes too, so removing an escape can never produce `</style>`.
    return css
      .replaceAll("\\", "")
      .replaceAll("<", "")
      .replace(CSS_URL, (_match, _quote, url: string) => {
        const resolved = resolveImage(url);
        return resolved ? `url("${resolved.replaceAll('"', "%22")}")` : "none";
      })
      .replace(UNSAFE_CSS, "");
  }

  let rewriter = new HTMLRewriter().onDocument({
    // Includes Outlook conditional comments, which hide markup from sanitizers.
    comments: (comment) => {
      comment.remove();
    },
  });

  for (const tag of DROPPED_ELEMENTS) {
    rewriter = rewriter.on(tag, {
      element: (element) => {
        element.remove();
      },
    });
  }
  for (const tag of UNWRAPPED_ELEMENTS) {
    rewriter = rewriter.on(tag, {
      element: (element) => {
        element.removeAndKeepContent();
      },
    });
  }

  let styleText = "";
  rewriter = rewriter
    .on("style", {
      element: () => {
        styleText = "";
      },
      // Text arrives in chunks; collect it so URLs split across chunks are still caught.
      text: (chunk) => {
        styleText += chunk.text;
        if (chunk.lastInTextNode) {
          chunk.replace(sanitizeCss(styleText), { html: true });
        } else {
          chunk.remove();
        }
      },
    })
    .on("*", {
      element: (element) => {
        // Copied first: removing attributes while iterating the live list skips some.
        // Workers types each one as `string[]`; it is always a [name, value] pair.
        for (const [name = "", raw = ""] of Array.from(element.attributes)) {
          const lower = name.toLowerCase();

          if (lower.startsWith("on") || DROPPED_ATTRIBUTES.has(lower)) {
            element.removeAttribute(name);
            continue;
          }

          let value: string | null;
          if (lower === "style") {
            value = sanitizeCss(decodeAttribute(raw));
          } else if (lower === "href") {
            const decoded = decodeAttribute(raw).trim();
            value = SAFE_LINK.test(decoded) ? decoded : null;
          } else if (lower === "src" || lower === "background") {
            value = resolveImage(decodeAttribute(raw));
          } else {
            continue;
          }

          if (value === null) element.removeAttribute(name);
          else element.setAttribute(name, encodeAttribute(value));
        }

        if (element.tagName === "a" && element.hasAttribute("href")) {
          element.setAttribute("target", "_blank");
          element.setAttribute("rel", "noopener noreferrer nofollow");
        }
      },
    });

  const output = await rewriter.transform(new Response(html)).text();
  return { html: output, blockedRemoteContent };
}

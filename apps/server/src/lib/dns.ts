/** Resolves to every TXT value at a DNS name, or null when the lookup itself failed. */
export type TxtResolver = (name: string) => Promise<string[] | null>;

interface DnsAnswer {
  data?: string;
  type?: number;
}

interface DnsJsonResponse {
  Answer?: DnsAnswer[];
  Status?: number;
}

type DnsFetcher = (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;

const DNS_OVER_HTTPS_ENDPOINT = "https://cloudflare-dns.com/dns-query";
const DNS_TYPE_TXT = 16;
const LOOKUP_TIMEOUT_MS = 5_000;

/** DNS name under which domain owners publish the TXT ownership challenge. */
export function verificationRecordName(hostname: string): string {
  return `_nymveil-challenge.${hostname}`;
}

function txtValue(data: string): string {
  const chunks = [...data.matchAll(/"((?:\\.|[^"])*)"/g)].map((match) =>
    (match[1] ?? "").replaceAll('\\"', '"').replaceAll("\\\\", "\\"),
  );

  return chunks.length > 0 ? chunks.join("") : data;
}

export function createCloudflareTxtResolver(fetcher: DnsFetcher = fetch): TxtResolver {
  return async (name) => {
    const url = new URL(DNS_OVER_HTTPS_ENDPOINT);
    url.searchParams.set("name", name);
    url.searchParams.set("type", "TXT");

    try {
      const response = await fetcher(url, {
        headers: { Accept: "application/dns-json" },
        signal: AbortSignal.timeout(LOOKUP_TIMEOUT_MS),
      });
      if (!response.ok) return null;

      const body = (await response.json()) as DnsJsonResponse;
      if (body.Status === undefined) return null;

      return (body.Answer ?? []).flatMap((answer) =>
        answer.type === DNS_TYPE_TXT && answer.data ? [txtValue(answer.data)] : [],
      );
    } catch {
      return null;
    }
  };
}

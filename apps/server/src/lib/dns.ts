export type DomainVerificationCheck = "verified" | "not_found" | "unavailable";

export type DomainVerifier = (hostname: string, token: string) => Promise<DomainVerificationCheck>;

interface DnsAnswer {
  data?: string;
  type?: number;
}

interface DnsJsonResponse {
  Answer?: DnsAnswer[];
  Status?: number;
}

type DomainFetcher = (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;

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

export function createCloudflareDomainVerifier(fetcher: DomainFetcher = fetch): DomainVerifier {
  return async (hostname, token) => {
    const url = new URL(DNS_OVER_HTTPS_ENDPOINT);
    url.searchParams.set("name", verificationRecordName(hostname));
    url.searchParams.set("type", "TXT");

    try {
      const response = await fetcher(url, {
        headers: { Accept: "application/dns-json" },
        signal: AbortSignal.timeout(LOOKUP_TIMEOUT_MS),
      });
      if (!response.ok) return "unavailable";

      const body = (await response.json()) as DnsJsonResponse;
      if (body.Status === undefined) return "unavailable";

      const matches = (body.Answer ?? [])
        .filter((answer) => answer.type === DNS_TYPE_TXT && answer.data)
        .some((answer) => txtValue(answer.data ?? "") === token);

      return matches ? "verified" : "not_found";
    } catch {
      return "unavailable";
    }
  };
}

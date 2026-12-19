import type { VerificationRecord } from "$lib/api/types";

export type { Domain, DomainStatus, VerificationRecord } from "$lib/api/types";

export type DomainFormAction = "create-domain" | "rotate-domain-token" | "verify-domain";

export interface DomainFormState {
  action: DomainFormAction;
  domainId?: string;
  error?: string;
  success?: boolean;
  verification?: VerificationRecord;
}

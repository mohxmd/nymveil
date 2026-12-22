import { NotificationConfigurationError, NotificationHttpError } from "./errors";
import { UrlValidationError } from "./http";
import type { NotificationFailure } from "./types";

/**
 * Why a send failed, from the error's type and HTTP status instead of its text,
 * which can include whatever the remote server sent back.
 */
export function toNotificationFailure(error: unknown): NotificationFailure {
  if (error instanceof UrlValidationError || error instanceof NotificationConfigurationError) {
    return { kind: "configuration" };
  }
  if (error instanceof NotificationHttpError) {
    return { kind: failureKindForStatus(error.status), status: error.status };
  }
  if (error instanceof DOMException && error.name === "TimeoutError") {
    return { kind: "timeout" };
  }
  // fetch rejects with a TypeError for DNS, TLS, and connection failures.
  if (error instanceof TypeError) {
    return { kind: "network" };
  }
  return { kind: "unknown" };
}

function failureKindForStatus(status: number): NotificationFailure["kind"] {
  if (status === 408) return "timeout";
  if (status === 429) return "rate_limited";
  if (status >= 500) return "unavailable";
  // Bad credentials or a deleted webhook/chat: only the user can fix these.
  if (status === 401 || status === 403 || status === 404 || status === 410) {
    return "configuration";
  }
  return "rejected";
}

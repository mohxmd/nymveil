import { fail, redirect } from "@sveltejs/kit";

import {
  createDomainInputSchema,
  domainIdInputSchema,
  verifyDomainInputSchema,
} from "$lib/features/domain/schemas";
import type { DomainFormAction } from "$lib/features/domain/types";
import { toIsoDateTime } from "$lib/features/identity/dates";
import {
  createIdentityInputSchema,
  destinationToggleInputSchema,
  identityIdInputSchema,
  identityRouteInputSchema,
  updateIdentityInputSchema,
} from "$lib/features/identity/schemas";
import type { IdentityDestinationOption, IdentityFormAction } from "$lib/features/identity/types";
import type { NotificationAttempt } from "$lib/features/notifications/types";
import { ApiRequestError, createApiClient, pathParams, unwrap } from "$lib/server/api/client";

import type { Actions, PageServerLoad } from "./$types";

const actionError = "The request could not be completed. Please try again.";
const emptyIdentityDestinations: Record<string, IdentityDestinationOption[]> = {};

function readText(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === "string" ? value : "";
}

function readBoolean(formData: FormData, name: string): boolean | undefined {
  const value = formData.get(name);

  if (value === "true") return true;
  if (value === "false") return false;

  return undefined;
}

function parseExpiration(formData: FormData): { value?: string | null; error?: string } {
  const rawValue = formData.get("expiresAt");

  if (rawValue === null || rawValue === "") return { value: null };

  const value = toIsoDateTime(rawValue);

  return value === undefined ? { error: "Enter a valid expiration date." } : { value };
}

function actionFailure(
  action: IdentityFormAction | DomainFormAction,
  error: unknown,
  identityId?: string,
  destinationId?: string,
  domainId?: string,
) {
  if (error instanceof ApiRequestError && error.status === 401) {
    redirect(303, "/login");
  }

  const status =
    error instanceof ApiRequestError && error.status >= 400 && error.status < 500 ? 400 : 503;

  return fail(status, {
    action,
    identityId,
    destinationId,
    domainId,
    error: error instanceof ApiRequestError ? error.message : actionError,
  });
}

export const load: PageServerLoad = async (event) => {
  const api = createApiClient(event);

  try {
    const [identityResponse, domainResponse, destinationResponse] = await Promise.all([
      unwrap(api.identities.$get()),
      unwrap(api.domains.$get()),
      unwrap(api.destinations.$get()),
    ]);
    let notificationAttempts: NotificationAttempt[] = [];
    let notificationError: string | null = null;

    try {
      const notificationResponse = await unwrap(
        api["notification-attempts"].$get({ query: { limit: "50" } }),
      );
      notificationAttempts = notificationResponse.attempts;
    } catch (error) {
      if (error instanceof ApiRequestError && error.status === 401) {
        redirect(303, "/login");
      }

      notificationError = "We couldn't load notifications right now.";
    }
    const identityDestinations = await Promise.all(
      identityResponse.identities.map(async (identity) => {
        const response = await unwrap(
          api.identities[":identityId"].destinations.$get({
            param: pathParams({ identityId: identity.id }),
          }),
        );

        return [identity.id, response.destinations] as const;
      }),
    );

    const identityDestinationsById: Record<string, IdentityDestinationOption[]> =
      Object.fromEntries(identityDestinations);

    return {
      identities: identityResponse.identities,
      domains: domainResponse.domains,
      destinations: destinationResponse.destinations,
      identityDestinations: identityDestinationsById,
      notificationAttempts,
      notificationError,
      loadError: null,
    };
  } catch (error) {
    if (error instanceof ApiRequestError && error.status === 401) {
      redirect(303, "/login");
    }

    return {
      identities: [],
      domains: [],
      destinations: [],
      identityDestinations: emptyIdentityDestinations,
      notificationAttempts: [],
      notificationError: null,
      loadError: "We couldn't load your identities right now.",
    };
  }
};

export const actions: Actions = {
  "create-domain": async (event) => {
    const api = createApiClient(event);
    const formData = await event.request.formData();
    const parsedInput = createDomainInputSchema.safeParse({
      hostname: readText(formData, "hostname"),
    });

    if (!parsedInput.success) {
      return fail(400, {
        action: "create-domain" as const,
        error: "Enter a valid domain hostname.",
      });
    }

    try {
      const response = await unwrap(api.domains.$post({ json: parsedInput.data }));

      return {
        action: "create-domain" as const,
        domainId: response.domain.id,
        verification: response.verification,
        success: true,
      };
    } catch (error) {
      return actionFailure("create-domain", error);
    }
  },

  "rotate-domain-token": async (event) => {
    const api = createApiClient(event);
    const formData = await event.request.formData();
    const parsedInput = domainIdInputSchema.safeParse({
      domainId: readText(formData, "domainId"),
    });

    if (!parsedInput.success) {
      return fail(400, {
        action: "rotate-domain-token" as const,
        domainId: readText(formData, "domainId"),
        error: "The domain id is invalid.",
      });
    }

    try {
      const response = await unwrap(
        api.domains[":domainId"]["verification-token"].$post({
          param: pathParams({ domainId: parsedInput.data.domainId }),
        }),
      );

      return {
        action: "rotate-domain-token" as const,
        domainId: response.domain.id,
        verification: response.verification,
        success: true,
      };
    } catch (error) {
      return actionFailure(
        "rotate-domain-token",
        error,
        undefined,
        undefined,
        parsedInput.data.domainId,
      );
    }
  },

  "verify-domain": async (event) => {
    const api = createApiClient(event);
    const formData = await event.request.formData();
    const parsedInput = verifyDomainInputSchema.safeParse({
      domainId: readText(formData, "domainId"),
      verificationToken: readText(formData, "verificationToken"),
    });

    if (!parsedInput.success) {
      return fail(400, {
        action: "verify-domain" as const,
        domainId: readText(formData, "domainId"),
        error: "Enter the verification token shown for this domain.",
      });
    }

    try {
      const response = await unwrap(
        api.domains[":domainId"].verify.$post({
          param: pathParams({ domainId: parsedInput.data.domainId }),
          json: { verificationToken: parsedInput.data.verificationToken },
        }),
      );

      return { action: "verify-domain" as const, domainId: response.domain.id, success: true };
    } catch (error) {
      return actionFailure("verify-domain", error, undefined, undefined, parsedInput.data.domainId);
    }
  },

  create: async (event) => {
    const api = createApiClient(event);
    const formData = await event.request.formData();
    const parsedInput = createIdentityInputSchema.safeParse({
      domainId: readText(formData, "domainId"),
      label: readText(formData, "label"),
    });
    const expiration = parseExpiration(formData);

    if (!parsedInput.success || expiration.error) {
      return fail(400, {
        action: "create" as const,
        error: expiration.error ?? "Choose a domain and enter a label.",
      });
    }

    try {
      await unwrap(
        api.identities.$post({ json: { ...parsedInput.data, expiresAt: expiration.value } }),
      );

      return { action: "create" as const, success: true };
    } catch (error) {
      return actionFailure("create", error);
    }
  },

  update: async (event) => {
    const api = createApiClient(event);
    const formData = await event.request.formData();
    const id = readText(formData, "id");
    const parsedInput = updateIdentityInputSchema.safeParse({
      id,
      label: readText(formData, "label"),
    });
    const expiration = parseExpiration(formData);

    if (!parsedInput.success || expiration.error) {
      return fail(400, {
        action: "update" as const,
        identityId: id,
        error: expiration.error ?? "Enter a valid label.",
      });
    }

    try {
      await unwrap(
        api.identities[":id"].$patch({
          param: pathParams({ id: parsedInput.data.id }),
          json: { label: parsedInput.data.label, expiresAt: expiration.value },
        }),
      );

      return { action: "update" as const, identityId: id, success: true };
    } catch (error) {
      return actionFailure("update", error, id);
    }
  },

  "toggle-destination": async (event) => {
    const api = createApiClient(event);
    const formData = await event.request.formData();
    const parsedInput = destinationToggleInputSchema.safeParse({
      id: readText(formData, "destinationId"),
      enabled: readBoolean(formData, "enabled"),
    });

    if (!parsedInput.success) {
      return fail(400, {
        action: "toggle-destination" as const,
        destinationId: readText(formData, "destinationId"),
        error: "The destination setting is invalid.",
      });
    }

    try {
      await unwrap(
        api.destinations[":destinationId"].$patch({
          param: pathParams({ destinationId: parsedInput.data.id }),
          json: { enabled: parsedInput.data.enabled },
        }),
      );

      return {
        action: "toggle-destination" as const,
        destinationId: parsedInput.data.id,
        success: true,
      };
    } catch (error) {
      return actionFailure("toggle-destination", error, undefined, parsedInput.data.id);
    }
  },

  "toggle-route": async (event) => {
    const api = createApiClient(event);
    const formData = await event.request.formData();
    const parsedInput = identityRouteInputSchema.safeParse({
      identityId: readText(formData, "identityId"),
      destinationId: readText(formData, "destinationId"),
      selected: readBoolean(formData, "selected") ?? false,
    });

    if (!parsedInput.success) {
      return fail(400, {
        action: "toggle-route" as const,
        identityId: readText(formData, "identityId"),
        destinationId: readText(formData, "destinationId"),
        error: "The identity route setting is invalid.",
      });
    }

    const route = api.identities[":identityId"].destinations[":destinationId"];
    const param = pathParams({
      identityId: parsedInput.data.identityId,
      destinationId: parsedInput.data.destinationId,
    });

    try {
      await unwrap(parsedInput.data.selected ? route.$put({ param }) : route.$delete({ param }));

      return {
        action: "toggle-route" as const,
        identityId: parsedInput.data.identityId,
        destinationId: parsedInput.data.destinationId,
        success: true,
      };
    } catch (error) {
      return actionFailure(
        "toggle-route",
        error,
        parsedInput.data.identityId,
        parsedInput.data.destinationId,
      );
    }
  },

  torch: async (event) => {
    const api = createApiClient(event);
    const formData = await event.request.formData();
    const id = readText(formData, "id");
    const parsedInput = identityIdInputSchema.safeParse({ id });

    if (!parsedInput.success) {
      return fail(400, {
        action: "torch" as const,
        identityId: id,
        error: "The identity id is invalid.",
      });
    }

    try {
      await unwrap(
        api.identities[":id"].torch.$post({ param: pathParams({ id: parsedInput.data.id }) }),
      );

      return { action: "torch" as const, identityId: id, success: true };
    } catch (error) {
      return actionFailure("torch", error, id);
    }
  },
};

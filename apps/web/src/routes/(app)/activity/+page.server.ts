import { createApiClient, unwrap } from "#lib/server/api/client.ts";

import type { PageServerLoad } from "./$types";

export const load: PageServerLoad = async (event) => {
  const api = createApiClient(event);
  const [{ attempts }, { identities }, { destinations }] = await Promise.all([
    unwrap(api["notification-attempts"].$get({ query: {} })),
    unwrap(api.identities.$get()),
    unwrap(api.destinations.$get()),
  ]);

  const identityLabels = new Map(identities.map(({ id, label }) => [id, label]));
  const destinationLabels = new Map(destinations.map(({ id, label }) => [id, label]));

  return {
    attempts: attempts.map((attempt) => ({
      ...attempt,
      identityLabel: identityLabels.get(attempt.identityId) ?? "Unknown identity",
      destinationLabel: destinationLabels.get(attempt.destinationId) ?? "Unknown destination",
    })),
  };
};

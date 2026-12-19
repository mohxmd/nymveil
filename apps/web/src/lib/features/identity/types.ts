export type {
  Destination,
  Domain,
  Identity,
  IdentityDestinationOption,
  IdentityStatus,
} from "$lib/api/types";

export type IdentityFormAction =
  | "create"
  | "update"
  | "torch"
  | "toggle-destination"
  | "toggle-route";

export interface IdentityFormState {
  action: IdentityFormAction;
  identityId?: string;
  destinationId?: string;
  error?: string;
  success?: boolean;
}

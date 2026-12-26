import type { hc, InferResponseType } from "hono/client";
import type { AppType } from "server/app";

export type ApiClient = ReturnType<typeof hc<AppType>>["api"];

type Body<T, Status extends 200 | 201 = 200> = InferResponseType<T, Status>;

export type AuthUser = Body<ApiClient["me"]["$get"]>["user"];

export type SignInProvider = Body<ApiClient["sign-in-options"]["$get"]>["providers"][number];

export type Identity = Body<ApiClient["identities"]["$get"]>["identities"][number];
export type IdentityStatus = Identity["status"];

export type Domain = Body<ApiClient["domains"]["$get"]>["domains"][number];
export type DomainStatus = Domain["status"];
export type VerificationRecord = Body<ApiClient["domains"]["$post"], 201>["verification"];

export type MessageSummary = Body<ApiClient["messages"]["$get"]>["messages"][number];
export type MessageContent = Body<ApiClient["messages"][":messageId"]["$get"]>["content"];

export type ApiKey = Body<ApiClient["api-keys"]["$get"]>["apiKeys"][number];

export type ConnectedApp = Body<ApiClient["connected-apps"]["$get"]>["connectedApps"][number];

export type Account = Body<ApiClient["operator"]["accounts"]["$get"]>["accounts"][number];

export type Destination = Body<ApiClient["destinations"]["$get"]>["destinations"][number];
export type IdentityDestinationOption = Body<
  ApiClient["identities"][":identityId"]["destinations"]["$get"]
>["destinations"][number];

export type NotificationAttempt = Body<
  ApiClient["notification-attempts"]["$get"]
>["attempts"][number];
export type NotificationAttemptStatus = NotificationAttempt["status"];
export type NotificationFailureCode = NonNullable<NotificationAttempt["errorCode"]>;

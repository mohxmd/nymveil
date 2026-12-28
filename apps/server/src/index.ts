import { env, waitUntil } from "cloudflare:workers";
import { initLogger } from "evlog";

import { createAuth, socialProviders } from "@nymveil/auth";
import { createMcpTokenReader } from "@nymveil/auth/mcp";
import { createDb } from "@nymveil/db";
import {
  createCloudflarePersonalSender,
  createCloudflareSender,
  createEmails,
} from "@nymveil/email";
import { safeFetch } from "@nymveil/notifications";

import { createApp } from "./app";
import { createCloudflareEmailHandler, createInboundPipeline, createTestNotifier } from "./inbound";
import { createScheduledCleanupHandler } from "./jobs/cleanup";
import { createCloudflareTxtResolver } from "./lib/dns";
import { parseLimit } from "./lib/limits";
import { mcpAddress } from "./mcp";
import { createAccountDeletion } from "./modules/account/deletion";
import { createAccountEmails } from "./modules/account/emails";
import { parseSocialProviders } from "./modules/account/social";
import { createApiKeyService } from "./modules/api-key/service";
import { createConnectedAppService } from "./modules/connected-app/service";
import { createDestinationCredentialStore } from "./modules/destination/credentials";
import { createDestinationService } from "./modules/destination/service";
import { createMailRouting } from "./modules/domain/cloudflare";
import { createDomainService } from "./modules/domain/service";
import { parseHostnames, parseSharedDomainPolicy } from "./modules/domain/shared";
import { createIdentityService } from "./modules/identity/service";
import { createReplyService } from "./modules/message/reply";
import { createMessageService } from "./modules/message/service";
import { createNotificationService } from "./modules/notification/service";
import { createOperatorService } from "./modules/operator/service";
import { createOperatorSetup } from "./modules/operator/setup";
import { createUsageService } from "./modules/usage/service";
import { createDeliveryReports } from "./outbound/delivery-reports";
import { createDeliveryQueueHandler } from "./outbound/queue-handler";

// Values and bindings are validated before deploy by varlock and Alchemy (packages/infra).
initLogger({ env: { service: "nymveil-server" } });

const db = createDb(env.DB);
const emails = env.EMAIL_FROM
  ? createEmails(createCloudflareSender(env.EMAIL, env.EMAIL_FROM))
  : undefined;
const social = parseSocialProviders(env);
// With only one of the keys, nobody could sign up.
const captchaEnabled = Boolean(env.TURNSTILE_SITE_KEY && env.TURNSTILE_SECRET_KEY);
const operatorSetup = createOperatorSetup(db, {
  openSignUp: env.OPEN_SIGNUP === "true",
  setupCode: env.SETUP_CODE,
});
const mcpResource = mcpAddress(env.CORS_ORIGIN);
const auth = createAuth({
  db,
  secret: env.BETTER_AUTH_SECRET,
  webOrigin: env.CORS_ORIGIN,
  social,
  mcp: {
    resource: mcpResource,
    fetchClientMetadata: (url, init) => safeFetch(String(url), init),
  },
  decideSignUp: operatorSetup.decideSignUp,
  turnstileSecretKey: captchaEnabled ? env.TURNSTILE_SECRET_KEY : undefined,
  emails: emails && createAccountEmails(db, emails),
  runInBackground: waitUntil,
  beforeDeleteUser: createAccountDeletion({ db, messageBucket: env.MESSAGES }),
});
const destinationCredentials = createDestinationCredentialStore(db, env.DESTINATION_ENCRYPTION_KEY);
const sharedDomains = parseSharedDomainPolicy(env);
const maxInboundPerDay = parseLimit("MAX_INBOUND_PER_DAY", env.MAX_INBOUND_PER_DAY);
const maxStorageMb = parseLimit("MAX_STORAGE_MB", env.MAX_STORAGE_MB);
const maxStorageBytes = maxStorageMb && maxStorageMb * 1024 * 1024;

const inboundEmail = createInboundPipeline({
  db,
  credentials: destinationCredentials,
  messageBucket: env.MESSAGES,
  messageEncryptionKey: env.MESSAGE_ENCRYPTION_KEY,
  maxInboundPerDay,
  maxStorageBytes,
  sharedDomains,
});

const messages = createMessageService(db, {
  bucket: env.MESSAGES,
  encryptionKey: env.MESSAGE_ENCRYPTION_KEY,
});

const app = createApp({
  auth,
  signInProviders: socialProviders.filter((provider) => social[provider]),
  emailEnabled: Boolean(emails),
  captchaSiteKey: captchaEnabled ? env.TURNSTILE_SITE_KEY : null,
  siteUrl: env.PUBLIC_SITE_URL || null,
  corsOrigin: env.CORS_ORIGIN,

  apiRateLimiter: env.API_RATE_LIMITER,
  authRateLimiter: env.AUTH_RATE_LIMITER,
  identityCreationRateLimiter: env.IDENTITY_CREATION_RATE_LIMITER,
  destinationTestRateLimiter: env.DESTINATION_TEST_RATE_LIMITER,
  remoteImagesRateLimiter: env.REMOTE_IMAGES_RATE_LIMITER,

  inboundEmail,
  apiKeys: createApiKeyService(db),
  connectedApps: createConnectedAppService(db, {
    readToken: createMcpTokenReader(auth, mcpResource),
  }),
  identities: createIdentityService(db, { sharedDomains }),
  domains: createDomainService(db, {
    resolveTxt: createCloudflareTxtResolver(),
    routeMail: createMailRouting({
      accountId: env.ALCHEMY_CLOUDFLARE_ACCOUNT_ID,
      workerName: env.ALCHEMY_WORKER_NAME,
    }),
    messageBucket: env.MESSAGES,
    sharedDomains,
  }),
  destinations: createDestinationService(db, {
    credentials: destinationCredentials,
    sendTest: createTestNotifier(destinationCredentials),
  }),
  messages,
  replies: createReplyService(db, {
    messages,
    bucket: env.MESSAGES,
    encryptionKey: env.MESSAGE_ENCRYPTION_KEY,
    sendEmail: createCloudflarePersonalSender(env.EMAIL),
    sendingDomains: parseHostnames(env.SENDING_DOMAINS),
    accountCanSend: (user) =>
      user.isOperator || (env.EVERYONE_CAN_SEND === "true" && user.emailVerified),
    limits: {
      maxPerDay: parseLimit("MAX_OUTBOUND_PER_DAY", env.MAX_OUTBOUND_PER_DAY),
      maxSharedPerDay: parseLimit("SHARED_MAX_OUTBOUND_PER_DAY", env.SHARED_MAX_OUTBOUND_PER_DAY),
    },
    sharedDomains,
  }),
  notifications: createNotificationService(db),
  usage: createUsageService(db, { maxInboundPerDay, maxStorageBytes, sharedDomains }),
  operator: createOperatorService(db),
  operatorSetup,
});

const email = createCloudflareEmailHandler(inboundEmail);
const queue = createDeliveryQueueHandler(createDeliveryReports(db));
const scheduled = createScheduledCleanupHandler({ db, messageBucket: env.MESSAGES });

export default {
  fetch: app.fetch,
  scheduled,
  email,
  queue,
};

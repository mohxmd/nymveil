import { proxyToApi } from "#lib/server/api/proxy.ts";

// Served here so an app and the page where its user signs in share one address.
export { proxyToApi as DELETE, proxyToApi as GET, proxyToApi as OPTIONS, proxyToApi as POST };

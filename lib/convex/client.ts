import { ConvexReactClient } from "convex/react";

// Initialize the Convex client for browser-side operations
const convexUrl = process.env.NEXT_PUBLIC_CONVEX_URL;

if (!convexUrl) {
  throw new Error(
    "NEXT_PUBLIC_CONVEX_URL environment variable is not set. " +
    "Please run 'npx convex dev' to set up your Convex project."
  );
}

import { getStoredToken } from "../auth/convex-auth";

export const convex = new ConvexReactClient(convexUrl);

const originalQuery = convex.query.bind(convex);
const originalMutation = convex.mutation.bind(convex);

convex.query = (async (apiQuery: any, args: any = {}) => {
  const token = getStoredToken() || undefined;
  try {
    return await originalQuery(apiQuery, { ...args, ...(token ? { token } : {}) });
  } catch (err: any) {
    if (err.message?.includes("Object contains extra field token") || err.message?.includes("not in the validator") || err.message?.includes("ArgumentValidationError")) {
      return await originalQuery(apiQuery, args);
    }
    throw err;
  }
}) as any;

convex.mutation = (async (apiMutation: any, args: any = {}) => {
  const token = getStoredToken() || undefined;
  try {
    return await originalMutation(apiMutation, { ...args, ...(token ? { token } : {}) });
  } catch (err: any) {
    if (err.message?.includes("Object contains extra field token") || err.message?.includes("not in the validator") || err.message?.includes("ArgumentValidationError")) {
      return await originalMutation(apiMutation, args);
    }
    throw err;
  }
}) as any;

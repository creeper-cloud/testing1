import { useMutation as useConvexMutation, useQuery as useConvexQuery } from "convex/react";
import { getStoredToken } from "@/lib/auth/convex-auth";

/**
 * useSecureMutation
 * 
 * Automatically injects the user's auth token into the mutation arguments.
 */
export function useSecureMutation(mutationReference: any) {
  const baseMutate = useConvexMutation(mutationReference);
  
  return async (args: any = {}) => {
    const token = getStoredToken() || "";
    return baseMutate({ ...args, token });
  };
}

/**
 * useSecureQuery
 * 
 * Automatically injects the user's auth token into the query arguments.
 * Allows "skip" logic natively.
 */
export function useSecureQuery(queryReference: any, args: any = "skip") {
  const token = typeof window !== "undefined" ? getStoredToken() || undefined : undefined;
  
  if (args === "skip" || !token) {
     return useConvexQuery(queryReference, args === "skip" ? "skip" : { ...args, token });
  }
  return useConvexQuery(queryReference, { ...args, token });
}

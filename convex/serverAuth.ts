import { mutation, query, MutationCtx, QueryCtx } from "./_generated/server";
import { v, PropertyValidators, ObjectType } from "convex/values";
import { verifyTokenHelper } from "./mutations/auth";

export function secureMutation<Args extends PropertyValidators, Output>(
  handlerOpts: {
    args: Args;
    handler: (ctx: MutationCtx, args: ObjectType<Args>, user: any) => Promise<Output> | Output;
  }
) {
  return mutation({
    args: {
      ...handlerOpts.args,
      token: v.optional(v.string())
    },
    handler: async (ctx, args: any): Promise<Output> => {
      const { token, ...realArgs } = args;
      if (!token) throw new Error("Authentication required");
      
      const sessionResult = await verifyTokenHelper(ctx, token);
      if (!sessionResult || !sessionResult.user) {
         throw new Error("Invalid or expired session");
      }
      
      return await handlerOpts.handler(ctx, realArgs as ObjectType<Args>, sessionResult.user);
    }
  });
}

export function secureQuery<Args extends PropertyValidators, Output>(
  handlerOpts: {
    args: Args;
    handler: (ctx: QueryCtx, args: ObjectType<Args>, user: any) => Promise<Output> | Output;
  }
) {
  return query({
    args: { ...handlerOpts.args, token: v.optional(v.string()) },
    handler: async (ctx, args: any) => {
      const { token, ...realArgs } = args;
      if (!token) throw new Error("Authentication required");
      
      const sessionResult = await verifyTokenHelper(ctx, token);
      if (!sessionResult || !sessionResult.user) {
         throw new Error("Invalid or expired session");
      }
      
      return handlerOpts.handler(ctx, realArgs as ObjectType<Args>, sessionResult.user);
    }
  });
}

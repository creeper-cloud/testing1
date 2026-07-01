import { query } from "../_generated/server";
import { secureMutation, secureQuery } from "../serverAuth";
import { v } from "convex/values";

/**
 * User Queries
 * 
 * All database read operations related to user management.
 */

// Get user by ID
export const getUserById = secureQuery({
  args: { token: v.optional(v.any()), id: v.id("users") },
  handler: async (ctx, args) => {
    const user = await ctx.db.get(args.id);
    if (!user) return null;

    // Exclude sensitive data
    const { password, ...safeUser } = user;
    return safeUser;
  },
});

// Get user by email
export const getUserByEmail = query({
  args: { token: v.optional(v.any()), email: v.string() },
  handler: async (ctx, args) => {
    const users = await ctx.db
      .query("users")
      .withIndex("by_email", (q) => q.eq("email", args.email))
      .collect();

    if (!users[0]) return null;

    const { password, ...safeUser } = users[0];
    return safeUser;
  },
});

// Get all users with role
export const getUsers = secureQuery({
  args: { token: v.optional(v.any()), role: v.optional(v.string()), limit: v.optional(v.number()) },
  handler: async (ctx, args) => {
    let query = ctx.db.query("users");

    if (args.role) {
      query = query.filter((q) => q.eq(q.field("role"), args.role));
    }

    const users = await query.take(args.limit || 100);

    // Remove passwords
    return users.map(({ password, ...user }: any) => user);
  },
});


// Get seller count
export const getSellerCount = query({
  args: { token: v.optional(v.any()),},
  handler: async (ctx) => {
    const sellers = await ctx.db
      .query("users")
      .filter((q) => q.eq(q.field("role"), "seller"))
      .collect();

    return sellers.length;
  },
});

// Get viewer count
export const getViewerCount = query({
  args: { token: v.optional(v.any()),},
  handler: async (ctx) => {
    const viewers = await ctx.db
      .query("users")
      .filter((q) => q.eq(q.field("role"), "viewer"))
      .collect();

    return viewers.length;
  },
});

// Get user statistics
export const getUserStats = query({
  args: { token: v.optional(v.any()),},
  handler: async (ctx) => {
    const users = await ctx.db.query("users").collect();

    return {
      totalUsers: users.length,
      admins: users.filter((u) => u.role === "admin").length,
      sellers: users.filter((u) => u.role === "seller").length,
      viewers: users.filter((u) => u.role === "viewer").length,
    };
  },
});


// Search users by name or email
export const searchUsers = query({
  args: { token: v.optional(v.any()), search: v.string() },
  handler: async (ctx, args) => {
    const users = await ctx.db.query("users").collect();
    const searchLower = args.search.toLowerCase();

    return users
      .filter(
        (u) =>
          u.name.toLowerCase().includes(searchLower) ||
          u.email.toLowerCase().includes(searchLower)
      )
      .map(({ password, ...user }) => user);
  },
});

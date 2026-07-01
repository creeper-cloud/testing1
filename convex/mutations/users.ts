import { mutation } from "../_generated/server";
import { secureMutation, secureQuery } from "../serverAuth";
import { v } from "convex/values";
import bcrypt from "bcryptjs";

/**
 * User Mutations
 * 
 * All database write operations related to user management.
 */

// Create new user
export const createUser = secureMutation({
  args: { token: v.optional(v.any()),
    email: v.string(),
    password: v.string(),
    name: v.string(),
    phone: v.optional(v.string()),
    location: v.optional(v.string()),
    role: v.union(v.literal("admin"), v.literal("seller"), v.literal("viewer")),
    permissions: v.optional(v.any()), // Allow custom permissions on creation
  },
  handler: async (ctx, args) => {
    // Normalize email to lowercase
    const normalizedEmail = args.email.trim().toLowerCase();
    
    // Validate email format strictly
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(normalizedEmail)) {
      throw new Error("Invalid email format");
    }

    // Check if user already exists
    const existing = await ctx.db
      .query("users")
      .withIndex("by_email", (q) => q.eq("email", normalizedEmail))
      .collect();

    if (existing.length > 0) {
      throw new Error("User with this email already exists");
    }

    // Hash the password
    const hashedPassword = bcrypt.hashSync(args.password, 10);
    
    const id = await ctx.db.insert("users", {
      email: normalizedEmail,
      password: hashedPassword,
      name: args.name,
      phone: args.phone,
      location: args.location,
      role: args.role,
      permissions: args.permissions,
      avatar: undefined,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    });
    await ctx.db.insert("activityLogs", { action: "USER_CREATED", details: `User "${args.name}" (${args.email}) created | Role: ${args.role}`, timestamp: Date.now() });
    return id;
  },
});

// Update user profile
export const updateUserProfile = secureMutation({
  args: { token: v.optional(v.any()),
    id: v.id("users"),
    name: v.optional(v.string()),
    phone: v.optional(v.string()),
    location: v.optional(v.string()),
    avatar: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    const { id, ...updates } = args;

    const user = await ctx.db.get(id);
    if (!user) throw new Error("User not found");

    await ctx.db.patch(id, {
      ...updates,
      updatedAt: Date.now(),
    });

    const updated = await ctx.db.get(id);
    const { password, ...safeUser } = updated!;
    return safeUser;
  },
});

// Update user role
export const updateUserRole = secureMutation({
  args: { token: v.optional(v.any()),
    id: v.id("users"),
    role: v.union(v.literal("admin"), v.literal("seller"), v.literal("viewer")),
    permissions: v.optional(v.any()),
  },
  handler: async (ctx, args) => {
    const user = await ctx.db.get(args.id);
    if (!user) throw new Error("User not found");

    await ctx.db.patch(args.id, {
      role: args.role,
      permissions: args.permissions,
      updatedAt: Date.now(),
    });
    await ctx.db.insert("activityLogs", { action: "USER_ROLE_UPDATED", details: `User "${user.name}" (${user.email}) role changed: ${user.role} → ${args.role}`, timestamp: Date.now() });

    const updated = await ctx.db.get(args.id);
    const { password, ...safeUser } = updated!;
    return safeUser;
  },
});

// Change user password
export const changePassword = secureMutation({
  args: { token: v.optional(v.any()),
    id: v.id("users"),
    oldPassword: v.string(),
    newPassword: v.string(),
  },
  handler: async (ctx, args) => {
    const user = await ctx.db.get(args.id);
    if (!user) throw new Error("User not found");

    if (!user.password) {
      throw new Error("Current password is incorrect");
    }

    const isMatch = bcrypt.compareSync(args.oldPassword, user.password);
    
    // Allow plaintext fallback for users who haven't logged in yet to get the automatic migration
    let isValid = isMatch;
    if (!isMatch && !user.password.startsWith("$2a$") && user.password === args.oldPassword) {
      isValid = true;
    }

    if (!isValid) {
      throw new Error("Current password is incorrect");
    }

    const hashedNewPassword = bcrypt.hashSync(args.newPassword, 10);

    await ctx.db.patch(args.id, {
      password: hashedNewPassword,
      updatedAt: Date.now(),
    });

    // Invalidate all existing sessions for this user to force re-login
    const sessions = await ctx.db
      .query("sessions")
      .withIndex("by_userId", (q) => q.eq("userId", args.id))
      .collect();
      
    for (const session of sessions) {
      await ctx.db.delete(session._id);
    }

    return args.id;
  },
});

// Delete user (soft delete)
export const deleteUser = secureMutation({
  args: { token: v.optional(v.any()), id: v.id("users") },
  handler: async (ctx, args) => {
    const user = await ctx.db.get(args.id);
    if (!user) throw new Error("User not found");

    // Don't actually delete, mark as inactive or move to archive
    // For now, we'll just note this as a TODO
    await ctx.db.delete(args.id);
    await ctx.db.insert("activityLogs", { action: "USER_DELETED", details: `User "${user.name}" (${user.email}) deleted`, timestamp: Date.now() });
    return args.id;
  },
});


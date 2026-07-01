import { mutation, query, internalMutation } from "../_generated/server";
import { v } from "convex/values";
import bcrypt from "bcryptjs";

/**
 * Authentication Mutations
 * 
 * All authentication-related operations for login, signup, and session management.
 */

// Sign up new user
export const signup = internalMutation({
  args: { token: v.optional(v.any()),  
    email: v.string(),
    password: v.string(),
    name: v.string(),
    phone: v.optional(v.string()),
    location: v.optional(v.string()),
    role: v.optional(v.union(v.literal("admin"), v.literal("seller"), v.literal("viewer"))),
    permissions: v.optional(v.any()),
    
  },
  handler: async (ctx, args) => {
    // Normalize email
    const normalizedEmail = args.email.trim().toLowerCase();
    
    // Validate email format strictly
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(normalizedEmail)) {
      throw new Error("Invalid email format");
    }

    if (args.password.length < 6) {
      throw new Error("Password must be at least 6 characters");
    }

    // Check if user already exists
    const existing = await ctx.db
      .query("users")
      .withIndex("by_email", (q) => q.eq("email", normalizedEmail))
      .collect();

    // Fallback: check all users case-insensitively just in case
    const allUsersCaseInsensitive = existing.length === 0 
      ? (await ctx.db.query("users").collect()).filter(u => u.email.toLowerCase() === normalizedEmail)
      : [];

    if (existing.length > 0 || allUsersCaseInsensitive.length > 0) {
      throw new Error("An account with this email already exists");
    }

    if (args.phone) {
      // Check if user already exists by phone
      const existingPhone = await ctx.db
        .query("users")
        .withIndex("by_phone", (q) => q.eq("phone", args.phone))
        .collect();

      if (existingPhone.length > 0) {
        throw new Error("An account with this phone number already exists");
      }
    }

    // Auto-promote first user to admin
    const allUsers = await ctx.db.query("users").collect();
    const assignedRole = allUsers.length === 0 ? "admin" : (args.role || "viewer");

    // Create user
    const hashedPassword = bcrypt.hashSync(args.password, 10);
    const userId = await ctx.db.insert("users", {
      email: normalizedEmail,
      password: hashedPassword,
      name: args.name,
      phone: args.phone,
      location: args.location,
      role: assignedRole,
      permissions: args.permissions,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    });

    // Create session token
    const token = generateToken();
    const expiresAt = Date.now() + 24 * 60 * 60 * 1000; // 24 hours

    await ctx.db.insert("sessions", {
      userId,
      token,
      expiresAt,
      createdAt: Date.now(),
    });

    await ctx.db.insert("activityLogs", { action: "USER_SIGNUP", details: `User account created: ${args.email} | Name: ${args.name} | Role: ${assignedRole}${args.phone ? " | Phone: " + args.phone : ""}`, timestamp: Date.now() });

    return {
      userId,
      token,
      expiresAt,
      user: {
        id: userId,
        email: normalizedEmail,
        name: args.name,
        phone: args.phone,
        location: args.location,
        role: assignedRole,
        permissions: args.permissions,
        createdAt: Date.now(),
        updatedAt: Date.now()
      },
    };
  },
});

// Seed admin account (creates or upgrades existing user to admin)
export const seedAdmin = internalMutation({
  args: { token: v.optional(v.any()),  
    email: v.string(),
    password: v.string(),
    name: v.string(),
  },
  handler: async (ctx, args) => {
    const normalizedEmail = args.email.trim().toLowerCase();
    
    // Check if user already exists
    let existing = await ctx.db
      .query("users")
      .withIndex("by_email", (q) => q.eq("email", normalizedEmail))
      .collect();

    if (existing.length === 0) {
      const allUsers = await ctx.db.query("users").collect();
      const caseMatch = allUsers.find(u => u.email.toLowerCase() === normalizedEmail);
      if (caseMatch) existing = [caseMatch];
    }

    let userId;
    if (existing.length > 0) {
      // Upgrade existing user to admin
      const hashedPassword = bcrypt.hashSync(args.password, 10);
      userId = existing[0]._id;
      await ctx.db.patch(userId, {
        role: "admin",
        name: args.name,
        password: hashedPassword,
        updatedAt: Date.now(),
      });
    } else {
      // Create new admin user
      const hashedPassword = bcrypt.hashSync(args.password, 10);
      userId = await ctx.db.insert("users", {
        email: normalizedEmail,
        password: hashedPassword,
        name: args.name,
        role: "admin",
        createdAt: Date.now(),
        updatedAt: Date.now(),
      });
    }

    // Create session token
    const token = generateToken();
    const expiresAt = Date.now() + 24 * 60 * 60 * 1000; // 24 hours

    await ctx.db.insert("sessions", {
      userId,
      token,
      expiresAt,
      createdAt: Date.now(),
    });

    return {
      userId,
      token,
      expiresAt,
      user: {
        id: userId,
        email: existing.length > 0 ? existing[0].email : normalizedEmail,
        name: args.name,
        role: "admin" as const,
        permissions: (existing[0] as any)?.permissions || {},
        createdAt: Date.now(),
        updatedAt: Date.now(),
      },
    };
  },
});

// Login user
export const login = mutation({
  args: { token: v.optional(v.any()),  
    identifier: v.string(),
    password: v.string(),
    
  },
  handler: async (ctx, args) => {
    // Find user by email or phone
    const isEmail = args.identifier.includes("@");
    
    let users = [];
    if (isEmail) {
      const emailQuery = args.identifier.trim();
      const lowerEmail = emailQuery.toLowerCase();
      
      // 1. Try exact match
      users = await ctx.db
        .query("users")
        .withIndex("by_email", (q) => q.eq("email", emailQuery))
        .collect();
        
      // 2. Try normalized match
      if (users.length === 0 && emailQuery !== lowerEmail) {
        users = await ctx.db
          .query("users")
          .withIndex("by_email", (q) => q.eq("email", lowerEmail))
          .collect();
      }
      
      // 3. Try case-insensitive scan (for legacy accounts)
      if (users.length === 0) {
        const allUsers = await ctx.db.query("users").collect();
        users = allUsers.filter(u => u.email.toLowerCase() === lowerEmail);
      }
    } else {
      users = await ctx.db
        .query("users")
        .withIndex("by_phone", (q) => q.eq("phone", args.identifier))
        .collect();
    }

    if (users.length === 0) {
      throw new Error("Invalid credentials");
    }

    const user = users[0];
    const failedLoginAttempts = user.failedLoginAttempts || 0;
    const lockedUntil = user.lockedUntil || 0;

    // Check if account is locally banned
    if (Date.now() < lockedUntil) {
      const remainingMinutes = Math.ceil((lockedUntil - Date.now()) / 60000);
      throw new Error(`Account locked due to too many failed attempts. Try again in ${remainingMinutes} minutes.`);
    }

    if (!user.password) {
      throw new Error("Invalid credentials");
    }

    const isMatch = bcrypt.compareSync(args.password, user.password);
    
    // Transparently upgrade plaintext passwords
    let isValid = isMatch;
    if (!isMatch && !user.password.startsWith("$2a$") && user.password === args.password) {
      isValid = true;
      const newHash = bcrypt.hashSync(args.password, 10);
      await ctx.db.patch(user._id, { password: newHash });
    }

    if (!isValid) {
      const newAttempts = failedLoginAttempts + 1;
      const patchData: any = { failedLoginAttempts: newAttempts };
      
      if (newAttempts >= 5) {
        // Lock out for 15 minutes
        patchData.lockedUntil = Date.now() + 15 * 60 * 1000;
        await ctx.db.insert("activityLogs", { action: "ACCOUNT_LOCKED", details: `Account temporarily locked due to brute-force attempts: ${user.email}`, timestamp: Date.now() });
      }
      
      await ctx.db.patch(user._id, patchData);
      
      if (newAttempts >= 5) {
        throw new Error("Account locked due to too many failed attempts. Try again in 15 minutes.");
      }
      
      throw new Error("Invalid credentials");
    }

    // Reset failed attempts on a fully successful login
    await ctx.db.patch(user._id, { failedLoginAttempts: 0, lockedUntil: 0 });

    // Create session token
    const token = generateToken();
    const expiresAt = Date.now() + 24 * 60 * 60 * 1000; // 24 hours

    await ctx.db.insert("sessions", {
      userId: user._id,
      token,
      expiresAt,
      createdAt: Date.now(),
    });
    await ctx.db.insert("activityLogs", { action: "USER_LOGIN", details: `User logged in: ${user.email} | Role: ${user.role}`, timestamp: Date.now() });

    const { password, ...safeUser } = user;
    return {
      userId: user._id,
      token,
      expiresAt,
      user: { ...safeUser, id: user._id, permissions: user.permissions },
    };
  },
});

// Logout user (invalidate session)
export const logout = mutation({
  args: {
    token: v.string(),
  },
  handler: async (ctx, args) => {
    const sessions = await ctx.db
      .query("sessions")
      .withIndex("by_token", (q) => q.eq("token", args.token))
      .collect();

    if (sessions.length > 0) {
      await ctx.db.delete(sessions[0]._id);
    }

    return true;
  },
});

// Verify session token (external API)
export const verifySession = query({
  args: {
    token: v.string(),
  },
  handler: async (ctx, args) => {
    return await verifyTokenHelper(ctx, args.token);
  },
});

// Internal helper for use in server wrappers
export async function verifyTokenHelper(ctx: any, token: string) {
  const sessions = await ctx.db
    .query("sessions")
    .withIndex("by_token", (q: any) => q.eq("token", token))
    .collect();

  if (sessions.length === 0) {
    return null;
  }

  const session = sessions[0];

  // Check if expired
  if (session.expiresAt < Date.now()) {
    return null;
  }

  // Get user
  const user = await ctx.db.get(session.userId);
  if (!user) return null;

  const { password, ...safeUser } = user;
  return {
    session,
    user: { ...safeUser, id: user._id, permissions: user.permissions },
  };
}

// Refresh session token
export const refreshSession = mutation({
  args: { token: v.optional(v.any()),  
  },
  handler: async (ctx, args) => {
    const sessions = await ctx.db
      .query("sessions")
      .withIndex("by_token", (q) => q.eq("token", args.token))
      .collect();

    if (sessions.length === 0) {
      throw new Error("Session not found");
    }

    const session = sessions[0];

    // Check if expired
    if (session.expiresAt < Date.now()) {
      await ctx.db.delete(session._id);
      throw new Error("Session expired");
    }

    // Create new token
    const newToken = generateToken();
    const newExpiresAt = Date.now() + 24 * 60 * 60 * 1000; // 24 hours

    await ctx.db.delete(session._id);

    const newSessionId = await ctx.db.insert("sessions", {
      userId: session.userId,
      token: newToken,
      expiresAt: newExpiresAt,
      createdAt: Date.now(),
    });

    return {
      token: newToken,
      expiresAt: newExpiresAt,
    };
  },
});

// Clean expired sessions
export const cleanExpiredSessions = internalMutation({
  args: { token: v.optional(v.any()),  },
  handler: async (ctx) => {
    const expiredSessions = await ctx.db
      .query("sessions")
      .filter((q) => q.lt(q.field("expiresAt"), Date.now()))
      .collect();

    for (const session of expiredSessions) {
      await ctx.db.delete(session._id);
    }
    return expiredSessions.length;
  },
});

// Helper function to generate random token
function generateToken(): string {
  return crypto.randomUUID();
}

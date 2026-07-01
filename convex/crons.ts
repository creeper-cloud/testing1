import { cronJobs } from "convex/server";
import { internal } from "./_generated/api";

const crons = cronJobs();

// Flush activity logs to GitHub every 5 minutes
crons.interval(
  "flush activity logs to GitHub",
  { minutes: 5 },
  internal.actions.activityLogger.flushLogs,
);

// Clean up expired auth sessions every day
crons.interval(
  "clean expired sessions",
  { hours: 24 },
  internal.mutations.auth.cleanExpiredSessions,
  {},
);

export default crons;

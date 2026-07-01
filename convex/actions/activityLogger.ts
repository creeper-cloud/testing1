"use node";
import { internalAction } from "../_generated/server";
import { internal } from "../_generated/api";
import { Octokit } from "@octokit/rest";

/**
 * flushLogs — Convex Internal Action
 * 
 * Reads all buffered activity logs from the DB,
 * formats them into a daily log file,
 * pushes them to a private GitHub repo via Octokit,
 * then deletes the flushed entries from the DB.
 * 
 * Called every 5 minutes by the cron job.
 */
export const flushLogs = internalAction({
  args: {},
  handler: async (ctx) => {
    // 1. Read all buffered logs
    const logs: any[] = await ctx.runQuery(internal.queries.activityLogs.getBufferedLogs, {});

    if (!logs || logs.length === 0) {
      return { flushed: 0 };
    }

    // 2. Env vars
    const token = process.env.GITHUB_TOKEN;
    const owner = process.env.GITHUB_OWNER;
    const repo = process.env.GITHUB_REPO;

    if (!token || !owner || !repo) {
      console.error("[ActivityLogger] Missing GitHub env vars (GITHUB_TOKEN, GITHUB_OWNER, GITHUB_REPO)");
      return { flushed: 0, error: "Missing GitHub env vars" };
    }

    // 3. Group logs by date
    const logsByDate: Record<string, { lines: string[]; ids: string[] }> = {};

    for (const log of logs) {
      const d = new Date(log.timestamp);
      const dateKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
      const timeStr = `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}:${String(d.getSeconds()).padStart(2, "0")}`;

      const userPart = log.userId ? ` | By: ${log.userId}` : "";
      const line = `[${timeStr}] ${log.action} | ${log.details}${userPart}`;

      if (!logsByDate[dateKey]) {
        logsByDate[dateKey] = { lines: [], ids: [] };
      }
      logsByDate[dateKey].lines.push(line);
      logsByDate[dateKey].ids.push(log._id);
    }

    // 4. Push to GitHub
    const octokit = new Octokit({ auth: token });
    const allFlushedIds: string[] = [];

    for (const [dateKey, data] of Object.entries(logsByDate)) {
      const filePath = `logs/${dateKey}.txt`;
      const newContent = data.lines.join("\n") + "\n";

      try {
        // Try to get existing file
        let existingContent = "";
        let sha: string | undefined;

        try {
          const { data: fileData } = await octokit.repos.getContent({
            owner,
            repo,
            path: filePath,
          });

          if ("content" in fileData && fileData.type === "file") {
            existingContent = Buffer.from(fileData.content, "base64").toString("utf-8");
            sha = fileData.sha;
          }
        } catch (e: any) {
          if (e.status !== 404) {
            throw e; // Re-throw non-404 errors
          }
          // 404 = file doesn't exist yet, we'll create it
        }

        // Create or update the file
        const finalContent = existingContent + newContent;

        await octokit.repos.createOrUpdateFileContents({
          owner,
          repo,
          path: filePath,
          message: `📋 Activity logs for ${dateKey} (${data.lines.length} entries)`,
          content: Buffer.from(finalContent).toString("base64"),
          sha,
        });

        allFlushedIds.push(...data.ids);
      } catch (e: any) {
        console.error(`[ActivityLogger] Failed to push logs for ${dateKey}:`, e.message);
      }
    }

    // 5. Delete flushed logs from DB
    if (allFlushedIds.length > 0) {
      await ctx.runMutation(internal.mutations.activityLog.clearFlushedLogs, {
        logIds: allFlushedIds as any,
      });
    }

    return { flushed: allFlushedIds.length };
  },
});

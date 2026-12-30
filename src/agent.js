import { fileURLToPath } from "node:url";
import { createSdkMcpServer, query, tool } from "@anthropic-ai/claude-agent-sdk";
import { z } from "zod";
import { getAccounts } from "./accounts.js";

const text = (value) => ({ content: [{ type: "text", text: value }] });

/**
 * One request. `proposeChange({ action, input, summary })` shows the change to a person.
 * Pass the last run's sessionId to continue a conversation.
 */
export async function runAgent({ prompt, sessionId, proposeChange }) {
  const tools = createSdkMcpServer({
    name: "app",
    tools: [
      tool("list_accounts", "Read every account: owner, stage, seats, last contact date.", {}, async () =>
        text(JSON.stringify(await getAccounts())),
      ),
      tool(
        "propose_stage_change",
        "Ask a person to approve changing an account's stage. This does not change anything itself.",
        { account: z.string(), stage: z.enum(["Trial", "Customer", "Churned"]) },
        async (input) => {
          if (!Object.hasOwn(await getAccounts(), input.account)) return text(`No account named ${input.account}.`);
          await proposeChange({ action: "setStage", input, summary: `Change ${input.account} to ${input.stage}` });
          return text("Sent for approval. It has not happened yet.");
        },
      ),
    ],
  });

  // Only these reach the agent process, so it never holds the Slack tokens.
  const { PATH, HOME, ANTHROPIC_API_KEY } = process.env;

  let result;
  for await (const message of query({
    prompt,
    options: {
      model: process.env.MODEL ?? "claude-opus-5-6",
      cwd: fileURLToPath(new URL("../agent", import.meta.url)),
      settingSources: ["project"], // loads agent/CLAUDE.md and agent/.claude/skills
      skills: "all",
      tools: ["Skill"], // no shell, no file access, no web
      mcpServers: { app: tools },
      strictMcpConfig: true,
      allowedTools: ["mcp__app__*"],
      permissionMode: "dontAsk",
      maxTurns: 15,
      maxBudgetUsd: Number(process.env.MAX_USD_PER_REQUEST ?? 0.5),
      env: { PATH, HOME, ...(ANTHROPIC_API_KEY && { ANTHROPIC_API_KEY }) },
      resume: sessionId,
    },
  })) {
    if (message.type === "result") result = message;
  }
  if (result?.subtype !== "success" || result.is_error) {
    throw new Error(`Agent stopped: ${result?.result ?? result?.subtype ?? "no result"}`);
  }
  return { reply: result.result, sessionId: result.session_id };
}

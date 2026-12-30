import bolt from "@slack/bolt";
import { setStage } from "./accounts.js";
import { runAgent } from "./agent.js";
import { createApprovals } from "./approvals.js";

const app = new bolt.App({
  token: process.env.SLACK_BOT_TOKEN,
  appToken: process.env.SLACK_APP_TOKEN,
  socketMode: true, // no public URL needed
});
const approvals = createApprovals({
  approvers: (process.env.APPROVERS ?? "").split(",").map((id) => id.trim()),
  actions: { setStage },
});

const sessions = new Map(); // Slack thread -> Claude session, so a thread keeps its context
const queues = new Map(); // Slack thread -> last request, so two messages never share a session at once

const button = (label, id, value, style) => ({
  type: "button",
  text: { type: "plain_text", text: label },
  action_id: id,
  value,
  style,
});

async function answer({ event, client }) {
  const thread = { channel: event.channel, thread_ts: event.thread_ts ?? event.ts };
  const key = `${thread.channel}:${thread.thread_ts}`;
  const status = await client.chat.postMessage({ ...thread, text: "Working on it..." });
  try {
    const { reply, sessionId } = await runAgent({
      prompt: event.text.replace(/<@[A-Z0-9]+>/g, "").trim(),
      sessionId: sessions.get(key),
      proposeChange: async ({ action, input, summary }) => {
        const id = approvals.propose(action, input);
        await client.chat.postMessage({
          ...thread,
          text: summary,
          blocks: [
            { type: "section", text: { type: "plain_text", text: summary } },
            { type: "actions", elements: [button("Approve", "approve", id, "primary"), button("Cancel", "cancel", id, "danger")] },
          ],
        });
      },
    });
    sessions.set(key, sessionId);
    await client.chat.update({ channel: thread.channel, ts: status.ts, markdown_text: reply.slice(0, 12000) });
  } catch (error) {
    console.error(error);
    await client.chat.update({ channel: thread.channel, ts: status.ts, text: "That failed. The error is in the server log." });
  }
}

function enqueue(args) {
  const { event } = args;
  const key = `${event.channel}:${event.thread_ts ?? event.ts}`;
  const next = (queues.get(key) ?? Promise.resolve()).then(() => answer(args)).catch(console.error);
  queues.set(key, next);
  return next.finally(() => queues.get(key) === next && queues.delete(key));
}

app.event("app_mention", enqueue);
app.message(async (args) => {
  const { event } = args;
  if (event.channel_type === "im" && !event.subtype && !event.bot_id) await enqueue(args);
});

app.action(/^(approve|cancel)$/, async ({ ack, action, body, client }) => {
  await ack();
  const where = { channel: body.channel.id, thread_ts: body.message.thread_ts };
  let line;
  try {
    const { status } = await approvals.decide(action.value, body.user.id, action.action_id === "approve");
    if (status === "forbidden") {
      await client.chat.postEphemeral({ ...where, user: body.user.id, text: "You are not on the approver list." });
      return;
    }
    line = {
      done: `Done, approved by <@${body.user.id}>`,
      cancelled: `Cancelled by <@${body.user.id}>`,
      gone: "This request expired. Ask again.",
    }[status];
  } catch (error) {
    console.error(error);
    line = "Approved, but the change failed. The error is in the server log.";
  }
  await client.chat.update({ channel: where.channel, ts: body.message.ts, text: `${body.message.text}\n${line}`, blocks: [] });
});

await app.start();
console.log("Agent is connected to Slack");

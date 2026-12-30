// Try the agent without Slack: npm run ask -- "which accounts are on trial?"
import { runAgent } from "./agent.js";

const { reply } = await runAgent({
  prompt: process.argv.slice(2).join(" "),
  proposeChange: async ({ summary }) => console.log(`[would ask for approval] ${summary}`),
});
console.log(reply);

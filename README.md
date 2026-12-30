# slack-agent-starter

A small Slack agent built on the [Claude Agent SDK](https://github.com/anthropics/claude-agent-sdk-typescript). You mention it, it answers in the thread, and it asks a named person before it changes anything.

The sample agent answers questions about two made-up customer accounts in `data/accounts.json`. Swap that file for your own data.

## How a request runs

1. Someone mentions the bot or sends it a DM.
2. `src/app.js` starts one Claude run and reuses the thread's earlier session.
3. Claude reads your data through the tools in `src/agent.js`. It has no shell, file or web access.
4. To change something, Claude can only propose it. The bot posts the change with Approve and Cancel buttons.
5. When someone on your approver list clicks Approve, `src/approvals.js` runs the change that was shown. Claude is not involved in that step.

## Try it without Slack

You need Node 22 or newer and an [Anthropic API key](https://platform.claude.com).

```bash
npm install
cp .env.example .env    # fill in ANTHROPIC_API_KEY
npm run ask -- "catch me up on Acme before my call"
npm run ask -- "move Acme to Customer"
```

The second one prints the approval it would have asked for and changes nothing.

## Connect it to Slack

1. Open https://api.slack.com/apps, click **Create New App**, choose **From a manifest**, and paste `manifest.yaml`.
2. Under **Basic Information > App-Level Tokens**, generate a token with the `connections:write` scope. Put it in `.env` as `SLACK_APP_TOKEN`.
3. Under **OAuth & Permissions**, install the app to your workspace. Put the bot token in `.env` as `SLACK_BOT_TOKEN`.
4. In Slack, open your profile, click the three dots, and choose **Copy member ID**. Put it in `.env` as `APPROVERS`.
5. Run `npm start`. You should see `Agent is connected to Slack`.
6. Invite the bot to a channel and send `@starter-agent move Acme to Customer`.

## Make it yours

| To change | Edit |
|---|---|
| Tone and standing rules | `agent/CLAUDE.md` |
| How it does one kind of task | a folder in `agent/.claude/skills/`, one per task |
| What it can read | the tools in `src/agent.js` |
| What it can change | add a function to `actions` in `src/app.js` and a matching `propose_` tool in `src/agent.js` |
| Spending cap per request | `MAX_USD_PER_REQUEST` in `.env` |

Start with read-only tools. Add one change at a time, each behind an approval.

## Limits

- Sessions and open approvals live in memory. A restart clears them, and old buttons then say the request expired.
- Run one copy. Slack does not hold messages for the bot while it is offline.
- Anyone who can message the bot can read whatever its tools return.
- In a channel, mention the bot in each message, including replies in a thread.

## Other references

- [slack-samples/bolt-js-starter-agent](https://github.com/slack-samples/bolt-js-starter-agent): Slack's own starter, with streaming replies, a stop button and deploy guides.
- [anthropics/claude-agent-sdk-demos](https://github.com/anthropics/claude-agent-sdk-demos): Anthropic's sample agents.

## License

MIT

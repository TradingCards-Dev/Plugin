# Trading Cards plugin

Trading Cards for Claude and Codex: connect a HubSpot portal, snapshot what you built, turn it into a recipe, and share
or deploy it, all from your assistant. It works alongside HubSpot's own developer tools (the `hs` CLI and HubSpot's
developer MCP server), which are still the place to write and test app code.

Trading Cards is invite-only for now. The plugin uses the same account, portals, snapshots and recipes as
[app.tradingcards.dev](https://app.tradingcards.dev).

## Before you start

- Node 18 or later
- The current HubSpot CLI: `npm install -g @hubspot/cli@latest`
- A Trading Cards invite

## Install

Codex (the app and the CLI share plugins):

```bash
codex plugin marketplace add TradingCards-Dev/Plugin
```

```bash
codex plugin add trading-cards@trading-cards
```

Claude Code (the same commands serve the Code tab of the desktop app):

```bash
claude plugin marketplace add TradingCards-Dev/Plugin
```

```bash
claude plugin install trading-cards@trading-cards
```

Then start a new chat and ask: *Which portals do I have in Trading Cards?* The first time, your browser opens for you to
sign in and click Connect. Claude and Codex on the same computer share that sign-in.

## Build from a Demo Buddy plan

The plugin also connects [Demo Buddy](https://www.demobuddy.app), where the plan for a demo lives: the deal, the audience,
the story and the scenes. Ask: *Build the demo for my Acme plan in my new portal.* The assistant reads the plan, works out
what each scene needs, deploys what the library already has, builds the rest, and writes the HubSpot links back into the
plan. Ask *Check my Acme plan against the portal* before a demo to find anything missing.

Demo Buddy has its own sign-in. Your assistant asks for it the first time. In Codex:

```bash
codex mcp login demo-buddy
```

## Update

```bash
codex plugin marketplace upgrade trading-cards
```

```bash
claude plugin marketplace update trading-cards
```

```bash
claude plugin update trading-cards@trading-cards
```

New server tools appear without an update.

## What stays on your computer

- The sign-in, in `~/.trading-cards/credentials.json`, readable only by you. Sign out from the assistant, or from Account
  in the web app.
- Portal keys go from the HubSpot CLI's own settings straight to Trading Cards. The assistant never sees them.
- `upload_app` saves an app project or website theme, and leaves out dependencies, git history and files that hold keys.

## For maintainers

- `plugins/trading-cards/server/trading-cards.mjs` is the helper: no dependencies, one file. It adds the tools that need
  this computer and passes everything else to the server's `/mcp`.
- `server/config.json` holds the version and the address. Keep the version the same in `.claude-plugin/plugin.json` and
  `.codex-plugin/plugin.json`.
- Codex reads `codex.mcp.json` and Claude reads `.mcp.json`, because they name the plugin's folder differently.
- Before a release, save the current tools for starting offline: `node scripts/refresh-tools.mjs https://app.tradingcards.dev`
- To use another server: `{"url": "http://localhost:8787"}` in `~/.trading-cards/config.json`.

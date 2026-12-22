# Trading Cards for Codex and Claude Code

Capture a HubSpot demo, build a reusable recipe and deploy it to another connected portal. The plugin brings the same account, library and jobs as the [web app](https://app.tradingcards.dev) into your assistant. Version 0.8.1 includes **39 Trading Cards tools and five skills**.

## Install

Use an invited Trading Cards account, Node.js 18 or later and a current Codex or Claude Code CLI. The local helper uses Node. To add portals from chat, install the HubSpot CLI with `npm install -g @hubspot/cli@latest`. A portal already connected in the web app can be used without the CLI. The [plugin repository](https://github.com/TradingCards-Dev/Plugin) is public.

### Codex

```sh
codex plugin marketplace add TradingCards-Dev/Plugin
codex plugin add trading-cards@trading-cards
```

### Claude Code

```sh
claude plugin marketplace add TradingCards-Dev/Plugin
claude plugin install trading-cards@trading-cards
```

Start a fresh chat and ask **“List my Trading Cards portals and their API scope counts.”** Sign in through the browser, confirm the email link and complete MFA if you are an administrator. Review the assistant access and choose **Connect**. Repeat the request if the assistant was waiting. A previous read-only connection needs fresh approval.

## What you can ask for

| Skill | Example |
| --- | --- |
| `add-portal` | Connect my HubSpot demo account and check whether TC-Snapshots is ready. |
| `save-demo` | Capture only my sales pipelines and make a private recipe called Sales kickoff. |
| `deploy-demo` | Preview Sales kickoff in my sandbox and wait for approval. |
| `build-in-portal` | Look up the deals search endpoint and show three test deals. |
| `build-from-context` | Check my discovery notes against the sandbox and show me what’s missing. |

[Installation and updates](https://tradingcards.dev/docs/plugin/installation/) · [All tools](https://tradingcards.dev/docs/plugin/tools/) · [Skill walkthrough](https://tradingcards.dev/docs/plugin/skills/) · [Direct API requests](https://tradingcards.dev/docs/plugin/hubspot-api/)

## Tool inventory

| Area | Tools |
| --- | --- |
| Local helper | `sign_in`, `sign_out`, `list_cli_accounts`, `add_portal`, `upload_app` |
| Portal access | `list_portals`, `connect_portal` |
| Snapshots | `take_snapshot`, `list_snapshots`, `get_snapshot`, `get_snapshot_item` |
| Recipes | `list_recipes`, `get_recipe`, `create_recipe`, `update_recipe`, `copy_recipe`, `share_recipe` |
| Apps and themes | `list_apps`, `list_portal_projects`, `import_app`, `share_app` |
| Deployments | `preview_deploy`, `deploy_recipe`, `deploy_snapshot`, `deploy_app`, `undo_deploy` |
| Jobs | `list_jobs`, `check_job`, `cancel_job` |
| HubSpot discovery | `discover_crm_objects`, `find_hubspot_api`, `get_hubspot_api` |
| API requests | `read_hubspot`, `change_hubspot`, `batch_hubspot`, `hubspot_history`, `recipe_api_action` |
| HubSpot files | `download_hubspot_file`, `upload_hubspot_file` |

## Build from context

Describe the demo, paste notes, attach a brief or share a link your assistant can read. Try “Use this brief to prepare a sales demo in my sandbox. Show me what you’ll build first.” For a read-only review, ask “What’s missing for this demo?”

Trading Cards bundles only its own MCP server. If you share a [DemoBuddy](https://www.demobuddy.app) plan link, the assistant can read it through a separately connected DemoBuddy plugin. You can also paste or export the plan. Updating a saved plan with HubSpot links requires separate approval.

## Access and control

- Review the portal name, Hub ID and proposed changes before approving. Connected assistants can change data using the saved portal credentials.
- The API tools send JSON requests to HubSpot within the portal’s scopes. Direct changes are immediate and outside deployment undo. Confirm dangerous operations explicitly.
- The assistant receives tool results, including any records you request. Prefer synthetic data. Use the web app or the CLI connection flow for credentials. Never paste keys into chat. Inspect folders before upload, even though the helper skips common secret files and dependencies.
- Codex and Claude on the same local account share the helper token in `~/.trading-cards/credentials.json`. Access expires after 24 idle hours or seven days. Use `sign_out` or revoke it under **Account → API tokens**.
- A recipe shared with named recipients can contain only eligible configuration. Sharing expires after seven days. App and theme sharing is separate.

## Update

For Codex, run `codex plugin marketplace upgrade trading-cards` and `codex plugin add trading-cards@trading-cards`. For Claude Code, run `claude plugin marketplace update trading-cards` and `claude plugin update trading-cards@trading-cards`. Start a new chat. Ask the assistant to run `sign_in` to check the helper version.

## Maintainers

The dependency-free helper in `plugins/trading-cards/server/trading-cards.mjs` runs over stdio. It discovers the hosted tools at `/mcp` and supplies the five local operations. The cached inventory supports discovery while offline. Hosted calls still need a connection. Claude reads `.mcp.json` and Codex reads `codex.mcp.json`.

Keep both plugin manifests and `server/config.json` on the same version. Set `TRADING_CARDS_URL` for a test instance. Refresh the inventory only from a reviewed release, then verify the local and live protocol before publication.

```sh
node scripts/refresh-tools.mjs https://staging.tradingcards.dev
node scripts/check-tools.mjs
node scripts/check-tools.mjs https://staging.tradingcards.dev
```

---
name: add-portal
description: Connect a HubSpot portal to Trading Cards in one go. Use when the user wants to add, connect or set up a HubSpot portal, demo account, sandbox or test account in Trading Cards, mentions a Hub ID or portal ID to connect, or when a Trading Cards tool says a portal is not connected, has no API access, or had its key refused.
---

# Add a portal

Confirm the Hub ID with the user. Check `list_portals` first. If the portal already has a deploy key and only needs API access, use `connect_portal`. Get agreement before replacing any saved key. `add_portal` sends the selected HubSpot CLI key to Trading Cards and attempts to connect TC-Snapshots.

1. If the user gave a Hub ID, or a name you can match with `list_cli_accounts`, call `add_portal` with `portal_id`. If the CLI already has that account, nothing opens in the browser.
2. Otherwise call `add_portal` without `portal_id`. First tell the user that HubSpot will open in the browser and that they choose the portal there.
3. If the answer says it is waiting for the user, tell them which page to finish, then make the same call again. It picks up where it was. When the answer carries a link, give it to them as well: it is the same page, for when the browser did not open by itself.
4. If the portal was saved and installation needs deploy permission, give the portal link. Ask the user to allow **Deploy apps and themes** for 15 minutes in **Temporary permissions**. Resume with `connect_portal` and that Hub ID. Repeating `add_portal` replaces the key and can clear the grant.
5. If a `job_id` comes back, TC-Snapshots is being installed. Follow it with `check_job` until it ends.
6. Confirm with `list_portals` that the portal says `ready: true`, and report the API scope count. Ready describes the connection. Each write still needs the relevant permission.

## Rules

- Never ask for a Personal Access Key or token, and never open `~/.hscli/config.yml`. The helper moves the key itself.
- The user's default account in the HubSpot CLI is left as it is.
- The user never has to run a command. If the HubSpot CLI needs installing or updating, offer to run the command yourself. Do not tell them to run `hs account auth`.

## When something goes wrong

- **The key was refused or lacks access:** call again with the `portal_id` and `reconnect: true`.
- **HubSpot refuses something for missing access, and `list_portals` shows `access: pasted token`:** the portal uses a token someone pasted before access was automatic. Ask the user whether to replace it, saying the saved token cannot be brought back from Trading Cards, then call `connect_portal` with `replace_token: true`.
- **No page opened in the browser:** the waiting answer carries a link to HubSpot's page. Give it to the user to open, then make the same call again once they have finished there.
- **The HubSpot CLI is missing:** offer to run `npm install -g @hubspot/cli`, then call again. If they would rather not, they can add the portal in the web app at the link in the message.
- **The HubSpot CLI still uses an old-style config file:** the answer names the file. Ask the user whether HubSpot's CLI may move it to its new place: every account is kept, and the old file stays beside it as `archived.hubspot.config.yml`. On their yes, call again with `move_old_config: true`.
- **The HubSpot CLI is too old:** the answer names the version found and where it is. Offer to run `npm install -g @hubspot/cli@latest`, then call again.
- **Sign-in did not finish:** call `add_portal` once more. If it fails again, tell the user what the answer said went wrong, word for word where it quotes HubSpot's CLI, and give them the web app link from the answer.
- **The install was refused for its platform version:** call `connect_portal` with `platform: "beta"`.
- **The install failed for another reason:** `check_job` with `log: true` shows why. Installing needs a super admin, or a user allowed to develop apps, in that portal.

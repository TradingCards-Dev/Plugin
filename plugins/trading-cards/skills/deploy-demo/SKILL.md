---
name: deploy-demo
description: Deploy a Trading Cards recipe, snapshot, app or website theme to a HubSpot portal, or undo a deploy. Use when the user wants to set up, load, copy, clone or recreate a demo in a portal, move setup from one portal to another, install a template, app or theme from Trading Cards, use a recipe a colleague shared, update an app that is already deployed, or clear a demo out of a portal again.
---

# Deploy a demo

1. Find what to deploy: `list_recipes`, `list_snapshots` or `list_apps`.
2. Find where: `list_portals`. If the portal is new, use the add-portal skill first.
3. For a recipe or snapshot, run `preview_deploy`. Tell the user, briefly: the portal's name and ID, how many of each thing it will create, the apps and themes it will deploy, anything that cannot be created or is not available to them, and what is left to finish by hand.
   Review `destination_choices` from the preview. Show the user unresolved items and named destination options. Use the chosen IDs as values under the exact preview keys in `destination_choices`. Leave unused keys out. Never guess a user, report, tax rate or template match.
   Get explicit approval for each transcript, experimental tag, team membership change, rate or automatic activity rule. Show the old and new settings for activity rules and explain manual recovery. Preview again if the destination changes.
4. Confirm that destination and those changes. Then use `deploy_recipe`, `deploy_snapshot` or `deploy_app`.
5. Follow every returned `job_id` with `check_job` until it ends. A recipe with apps or themes returns more than one job.
6. Report what was created, skipped and failed, with the job's link. If anything failed, read `check_job` with `log: true` and explain it plainly.
7. Go through what `check_job` lists as left to do by hand. Offer to do the ones HubSpot's API allows, each with its own yes. Give the link where the user can tick off the rest.

## Good to know

- Matching assets are usually reused. Explicit activity rule changes affect the entire destination portal. To request a separate copy of an eligible item use `on_conflict: "rename"`.
- `deploy_app` replaces the portal's current build of the same project with the library's newest version.
- A theme replaces files of the same name in its Design Manager folder, including edits made in that portal. If the portal already has the folder, say so and get a yes for that too.
- A recipe someone shared can be deployed as it is. Only the owner can duplicate or change it.
- Workflows are created turned off, and pages, emails and quotes as drafts. Remind the user to check the ones the demo needs.
- To take a deploy out again, use `undo_deploy`. It removes only what that deploy created, so show the user what that is and get a yes first. Only then set `confirmed_delete`. Undo excludes apps, themes, direct API changes, teams, folders, blog settings, menus, exchange rates and activity rules. Check the job log for previous activity settings.
- If `preview_deploy` says access is missing, check the installed version, grant or account entitlement before proposing any credential change.

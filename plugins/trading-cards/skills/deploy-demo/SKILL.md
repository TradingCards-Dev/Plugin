---
name: deploy-demo
description: Deploy a Trading Cards recipe, snapshot or app to a HubSpot portal. Use when the user wants to set up, load, copy, clone or recreate a demo in a portal, move setup from one portal to another, install a template or app from Trading Cards, or update an app that is already deployed.
---

# Deploy a demo

1. Find what to deploy: `list_recipes`, `list_snapshots` or `list_apps`.
2. Find where: `list_portals`. If the portal is new, use the add-portal skill first.
3. For a recipe or snapshot, run `preview_deploy`. Tell the user, briefly: the portal's name and ID, how many of each thing it will create, the apps it will deploy, and anything that cannot be created.
4. Get a yes for that portal. Then `deploy_recipe`, `deploy_snapshot` or `deploy_app`.
5. Follow every returned `job_id` with `check_job` until it ends. A recipe with apps returns more than one job.
6. Report what was created, skipped and failed, with the job's link. If anything failed, read `check_job` with `log: true` and explain it plainly.

## Good to know

- Nothing in the portal is overwritten. Something with the same name is used as it is, or created again under a new name with `on_conflict: "rename"`.
- `deploy_app` replaces the portal's current build of the same project with the library's newest version.
- Workflows are created turned off. Remind the user to check and turn on the ones the demo needs.
- If `preview_deploy` says access is missing, call `add_portal` for that portal with `reconnect: true`, then preview again.

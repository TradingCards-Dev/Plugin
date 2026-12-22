---
name: save-demo
description: Keep something built in HubSpot so it can be reused, by taking a Trading Cards snapshot, making a recipe, or saving an app or website theme to the library. Use when the user wants to snapshot, capture, back up, package, templatise or reuse a portal's setup, turn a demo into a recipe, save or upload a HubSpot app, UI extension project or CMS theme, or share an app, theme or recipe with colleagues.
---

# Save a demo

## Portal setup: snapshot, then recipe

1. `list_portals`. If the portal is missing or not ready, use the add-portal skill first.
2. `take_snapshot` with a name they will recognise later. Prefer the smallest relevant set of `asset_types`. Omit it only for an agreed full capture, which can include private records and activities. It only reads the portal. For records it takes only the 100 most recently changed of each object, so in a portal that holds more than the demo, say which in `records`: the demo's pipeline as a filter for deals, and the companies and contacts by id. Use `discover_crm_objects` to check which objects the portal supports and `read_hubspot` to find the records. Include Files for referenced public content up to 5 MiB per file and a default budget of 50 MiB per snapshot.
3. Follow the `job_id` with `check_job` until it ends. A full portal takes a few minutes, so say so. Mention warnings in the result that affect what they wanted to keep.
4. For a recipe, look at what was captured with `get_snapshot`, then list the items for the types that matter (`type` or `search`). Suggest the set that makes up the demo and check it with the user. Portals collect leftovers that do not belong in a recipe.
5. `create_recipe` with those items. Anything they depend on comes along by itself. Write a description that says what it demonstrates and for whom. Pass on the notes in the answer, especially things that cannot be recreated or are missing.
6. Ask which tasks still need attention in HubSpot, such as rebuilding report queries or configuring a record layout, and save those as `finishing_steps` on the recipe. Write each so that someone who has never seen the demo can do it: where to go in HubSpot and what to set. Trading Cards adds the steps it knows about itself, such as turning on workflows.

Leave `include_transcripts` and `include_record_images` off unless the user explicitly requests each one. Transcripts require activities and a call with a transcript ID. Use `image_limit` for 1 to 50 contact and company lookups (default 25). PNG or JPEG files can be up to 2 MiB each. Use `file_budget_mib` for 1 to 100 MiB of public files (default 50, up to 5 per file). Review who can see the snapshot before sharing personal data.

When preparing a deployment, flag partial copies. Goals require complete schedules. Invoice and lead score drafts need review. Payment links start off and demo events exclude attendance. New teams have no members unless secondary memberships are explicitly selected. Check stage access and deal splits in the destination. Refer to the [destination setup checklist](https://tradingcards.dev/docs/web-app/deploying-assets/#destination-setup).

Report snapshots contain metadata only. New dashboards are private and can use mapped destination reports. Explain which missing charts, queries and sharing settings to recreate. Preview a saved API step with `recipe_api_action` and show the request and destination. Run it only after the user approves that exact change. Direct API changes have no deployment undo.

## Apps, UI extensions and website themes

- **Code on this computer:** `upload_app` with the folder holding `hsproject.json`, or `theme.json` for a theme. Uploading the same one again makes the next version. Test it in a portal first, with the HubSpot CLI or HubSpot's developer tools.
- **Already deployed in a portal:** `list_portal_projects`, then `import_app` with the project or the theme.
- **With portal setup:** add it to a recipe with `update_recipe` and `app_ids`, so both deploy together.
- A theme is its templates, modules and styling. Pages made with it come from the snapshot. When a recipe has pages, add the theme they use to the same recipe, or they cannot be created in a portal that does not have it.

## Sharing with colleagues

- Confirm the recipients and what they can see before sharing. Keep records, activities and other private data out of shared content.
- `share_recipe` accepts named emails for seven days. Only property groups, properties, pipelines, custom object schemas and association labels qualify. Check dependencies too. If needed, make a separate configuration recipe with the owner’s agreement.
- Recipients can view and deploy. Only the owner may copy or export. Changing the recipe items withdraws sharing.
- Use `share_app` separately for apps and themes. Confirm any company domain explicitly.

Finish with the link from the answer so the user can review the saved item.

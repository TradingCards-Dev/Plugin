# Reading a plan for the build

## What each section tells you

| Section | In `get_plan` | What it means for the build |
|---|---|---|
| Company | `plan.company` | The business the demo is dressed as: its industry, size and terms. Sample records, pipeline stages and property names should sound like it. |
| Deal fields | `plan.dealFields` | Which HubSpot products are in scope, and the current tools being replaced. Check the portal has those products before planning. The rest is for the seller only. |
| Personas, kind `user` | `plan.personas` | The people whose day the demo walks through, such as a rep or a manager. Their priorities say which views, tasks and reports a scene needs. Do not create portal users for them. |
| Personas, kind `customer` | `plan.personas` | The customer's own customers. These are the model for sample contacts and companies. |
| Audience | `plan.audienceMembers` | Real people who will watch. Use their notes to judge what matters. Never create them in the portal. |
| Story | `plan.story` | The three acts. Every build item should serve one of them. If it serves none, leave it out. |
| Scenes | `scenes` | The build list. See below. |
| Checklists | `plan.checklists` | Often state build work in the writer's words. Treat an unticked item that names something in HubSpot as a requirement. |
| Risks and objections | `plan.risks`, `plan.objections` | What to keep small or leave out. A risk such as "showing too much too early" means build less, not more. |
| Resources and references | `plan.resources`, `plan.references` | Background. Open one only if the build cannot be worked out without it. |

## Scenes

Scenes come back in order of `position`. Skip any with `hidden: true`.

- `title` and `timeBudget` (minutes) set the depth. A two-minute scene needs one good record, not fifty.
- `personaIds` say whose view it is.
- `whatToShow` is the list to build from. Each item has an `id`, the `text` the seller wrote, optional `instructions` (the click path) and an optional `url`.
- An item marked as shown only if asked still has to be ready. Build it, and say in the list that it is optional.
- A scene with nothing in `whatToShow` is talking. It needs no build.

When an item is too vague to build from, such as "show the dashboard", ask what it should hold. Do not guess and build.

## Which portal a link opens

HubSpot links carry the portal's ID after the first part of the path:

- `https://app.hubspot.com/contacts/<portal id>/record/<object type id>/<record id>`
- `https://app.hubspot.com/contacts/<portal id>/objects/<object type id>/views/all/list`

Object type ids: `0-1` contact, `0-2` company, `0-3` deal, `0-5` ticket. Custom objects have their own.

Portals hosted outside North America use another host, such as `app-eu1.hubspot.com`. Get the portal's host from `read_hubspot` with `/account-info/v3/details`: it is `uiDomain` in the answer.

A record read with `read_hubspot` comes back with its own `url`. Use that for records.

For anything else, use a link HubSpot's API returned. If you are not sure of a link, leave `url` empty and write where to find the thing in `instructions`. A wrong link in the click path is worse than none.

## Writing back

All three writes replace a whole list. Read the current list from `get_plan`, change it, and send all of it.

**The portal, on the plan.** Add one entry to `dealFields`, or update it if it is there:

```json
{ "id": "demo-portal", "label": "Demo portal", "value": "Harbourline demo (12345678)" }
```

**Links, on a scene.** Send every item of `whatToShow` with its own `id` and `text` untouched:

```json
{
  "sceneId": "<scene id>",
  "patch": {
    "whatToShow": [
      {
        "id": "show-lead-record",
        "text": "One lead record with owner, stage, activity and next step",
        "instructions": "Leads > open the first lead in Qualifying",
        "url": "https://app.hubspot.com/contacts/12345678/record/0-136/987654321"
      }
    ]
  }
}
```

- If an item already has a link to the same portal and the thing is there, leave it.
- If its link points at another portal, the plan was probably made from a template or an earlier demo. Show the old and new link in the list before changing it.
- Never add, remove or reorder items. If the build made something no item covers, say so in the report and let the user add it.

**By-hand steps, on the plan.** Add one group to `checklists` and send the other groups back as they are:

```json
{
  "id": "clg-portal-build",
  "title": "Portal build",
  "items": [
    {
      "id": "build-1",
      "text": "Create the pipeline report for the leadership scene",
      "description": "Reports > Create report > Deals. Group by owner, filter to the demo pipeline, bar chart.",
      "done": false
    }
  ]
}
```

Write each step so that someone who has not seen the portal can do it. If the group is there from an earlier build, update it; do not add a second one.

Tick one of the writer's own checklist items only when the build made exactly what it asks for, and name the ones you ticked in the report.

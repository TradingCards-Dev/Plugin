# Pages and emails

## Choose the design source

1. `list_portal_projects` shows the themes in the portal.
2. If the portal has `demo-builder-hubl-theme`, use it for demo pages and emails.
3. If it does not, check `list_apps` for Demo Builder HubL Theme and offer to deploy it with `deploy_app`. That needs the user's yes.
4. If they would rather use their own theme, read its templates and choose from those. Never invent a template path.

Use the portal's brand colours, logo and fonts through the theme's settings. Do not write fixed colours or logos into page content when the theme can supply them.

## Templates

Paths are inside the theme's folder, so a page's template path is `demo-builder-hubl-theme/templates/landing-page.hubl.html`.

| Making | Template |
|---|---|
| Landing page: offer, event, webinar or gated content | `templates/landing-page.hubl.html` |
| Website page | `templates/default.hubl.html` |
| Home page | `templates/home.hubl.html` |
| Resource library | `templates/resource-library.hubl.html` |
| Pricing page | `templates/pricing.hubl.html` |
| Thank-you page, or full control of the layout | `templates/blank.hubl.html` |
| Members' page | `templates/membership-dashboard.hubl.html` |
| Marketing email | `templates/email-builder.hubl.html` |
| Email that shows CRM records or HubDB rows | `templates/email-programmable-demo.hubl.html` |
| Plain or internal email | `templates/email-blank.hubl.html` |

## Patterns

Pick one before writing any content. Modules are in `hubl-modules/`, each ending in `.module`.

| Pattern | Modules, in order |
|---|---|
| Product or offer page | `hero-builder`, `content-split`, `card-grid`, `logo-strip`, `stats`, `cta-band`, `accordion` |
| Webinar registration page | `hero-builder`, HubSpot form, `content-split`, `logo-strip`, `cta-band` |
| Event registration page | `hero-builder`, HubSpot form, `content-split`, `stats`, `cta-band` |
| Gated content page | `hero-builder`, HubSpot form, `card-grid`, `cta-band` |
| Thank-you page | `hero-builder`, `content-split`, `card-grid`, `cta-band` |
| Resource library | `hero-builder`, `resource-list`, `testimonial`, `cta-band` |
| Confirmation email | `email-hero`, `email-content-card`, `email-cta-panel` |
| Reminder email | `email-hero`, `email-feature-list`, `email-cta-panel` |
| Follow-up email | `email-hero`, `email-content-card`, `email-testimonial`, `email-cta-panel` |
| Newsletter | `email-hero`, `email-feature-list`, `email-content-card`, `email-cta-panel` |
| Nurture email | `email-hero`, `email-content-card`, `email-feature-list`, `email-cta-panel` |
| Event invitation | `email-hero`, `email-event-details`, `email-agenda`, `email-cta-panel` |
| Product update email | `email-hero`, `email-product-update`, `email-offer-card` |

The theme's own `AGENTS.md` and `docs/agent-module-manifest.json` list every module and its fields.

## Putting modules on a page

A page made from a template alone shows the template's own wording. To set the content, send `layoutSections` with the page, or `PATCH` the page's `/draft`. HubSpot accepts a module it cannot find and then shows nothing in its place, so get these right:

- **Area name:** the key in `layoutSections` is the `dnd_area` name in the template, such as `dnd_area` in the landing page template.
- **Theme modules** need `module_id` in `params`. A path alone is not enough. Read it in this portal from `/cms/v3/source-code/published/content/demo-builder-hubl-theme/hubl-modules/hero-builder.module/meta.json`. The number differs in every portal.
- **HubSpot's own modules** go by path, with `schema_version` 2: `{"path": "@hubspot/form", "schema_version": 2, "form": {"form_id": "…", "form_type": "HUBSPOT", "response_type": "inline", "message": "…"}}`.
- **Fields** sit directly in `params`, beside `module_id`, not inside a `body`.

Each entry in `rows` is one section. The key is the column it starts in, out of 12:

```json
{"layoutSections": {"dnd_area": {"name": "dnd_area", "type": "cell", "x": 0, "w": 12, "cells": [], "params": {},
  "rowMetaData": [{"cssClass": "dnd-section"}],
  "rows": [{"0": {"name": "dnd_area-module-1", "type": "custom_widget", "x": 0, "w": 12, "cells": [], "rows": [], "rowMetaData": [],
    "params": {"module_id": 123, "schema_version": 2, "heading": "…"}}}]}}}
```

For two columns, use two entries with `type` `cell`, each holding its module in its own `rows`.

## Rules

- One main call to action for each page or email, and it must lead somewhere that exists.
- Put copy, links and images in module fields, where the user can edit them, not in fixed HTML.
- Page modules go in pages and email modules in emails. Modules cannot go inside other modules.
- A form's fields must match properties that exist. Create missing ones first.
- Forms, lists, senders, subscription types, office locations and domains belong to one portal. Look them up in this one. Never carry an ID over from another.
- An email needs a subject, preview text, a sender, a subscription type and an office location. If one is missing, say so.
- Modules that show CRM or HubDB data need fallback content, for contacts with nothing to show.
- A members' page only looks restricted. Access itself is set under private content in HubSpot.
- Give images that carry meaning alt text, and keep headings in order.

## Before reporting

Read the draft back and give the user its editor or preview link. Reading it back does not show whether the modules appear, so look at the page in a browser if you can, or ask the user to. Ask them to look at it on a phone width as well as a desktop one.

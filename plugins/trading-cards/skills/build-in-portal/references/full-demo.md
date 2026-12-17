# Building a full demo

A good demo shows a business in motion. Aim for records with history and reports with something in them, not a set of empty assets.

## Start from the story

Get these from the brief, or suggest them and check with the user:

- The company being shown, what it sells and to whom.
- Two or three moments the demo has to land, such as a deal moving stage or a form filling a list.
- Which HubSpot hubs are in scope, and the portal's plan. Check features that need a higher plan early.

Build what those moments need. Leave the rest out.

## Build order

Skip what is out of scope, but keep the order.

1. **Prerequisites:** the portal's plan, owners, teams, currencies, brand, domains, email senders and subscription types.
2. **Structure:** property groups, properties, custom objects, association labels, pipelines and stages.
3. **Design:** the theme, files and HubDB tables.
4. **Marketing:** campaigns, forms, lists, then landing pages and emails as drafts.
5. **Commerce:** products, then line items and quotes once deals exist.
6. **Records:** companies, then contacts, then deals, tickets and custom objects.
7. **Associations:** contact to company, deal to company and contact, ticket to contact, custom objects to whatever they belong to.
8. **History:** notes, calls, emails, meetings and tasks, dated in the past.
9. **Automation:** workflows, created off.
10. **Reporting:** saved views, reports and dashboards, once there is data to show.

Why the order matters:

- A property must exist before a record, form, list, workflow or report can use it.
- Forms, lists, campaigns and emails must exist before a workflow uses them.
- Campaign links are made after the assets they join.

For steps the API cannot do, such as many report and dashboard tasks, give the user exact steps in HubSpot: the object, the fields, the filters and the chart type. If the demo becomes a recipe, save the same steps on it as `finishing_steps`, so whoever deploys it gets them as a checklist.

## What full looks like

Read the portal's own properties first and fill the ones that help the story. Do not write made-up values only to fill more fields.

| Record | Fill in |
|---|---|
| Company | Industry, size, revenue, location, owner, lifecycle stage, source, the demo's own properties |
| Contact | Name, email, job title, company, owner, lifecycle stage, lead status, source |
| Deal | Amount, currency, pipeline, stage, close date, type, owner, company, contacts, products if commerce is in scope |
| Ticket | Pipeline, stage, priority, category, source, owner, contact |
| Activity | A date in the past, a subject, a believable body, an outcome, the records it belongs to |

Also:

- Spread records across stages, owners, segments and months, so views and reports have shape.
- Give the main records a thread of activity that tells the story in order. Background records need less.
- Match amounts, dates and job titles to the industry being shown.

## Sample data

- It must be clearly fictional. Use invented companies and people, and addresses at `example.com` or another reserved domain, so no email can reach a real person.
- Use real people or companies only when the user supplied them for this build.
- Say before building whether the data is made up, supplied by the user or real.
- Pick a key for each record type, such as email for contacts and domain for companies, and search by it first, so running the build again does not make duplicates.
- Test one record of each type and read it back before sending the rest in batches.

# Examples

The data on this page is made up. The columns are a selection of those in each sheet.

## Audit sheets

`GA4_PROPERTIES`

| Property Name | Property ID | Account Name | Currency Code | Time Zone | Data Retention |
|---|---|---|---|---|---|
| Online store | 123456789 | Example Ltd | EUR | Europe/Madrid | FOURTEEN_MONTHS |
| Blog | 987654321 | Example Ltd | EUR | Europe/Madrid | TWO_MONTHS |

`GTM_TAGS`

| Container Name | Tag Name | Tag Type | Status | Firing Triggers | Last Modified |
|---|---|---|---|---|---|
| www.example.com | GA4 - purchase | GA4 event | Active | Purchase | 2026-08-20 |
| www.example.com | Old pixel | Custom HTML | Paused | All pages | 2024-07-25 |

`LOOKER_STUDIO`

| Name | Asset Type | Owner Email | Modification Date |
|---|---|---|---|
| Monthly sales | REPORT | owner@example.com | 2026-09-05 |

## Ways to use it

### Take over a client account

Ask for read access, run a full audit in a new spreadsheet and start with the dashboard. Tags without a trigger, unused triggers and paused tags are the first candidates for a cleanup. Use one spreadsheet per client to keep their data apart.

### Review a setup every quarter

Copy the spreadsheet before running the audit again, because each audit replaces the previous rows. The dashboard keeps the element counts of earlier audits. For the details, compare the sheets of the two copies.

### Check a GA4 property

`GA4_PROPERTIES` shows which properties keep data for only two months. `GA4_KEY_EVENTS` shows whether the forms and purchases you care about are marked as key events. `GA4_CUSTOM_DIMENSIONS` shows the parameters registered in each property.

### Find naming problems

Sort `GTM_TAGS` by tag name. Names such as `Tag 1`, or `Purchase_Event` next to `purchase complete`, are easy to see in one list.

To add an example, [open an issue](https://github.com/Addocu/addocu/issues).

# dsh-go Magpie Quota

A planned native dsh-go plugin for viewing balances, credits, and quota usage supplied by Magpie.

> Status: requirements and feasibility are being clarified. The plugin is not implemented or released yet.

## Planned features

- Read quota and balance data from Magpie; do not call providers directly.
- Discover accounts and providers present in Magpie responses, with controls to show or hide entries.
- Show percentage-based usage as progress, and display credits or balances using the values and units returned by Magpie.
- Keep account details collapsed by default; show remaining quota or credits in the summary.
- Provide views from the conversation plugin tab, the app's feature list, and a chat status strip.
- Show the selected model and per-turn token usage where the dsh-go session APIs provide reliable data.
- Refresh on chat activity no more than once every five minutes, with a manual refresh action in the plugin view. Do not poll while idle.
- Show expiry information only when Magpie supplies an explicit expiry field.

## Project documents

- [Requirements and implementation notes](docs/requirements.md)

## Development status

The repository is being initialized. Before implementation, the Magpie response schema, WorkBuddy credit expiry fields, dsh-go session events, model selection projection, and target app component support still need verification. No plugin package or installation instructions are available yet.

No license has been selected yet.

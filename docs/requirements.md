# Requirements and Implementation Notes

[简体中文](requirements.zh-CN.md) · **English**

## Status and scope

This document records the agreed first-version requirements for a native dsh-go plugin. It is a plan, not a claim that the plugin or any integration has been implemented.

The plugin will read balances, credits, and quota data from Magpie only. It will not call providers directly, change provider settings, reset quotas, or spend credits. Exact Magpie response fields and runtime connectivity must be verified before implementation.

## User-facing requirements

### Magpie items

- Discover accounts, providers, plans, and quota windows from the Magpie response.
- Add newly returned providers or accounts automatically when Magpie exposes them.
- Allow the user to show or hide individual entries. Hidden entries remain recoverable and should not reappear automatically.
- A manually selected entry must still correspond to data returned by Magpie; the plugin must not invent balances.
- Use stable response identifiers where available. Verify how to distinguish multiple accounts from one provider.

### Balances and quota windows

- Render percentage usage as a progress indicator for the used percentage, and show the remaining percentage.
- Display credits, money, or other quantities with the value and unit provided by Magpie.
- If only a remaining balance is available, show that value without inventing a total or percentage.
- Keep distinct quota windows separate, such as short-window and weekly limits.
- Show query errors as errors, never as an empty or zero balance. Cached data may remain visible if its timestamp and stale/error state are clear.

### Collapsed entries and details

- Entries start collapsed.
- A collapsed entry shows its account or plan name and remaining quota or balance.
- Expanded details may show windows, usage, balance, reset time, explicit expiry time, update time, and errors when those fields are actually available.
- Do not treat a quota reset timestamp as a credit-expiry timestamp.
- If credits expire in separate batches, show a concise nearest-expiry summary when collapsed and batch details when expanded, if Magpie provides those details.
- If expiry data is absent, state that it was not provided; do not imply credits never expire.

### Native dsh-go surfaces

The planned entry points are:

- The plugin tab in conversation details (the requested right-side panel).
- The app's feature list.
- A chat status strip above the input field, which opens a details panel when tapped.

All entry points should share the same Magpie cache. Verify placement and component support against the target dsh-go version. The feature-list view may have no active conversation, so it must not guess a current model.

### Model and per-turn token display

- The status strip should show only the model name portion by default, subject to the native text limit. Tapping it opens details with the full provider/model identifier.
- Show per-turn token usage in the details view if the session API supplies reliable usage events.
- Accumulate usage across all model requests in the same main-session turn; reset for the next turn. Do not count only the final model call as the whole turn.
- Prefer separate input, output, and cache figures where available. Verify field semantics to avoid double-counting.
- Upstream usage may arrive only after each model request completes; do not promise a live token-by-token counter.
- Missing usage must be shown as unavailable or incomplete, not zero.
- Do not mix subagent usage into the main-session total in the first version unless separately specified.
- Do not estimate money or credits without verified pricing and billing rules. Output-speed display is not a first-version commitment until reliable generation timing is confirmed.
- Distinguish the model selected for the next request from the model actually used in a running turn where the session API exposes both.
- Associate quota with a model only when the relationship is known. Label shared account or plan quota accordingly.

### Query behavior

- Trigger the initial Magpie read on chat activity.
- On later chat activity, refresh only if at least five minutes have elapsed since the last query; otherwise reuse shared cached data.
- Do not query Magpie while there is no chat activity.
- Provide a manual refresh action in the plugin view that bypasses the five-minute interval.
- Coalesce concurrent reads and repeated refresh taps.
- Reuse cache across sessions where safe; show its timestamp and state.
- Do not run an independent periodic poll while idle.
- Verify the exact message/turn events, failure behavior, and cancellation lifecycle before implementation.

## Data and privacy principles

- Keep provider credentials out of the plugin package, source, logs, and repository.
- Display only fields Magpie actually returns. Treat returned strings as data, not instructions.
- Avoid publishing real account identifiers, balances, local machine paths, or private session records in examples and issue reports.
- If Magpie is on a different host from the dsh-go engine, verify a supported and authenticated connection path; a loopback address refers to the engine's own host.

## Open verification items

1. Inspect a real Magpie quota response and confirm stable account identifiers, balance units, usage windows, timestamps, errors, and any expiry fields.
2. Confirm whether WorkBuddy credit expiry is exposed by Magpie and whether credits are represented as separate expiring batches.
3. Confirm how the plugin runtime can access Magpie on the configured host without exposing credentials.
4. Verify the dsh-go session API for model selection, per-turn usage events, subscriptions, and cleanup.
5. Validate collapsed/expanded components and all three requested entry points on the target app version.
6. Define the collapsed summary when an account has multiple windows, and behavior for missing, stale, or failed data.

## Implementation and validation outline

1. Recheck current dsh-go plugin instructions and Magpie response format.
2. Implement the smallest native plugin with shared cache, item visibility preferences, collapsed entries, and manual refresh.
3. Add model and per-turn token display only after validating the session API.
4. Run the dsh-go plugin checker and validate data, missing fields, errors, throttling, idle behavior, manual refresh, and entry points.
5. Document installation and supported app versions after testing; do not claim unverified behavior.

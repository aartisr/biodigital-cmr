# Cognitive-load audit

This audit treats each workspace as a task surface, not a feature catalogue. The first viewport should answer three questions: where am I, what can I do next, and what should I ignore for now?

## Screen-by-screen contract

| Screen | Primary question | Default surface | Detail that belongs behind disclosure |
| --- | --- | --- | --- |
| Start here | What is BD-CMR and where do I begin? | Three starting paths, current simulated status, one short boundary | 3D preview, secondary metrics, return-to-work prompts |
| Observe | What is the modeled state doing now? | Freshness, alerts, ECG, core telemetry | Threshold editing and simulation triggers |
| See the heart | What am I looking at and can I trust it? | Research-only boundary, anatomy preview, provenance gate | Full-screen anatomy controls and readiness records |
| Research | What evidence can I inspect? | Library first, then imaging lab | Case metadata, masks, 3D surface, schematic handoff |
| Review | What changed and what can I document? | Snapshots, report, audit, trend comparison | Projection tools and export configuration |
| Compare scenarios | How do authored cases differ? | Select one case, reveal evidence in order | Filters, terminology, comparison, export |
| Sandbox controls | What can I change in the simulation? | Current mode, rationale, monitoring link, controls | Advanced model parameters |
| Advanced models | What does each illustrative model represent? | One model explainer and one visual at a time | Additional visualizers and coupling details |
| Assumptions | What are the equations and limits? | Scope, assumptions, validation criteria | Full derivations and implementation notes |
| Connections | How can I inspect or reuse an integration? | One integration goal and one export action | Code samples, directory blueprint, alternate formats |

## Current remediation

- Workspace navigation now exposes five core destinations by default: Start here, Observe, See the heart, Research, and Review.
- Advanced models, assumptions, scenario comparison, sandbox controls, and connections are grouped under `More workspaces`.
- The EMIDEC workflow keeps loading, rendering, and evidence progression in separate modules so new detail can be added without expanding the page controller.

## Review checklist for future screens

1. Name the user task in the heading; avoid internal system names as the first label.
2. Keep one primary action visible. Move optional actions into `details`, a menu, or a secondary panel.
3. Do not show more than three new concepts before the user has acted once.
4. Pair every model output with its unit, provenance, and limitation near the output.
5. On mobile, preserve reading order: purpose → primary action → result → optional detail.
6. Test keyboard focus and the first viewport after every new disclosure or overlay.

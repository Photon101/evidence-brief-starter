# Evidence Brief Starter

Small, dependency-light starter for source-cited research and operations decision packets. It turns structured notes into a ranked brief with findings, options, actions, risks, evidence gaps, and a CSV export.

This is intentionally not a chatbot. It is the deterministic layer underneath a paid research, QA, lead-list, or operations brief: every claim is tied to source ids, ranking is repeatable, and missing citations are surfaced instead of hidden.

## Good Fit

- Market scans and "best of a bad bunch" option ranking.
- Vendor, tool, marketplace, grant, or bounty shortlists.
- QA and bug-report evidence packets with repro notes and severity calls.
- Lead-list audits and enrichment handoffs.
- Operations triage where a buyer needs a concise, defensible next step.
- AI-agent or freelancer handoffs where the buyer wants evidence, not vague opinion.

## Quick Start

```bash
npm test
npm run demo
```

JSON and CSV output:

```bash
npm run demo:json
npm run demo:csv
```

Write a brief to disk:

```bash
node src/cli.mjs examples/remote-work-scan.json --out examples/sample-output.md
```

## Files

- `src/brief-core.mjs`: normalization, citation validation, scoring, Markdown rendering, and CSV rendering.
- `src/cli.mjs`: tiny command-line wrapper.
- `examples/remote-work-scan.json`: sample input for a broad remote-work surface scan.
- `examples/sample-output.md`: generated sample brief.
- `test/brief-core.test.mjs`: no-dependency Node tests.

## Input Shape

The input file is JSON with these sections:

- `sources`: required for evidence-backed claims. Each source has `id`, `title`, `url`, `publisher`, `observed`, `reliability`, and optional `notes`.
- `findings`: ranked claims, each with `source_ids`, `impact`, `confidence`, `effort`, `risk`, and optional `urgency`.
- `options`: choices to compare with the same scoring fields.
- `actions`: concrete next steps with owner, priority, due date, and citations.
- `risks`: risk and mitigation pairs with source ids.
- `evidence_gaps`: known unknowns to keep the brief honest.

Scores use a simple 0-5 scale. Higher impact, confidence, and urgency raise an item. Higher effort and risk lower it.

## Deliverable Format

A paid client handoff can include:

- Markdown decision brief.
- CSV table for sources, findings, options, and actions.
- Redacted source notes.
- Repro steps or screenshots for QA work.
- A short "what I would do next" section with assumptions and gaps.

## Not Included

- No paid LLM calls.
- No background browser automation.
- No private data storage.
- No scraping by default.

Those can be added only when a client brief requires them and the source terms allow it.

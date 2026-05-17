import test from 'node:test';
import assert from 'node:assert/strict';
import { buildEvidenceBrief, renderBrief, renderCsv } from '../src/brief-core.mjs';

const fixture = {
  title: 'Test brief',
  objective: 'Choose a work lane.',
  sources: [
    {
      id: 's1',
      title: 'Primary marketplace page',
      url: 'https://example.com/market',
      publisher: 'Example',
      reliability: 'primary',
    },
  ],
  findings: [
    {
      label: 'Narrow lane is crowded',
      claim: 'Visible public bids make this lane difficult.',
      source_ids: ['s1'],
      impact: 4,
      confidence: 4,
      effort: 2,
      risk: 2,
    },
    {
      label: 'Uncited claim',
      claim: 'This deliberately references a missing source.',
      source_ids: ['missing'],
      impact: 2,
      confidence: 2,
      effort: 1,
      risk: 1,
    },
  ],
  options: [
    {
      label: 'Publish evidence brief offer',
      claim: 'Broader buyers can purchase a concrete decision packet.',
      source_ids: ['s1'],
      impact: 5,
      confidence: 4,
      effort: 2,
      risk: 1,
    },
  ],
};

test('ranks findings and options by weighted score', () => {
  const brief = buildEvidenceBrief(fixture);
  assert.equal(brief.findings[0].label, 'Narrow lane is crowded');
  assert.equal(brief.options[0].label, 'Publish evidence brief offer');
  assert.ok(brief.options[0].score > brief.findings[1].score);
});

test('records missing citations as evidence gaps', () => {
  const brief = buildEvidenceBrief(fixture);
  assert.deepEqual(brief.missing_sources, ['missing']);
  assert.ok(brief.evidence_gaps.some((gap) => gap.includes('missing')));
});

test('renders markdown with citations and source table', () => {
  const markdown = renderBrief(fixture);
  assert.match(markdown, /# Test brief/);
  assert.match(markdown, /\[S1\]/);
  assert.match(markdown, /## Sources/);
});

test('renders csv with escaped rows', () => {
  const csv = renderCsv(buildEvidenceBrief(fixture));
  assert.match(csv, /^type,id,label,score,claim_or_note,sources/m);
  assert.match(csv, /finding,narrow-lane-is-crowded/);
});

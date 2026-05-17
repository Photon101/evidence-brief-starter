const DEFAULT_SCALE_VALUE = 3;
const DEFAULT_SCALE_COST = 2;

function asArray(value) {
  return Array.isArray(value) ? value : [];
}

function cleanText(value, fallback = '') {
  return String(value ?? fallback).trim();
}

function numberOnScale(value, fallback) {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return fallback;
  return Math.max(0, Math.min(5, parsed));
}

function normalizeId(value, fallback) {
  return cleanText(value, fallback).replace(/\s+/g, '-').toLowerCase();
}

function normalizeSource(source, index) {
  const id = normalizeId(source.id, `s${index + 1}`);
  return {
    id,
    label: source.label ?? source.title ?? id,
    title: cleanText(source.title, source.label ?? id),
    url: cleanText(source.url),
    publisher: cleanText(source.publisher, 'Unknown'),
    observed: cleanText(source.observed),
    reliability: cleanText(source.reliability, 'unrated'),
    notes: asArray(source.notes).map((note) => cleanText(note)).filter(Boolean),
    tags: asArray(source.tags).map((tag) => cleanText(tag)).filter(Boolean),
  };
}

function normalizeEvidenceItem(item, index, kind) {
  const fallbackId = item.label ?? item.name ?? item.action ?? `${kind}${index + 1}`;
  return {
    id: normalizeId(item.id, fallbackId),
    label: cleanText(item.label ?? item.name ?? item.action, `${kind} ${index + 1}`),
    claim: cleanText(item.claim ?? item.description ?? item.action ?? item.label),
    source_ids: asArray(item.source_ids).map((id) => normalizeId(id)),
    impact: numberOnScale(item.impact ?? item.expected_value, DEFAULT_SCALE_VALUE),
    confidence: numberOnScale(item.confidence, DEFAULT_SCALE_VALUE),
    effort: numberOnScale(item.effort, DEFAULT_SCALE_COST),
    risk: numberOnScale(item.risk, DEFAULT_SCALE_COST),
    urgency: numberOnScale(item.urgency, DEFAULT_SCALE_COST),
    owner: cleanText(item.owner),
    due: cleanText(item.due),
    priority: cleanText(item.priority),
    tags: asArray(item.tags).map((tag) => cleanText(tag)).filter(Boolean),
  };
}

function normalizeRisk(item, index) {
  return {
    id: normalizeId(item.id, `r${index + 1}`),
    risk: cleanText(item.risk ?? item.label, `Risk ${index + 1}`),
    mitigation: cleanText(item.mitigation),
    source_ids: asArray(item.source_ids).map((id) => normalizeId(id)),
    severity: numberOnScale(item.severity ?? item.impact, DEFAULT_SCALE_COST),
    likelihood: numberOnScale(item.likelihood ?? item.risk, DEFAULT_SCALE_COST),
  };
}

export function scoreItem(item) {
  const reward = item.impact * 2 + item.confidence * 1.5 + item.urgency;
  const cost = item.effort * 0.9 + item.risk * 1.3;
  return Number((reward - cost).toFixed(2));
}

function byScoreThenLabel(left, right) {
  return right.score - left.score || left.label.localeCompare(right.label);
}

function collectMissingSourceIds(items, sourceIds) {
  const missing = new Set();
  for (const item of items) {
    for (const sourceId of item.source_ids) {
      if (!sourceIds.has(sourceId)) missing.add(sourceId);
    }
  }
  return [...missing].sort();
}

export function buildEvidenceBrief(input) {
  const sources = asArray(input.sources).map(normalizeSource);
  const sourceIds = new Set(sources.map((source) => source.id));
  const findings = asArray(input.findings ?? input.signals)
    .map((item, index) => normalizeEvidenceItem(item, index, 'finding'))
    .map((item) => ({ ...item, score: scoreItem(item) }))
    .sort(byScoreThenLabel);
  const options = asArray(input.options)
    .map((item, index) => normalizeEvidenceItem(item, index, 'option'))
    .map((item) => ({ ...item, score: scoreItem(item) }))
    .sort(byScoreThenLabel);
  const actions = asArray(input.actions)
    .map((item, index) => normalizeEvidenceItem(item, index, 'action'))
    .map((item) => ({ ...item, score: scoreItem(item) }))
    .sort(byScoreThenLabel);
  const risks = asArray(input.risks).map(normalizeRisk).sort((left, right) => {
    const leftScore = left.severity * left.likelihood;
    const rightScore = right.severity * right.likelihood;
    return rightScore - leftScore || left.risk.localeCompare(right.risk);
  });

  const missing_sources = collectMissingSourceIds([...findings, ...options, ...actions, ...risks], sourceIds);
  const evidence_gaps = asArray(input.evidence_gaps).map((gap) => cleanText(gap)).filter(Boolean);
  if (missing_sources.length > 0) {
    evidence_gaps.push(`Referenced source ids not found: ${missing_sources.join(', ')}`);
  }
  if (sources.length === 0) {
    evidence_gaps.push('No sources were supplied.');
  }

  const topOption = options[0];
  const topFinding = findings[0];
  const nextAction = actions[0];

  return {
    title: cleanText(input.title, 'Evidence Brief'),
    objective: cleanText(input.objective, 'Summarize evidence and recommend next actions.'),
    buyer_context: cleanText(input.buyer_context ?? input.buyer),
    prepared_for: cleanText(input.prepared_for),
    prepared_by: cleanText(input.prepared_by, 'Photon101'),
    prepared_at: cleanText(input.prepared_at ?? input.date, new Date().toISOString().slice(0, 10)),
    questions: asArray(input.questions).map((question) => cleanText(question)).filter(Boolean),
    summary: [
      topFinding ? `Strongest signal: ${topFinding.label} (${formatScore(topFinding.score)}).` : '',
      topOption ? `Best current option: ${topOption.label} (${formatScore(topOption.score)}).` : '',
      nextAction ? `Next action: ${nextAction.label}.` : '',
    ].filter(Boolean),
    sources,
    findings,
    options,
    actions,
    risks,
    evidence_gaps,
    missing_sources,
  };
}

function formatScore(score) {
  return `score ${score}`;
}

function cite(sourceIds) {
  if (!sourceIds || sourceIds.length === 0) return 'No source';
  return sourceIds.map((id) => `[${id.toUpperCase()}]`).join(' ');
}

function renderList(items, formatter, emptyText) {
  if (items.length === 0) return `- ${emptyText}`;
  return items.map(formatter).join('\n');
}

export function renderMarkdown(brief) {
  const lines = [];
  lines.push(`# ${brief.title}`);
  lines.push('');
  lines.push(`Prepared by: ${brief.prepared_by}`);
  if (brief.prepared_for) lines.push(`Prepared for: ${brief.prepared_for}`);
  lines.push(`Date: ${brief.prepared_at}`);
  lines.push('');
  lines.push(`## Objective`);
  lines.push('');
  lines.push(brief.objective);
  if (brief.buyer_context) {
    lines.push('');
    lines.push(`Buyer context: ${brief.buyer_context}`);
  }
  if (brief.questions.length > 0) {
    lines.push('');
    lines.push(`## Questions`);
    lines.push('');
    lines.push(renderList(brief.questions, (question) => `- ${question}`, 'No questions supplied.'));
  }
  lines.push('');
  lines.push(`## Executive Summary`);
  lines.push('');
  lines.push(renderList(brief.summary, (item) => `- ${item}`, 'No ranked summary available.'));
  lines.push('');
  lines.push(`## Ranked Findings`);
  lines.push('');
  lines.push(renderList(brief.findings, (item) => {
    return `- **${item.label}** (${formatScore(item.score)}, impact ${item.impact}/5, confidence ${item.confidence}/5): ${item.claim} ${cite(item.source_ids)}`;
  }, 'No findings supplied.'));
  lines.push('');
  lines.push(`## Option Ranking`);
  lines.push('');
  lines.push(renderList(brief.options, (item, index) => {
    return `${index + 1}. **${item.label}** (${formatScore(item.score)}): ${item.claim} ${cite(item.source_ids)}`;
  }, 'No options supplied.'));
  lines.push('');
  lines.push(`## Action Plan`);
  lines.push('');
  lines.push(renderList(brief.actions, (item) => {
    const meta = [item.owner && `owner ${item.owner}`, item.due && `due ${item.due}`, item.priority && item.priority].filter(Boolean).join(', ');
    return `- **${item.label}**${meta ? ` (${meta})` : ''}: ${item.claim} ${cite(item.source_ids)}`;
  }, 'No actions supplied.'));
  lines.push('');
  lines.push(`## Risk Log`);
  lines.push('');
  lines.push(renderList(brief.risks, (item) => {
    const mitigation = item.mitigation ? ` Mitigation: ${item.mitigation}` : '';
    return `- **${item.risk}** (severity ${item.severity}/5, likelihood ${item.likelihood}/5).${mitigation} ${cite(item.source_ids)}`;
  }, 'No risks supplied.'));
  lines.push('');
  lines.push(`## Evidence Gaps`);
  lines.push('');
  lines.push(renderList(brief.evidence_gaps, (gap) => `- ${gap}`, 'No known gaps after validation.'));
  lines.push('');
  lines.push(`## Sources`);
  lines.push('');
  lines.push(renderList(brief.sources, (source) => {
    const observed = source.observed ? `, observed ${source.observed}` : '';
    const note = source.notes.length > 0 ? ` ${source.notes[0]}` : '';
    const url = source.url ? ` ${source.url}` : '';
    return `- **[${source.id.toUpperCase()}] ${source.title}** (${source.publisher}, ${source.reliability}${observed}).${url}${note}`;
  }, 'No sources supplied.'));
  lines.push('');
  return `${lines.join('\n')}\n`;
}

function csvEscape(value) {
  const string = String(value ?? '');
  if (!/[",\n]/.test(string)) return string;
  return `"${string.replaceAll('"', '""')}"`;
}

export function renderCsv(brief) {
  const rows = [['type', 'id', 'label', 'score', 'claim_or_note', 'sources']];
  for (const item of brief.findings) {
    rows.push(['finding', item.id, item.label, item.score, item.claim, item.source_ids.join(';')]);
  }
  for (const item of brief.options) {
    rows.push(['option', item.id, item.label, item.score, item.claim, item.source_ids.join(';')]);
  }
  for (const item of brief.actions) {
    rows.push(['action', item.id, item.label, item.score, item.claim, item.source_ids.join(';')]);
  }
  for (const source of brief.sources) {
    rows.push(['source', source.id, source.title, '', source.url, source.id]);
  }
  return `${rows.map((row) => row.map(csvEscape).join(',')).join('\n')}\n`;
}

export function renderBrief(input, format = 'markdown') {
  const brief = buildEvidenceBrief(input);
  if (format === 'json') return `${JSON.stringify(brief, null, 2)}\n`;
  if (format === 'csv') return renderCsv(brief);
  if (format === 'markdown' || format === 'md') return renderMarkdown(brief);
  throw new Error(`Unsupported format: ${format}`);
}

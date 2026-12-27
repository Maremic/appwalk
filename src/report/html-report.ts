import { describeOutcome, type ExecutionReport } from './contract.js';
import { escapeHtml, formatDate, formatDuration, metaRow, summarizeReason } from './html-report-format.js';
import { renderCase, renderRunDetail } from './html-report-persona-view.js';
import { renderCoverageView } from './html-report-coverage-view.js';
import { REPORT_CSS } from './html-report-css.js';

/**
 * Renders report.html — an investigation board (persona case files -> flow evidence -> findings)
 * over the same `ExecutionReport` data that drives report.json.
 */

/** The problems that are not about one flow: unreadable evidence records and flows that could not become tests. */
function renderIssues(report: ExecutionReport): string {
  if (report.issues.length === 0) return '';
  return report.issues
    .map((issue) => {
      const where =
        issue.source === 'evidence' && issue.line !== undefined ? `evidence line ${issue.line}` : issue.source;
      return `<div class="note ${issue.severity === 'error' ? 'critical' : 'warning'}"><span class="eyebrow">${escapeHtml(where)}</span><span>${escapeHtml(issue.message)}</span></div>`;
    })
    .join('\n  ');
}

/** Every reported problem in one place, confirmed ones first, each linked to the flow that shows how it was reached. */
function renderFindings(report: ExecutionReport): string {
  const group = (status: 'confirmed' | 'suspected', heading: string, note: string): string => {
    const findings = report.findings.filter((finding) => finding.status === status);
    if (findings.length === 0) return '';
    const items = findings.map((finding) => {
      const runIndex = report.runs.findIndex((run) => run.id === finding.runId);
      const run = report.runs[runIndex];
      const flowId = `${finding.runId}-flow-${finding.flowIndex + 1}`;
      const title = run?.flows.find((flow) => flow.id === flowId)?.title ?? `Flow ${finding.flowIndex + 1}`;
      return `<li><a href="#${escapeHtml(flowId)}" data-open-case="run-${runIndex}">${escapeHtml(title)}</a> <span class="chip muted">${escapeHtml(run?.persona ?? finding.runName)}</span><div>${escapeHtml(summarizeReason(finding.summary))}</div></li>`;
    });
    return `<div class="finding-group ${status}"><h2>${heading} (${findings.length})</h2><p>${note}</p><ul>${items.join('')}</ul></div>`;
  };
  const groups = [
    group('confirmed', 'Confirmed findings', 'The agent reported a problem and replay reproduced the evidence for it.'),
    group(
      'suspected',
      'Suspected problems to check',
      'The agent described a problem that replay did not confirm. Check each one by hand; it may not be a bug.',
    ),
  ].join('');
  return groups ? `<section class="findings" aria-label="Findings">${groups}</section>` : '';
}

export function renderHtmlReport(report: ExecutionReport): string {
  const stamp = describeOutcome(report);
  const cases = report.runs.map((run, index) => renderCase(run, index, index === 0)).join('');
  const details = report.runs.map((run, index) => renderRunDetail(run, index, index === 0)).join('');

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(report.url)} — execution report</title>
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght@0,9..144,450;0,9..144,560;0,9..144,650;1,9..144,500&family=IBM+Plex+Sans:wght@400;500;600&family=IBM+Plex+Mono:wght@400;500&display=swap">
<style>
${REPORT_CSS}
</style>
</head>
<body>
<div class="page">
  <div class="run-head">
    <div>
      <div class="eyebrow">Execution</div>
      <h1>${escapeHtml(report.url)}</h1>
      ${metaRow([
        `<span class="chip muted">${escapeHtml(report.command)}</span>`,
        `<span class="mono">${formatDate(report.startedAt)}</span>`,
        `duration <span class="mono">${escapeHtml(formatDuration(report.startedAt, report.completedAt))}</span>`,
      ])}
      <div class="execution-id">execution <span class="mono">${escapeHtml(report.executionId)}</span></div>
    </div>
    <div class="stamp ${stamp.tone}"><span class="dot"></span>${escapeHtml(stamp.label)}</div>
  </div>

  <div class="stats">
    <div class="stat"><div class="n mono">${report.summary.runs}</div><div class="l">personas run</div></div>
    <div class="stat"><div class="n mono">${report.summary.flowsFound}</div><div class="l">flows discovered</div></div>
    <div class="stat"><div class="n mono">${report.summary.replayConfirmed}</div><div class="l">replay-confirmed</div></div>
    <div class="stat"><div class="n mono">${report.summary.generatedTests}</div><div class="l">tests generated</div></div>
    <div class="stat"><div class="n mono">${report.summary.confirmedFindings}</div><div class="l">findings confirmed</div></div>
    <div class="stat"><div class="n mono">${report.summary.suspectedFindings}</div><div class="l">suspected problems</div></div>
    <div class="stat"><div class="n mono">${report.summary.needsReview}</div><div class="l">needs review</div></div>
  </div>

  ${renderIssues(report)}

  ${renderFindings(report)}

  <nav class="top-tabs" role="tablist" aria-label="Report views">
    <button class="top-tab" data-view="view-coverage" aria-current="true">Coverage</button>
    <button class="top-tab" data-view="view-personas" aria-current="false">Personas</button>
  </nav>

  ${renderCoverageView(report)}

  <section id="view-personas" hidden>
    <div class="board">
      <nav class="case-list" role="tablist" aria-label="Personas">${cases}</nav>
      <div class="detail">${details}</div>
    </div>
  </section>

  <footer class="page-foot">
    <span>report.html</span>
    <span>generated by appwalk</span>
  </footer>
</div>

<script>
  document.querySelectorAll('.top-tab').forEach(function(tab){
    tab.addEventListener('click', function(){
      document.querySelectorAll('.top-tab').forEach(function(t){ t.setAttribute('aria-current','false'); });
      tab.setAttribute('aria-current','true');
      document.getElementById('view-coverage').hidden = tab.dataset.view !== 'view-coverage';
      document.getElementById('view-personas').hidden = tab.dataset.view !== 'view-personas';
    });
  });
  document.querySelectorAll('[data-open-case]').forEach(function(link){
    link.addEventListener('click', function(){
      document.querySelector('[data-view="view-personas"]').click();
      document.querySelector('[data-case="' + link.dataset.openCase + '"]').click();
    });
  });
  document.querySelectorAll('.case').forEach(function(btn){
    btn.addEventListener('click', function(){
      document.querySelectorAll('.case').forEach(function(b){ b.setAttribute('aria-current','false'); });
      btn.setAttribute('aria-current','true');
      document.querySelectorAll('.persona-detail').forEach(function(p){ p.hidden = true; });
      document.getElementById(btn.dataset.case).hidden = false;
    });
  });
</script>
</body>
</html>`;
}

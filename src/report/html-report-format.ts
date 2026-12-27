import { stripTerminalControls } from '../security/terminal-controls.js';

export function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function cleanDiagnostic(value: string): string {
  return stripTerminalControls(value.replace(/\r\n?/g, '\n').replace(/\ufffd\[[0-?]*[ -/]*[@-~]/g, '')).trim();
}

/** A Playwright error carries the human-readable reason on its first line, then a "Call log:"
 * trace (locator resolution, retry attempts, the full outerHTML of the element) meant for a
 * terminal or evidence.jsonl, not this report. Keep only the sentence a reader can act on. */
export function summarizeReason(value: string): string {
  const cleaned = cleanDiagnostic(value);
  const [firstLine] = cleaned.split(/\n\s*Call log:/i);
  return (firstLine ?? cleaned).trim();
}

export function plural(count: number, noun: string, many = `${noun}s`): string {
  return `${count} ${count === 1 ? noun : many}`;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function formatDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return escapeHtml(iso);
  const time = date.toISOString().slice(11, 16);
  return `${date.getUTCDate()} ${MONTHS[date.getUTCMonth()]} ${date.getUTCFullYear()}, ${time} UTC`;
}

export function formatDuration(startedAt: string, completedAt: string): string {
  const ms = new Date(completedAt).getTime() - new Date(startedAt).getTime();
  if (!Number.isFinite(ms) || ms < 0) return 'unavailable';
  if (ms < 1000) return `${Math.round(ms)}ms`;
  const totalSeconds = Math.round(ms / 1000);
  if (totalSeconds < 60) return `${totalSeconds}s`;
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}m ${String(seconds).padStart(2, '0')}s`;
}

/** The colour of an expectation outcome: met passes, violated fails, the rest says nothing either way. */
export function expectationTone(status: 'met' | 'violated' | 'unknown' | 'unchecked'): string {
  return status === 'met' ? 'success' : status === 'violated' ? 'critical' : 'muted';
}

/** A locator as a person would say it: the accessible name and the role. The locator itself stays in the tooltip; one
 * that is not a plain role or text locator is shown as it is. */
export function renderTarget(target: string): string {
  const role = /^role=([\w-]+)\[name="((?:[^"\\]|\\.)*)"(?: [is])?\]$/.exec(target);
  const text = role ? undefined : /^text=(?:"((?:[^"\\]|\\.)*)"|([^"'/>][^>]*))$/.exec(target);
  const name = role?.[2] ?? text?.[1] ?? text?.[2];
  if (!name) return `<code>${escapeHtml(target)}</code>`;
  const shown = name.replace(/\\(.)/g, '$1');
  return `<b class="target" title="${escapeHtml(target)}">${escapeHtml(shown)}</b> <span class="muted">${escapeHtml(role?.[1] ?? 'text')}</span>`;
}

/** Generated code, with its strings set apart. */
export function renderCode(code: string): string {
  const html = escapeHtml(code).replace(/&#39;(?:\\.|(?!&#39;).)*&#39;/g, (match) => `<i>${match}</i>`);
  return `<pre class="code">${html}</pre>`;
}

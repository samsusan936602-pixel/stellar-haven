const fs = require('node:fs/promises');
const path = require('node:path');

const REPORT_DECISIONS = new Set(['publish', 'review', 'reject']);

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function decisionCounts(entries = []) {
  return entries.reduce((counts, entry) => {
    const decision = entry?.decision;
    if (decision === 'publish' || decision === 'review' || decision === 'reject') counts[decision] += 1;
    return counts;
  }, { publish: 0, review: 0, reject: 0 });
}

function reportEntries(entries = []) {
  if (!Array.isArray(entries)) return [];
  return entries.filter((entry) => REPORT_DECISIONS.has(entry?.decision)
    && typeof entry.title === 'string' && entry.title.trim());
}

function renderHtmlReport(report = {}) {
  const entries = reportEntries(report.entries);
  const counts = decisionCounts(entries);
  const rows = entries.map((entry) => `<tr><td>${escapeHtml(entry.slug)}</td><td>${escapeHtml(entry.title)}</td><td>${escapeHtml(entry.platform)}</td><td>${escapeHtml(entry.score)}</td><td>${escapeHtml(entry.decision)}</td></tr>`).join('');
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Product sourcing report</title></head><body><h1>Product sourcing: ${escapeHtml(report.runId)}</h1><p>Publish: ${counts.publish} · Review: ${counts.review} · Reject: ${counts.reject}</p><table><thead><tr><th>Slug</th><th>Title</th><th>Platform</th><th>Score</th><th>Decision</th></tr></thead><tbody>${rows}</tbody></table></body></html>\n`;
}

async function writeReport(runDir, report) {
  const reportData = { ...(report || {}), entries: reportEntries(report?.entries) };
  await fs.mkdir(runDir, { recursive: true });
  await Promise.all([
    fs.writeFile(path.join(runDir, 'report.json'), `${JSON.stringify(reportData, null, 2)}\n`),
    fs.writeFile(path.join(runDir, 'report.html'), renderHtmlReport(reportData)),
  ]);
}

module.exports = { decisionCounts, escapeHtml, renderHtmlReport, reportEntries, writeReport };

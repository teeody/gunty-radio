// Stream health checker for Gunty Radio.
// For every station URL + altUrl, verify: HTTP reachability, real audio stream,
// decodable audio (3s decode test), and capture ICY metadata when present.
import { execFile } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';

const SRC = process.argv[2] || 'index.html';
const OUT = process.argv[3] || '/tmp/opencode/stream-report.json';

const html = readFileSync(SRC, 'utf8');
const m = html.match(/const stations = (\[[\s\S]*?\n\]);/);
if (!m) { console.error('could not find stations array'); process.exit(1); }
const stations = eval(m[1]);

function run(cmd, args, timeoutMs) {
  return new Promise((resolve) => {
    execFile(cmd, args, { timeout: timeoutMs, maxBuffer: 32 * 1024 * 1024 },
      (err, stdout, stderr) => resolve({ err, stdout: stdout || '', stderr: stderr || '' }));
  });
}

async function httpHead(url) {
  // GET a few KB to inspect status + content-type + ICY headers, following redirects.
  const r = await run('curl', [
    '-sSL', '-o', '/dev/null', '-D', '-', '--max-time', '12',
    '-A', 'GuntyRadio-Checker/1.0', url,
  ], 15000);
  const raw = r.stdout || '';
  const blocks = raw.split(/\r?\n\r?\n/).filter(Boolean);
  const last = blocks[blocks.length - 1] || '';
  const headers = {};
  for (const line of last.split(/\r?\n/).slice(1)) {
    const i = line.indexOf(':');
    if (i > 0) headers[line.slice(0, i).trim().toLowerCase()] = line.slice(i + 1).trim();
  }
  const statusMatch = last.match(/HTTP\/[\d.]+\s+(\d+)/);
  return { status: statusMatch ? Number(statusMatch[1]) : null, headers };
}

async function checkUrl(url) {
  const t0 = Date.now();
  const result = { url, ok: false, httpStatus: null, contentType: null,
    codec: null, sampleRate: null, channels: null, format: null,
    icyName: null, icyGenre: null, streamTitle: null, bitrate: null,
    probeOk: false, decodeOk: false, ms: 0, error: null, warnings: [] };

  // 1) HTTP layer
  try {
    const h = await httpHead(url);
    result.httpStatus = h.status;
    result.contentType = h.headers['content-type'] || null;
    result.icyName = h.headers['icy-name'] || null;
    result.icyGenre = h.headers['icy-genre'] || null;
    result.bitrate = h.headers['icy-br'] || h.headers['content-bitrate'] || null;
    if (result.contentType && /text\/html|application\/json/i.test(result.contentType))
      result.warnings.push('serves ' + result.contentType + ' instead of audio');
    if (h.status && h.status >= 400) result.warnings.push('HTTP ' + h.status);
  } catch (e) { result.warnings.push('http check failed: ' + e.message); }

  // 2) ffprobe: is there a real audio stream?
  const probe = await run('ffprobe', [
    '-v', 'error', '-rw_timeout', '15000000',
    '-show_entries', 'stream=codec_name,codec_type,sample_rate,channels',
    '-show_entries', 'format=format_name', '-show_entries', 'format_tags',
    '-of', 'json', url,
  ], 25000);
  try {
    const j = JSON.parse(probe.stdout);
    const audio = (j.streams || []).find(s => s.codec_type === 'audio');
    if (audio) {
      result.probeOk = true;
      result.codec = audio.codec_name || null;
      result.sampleRate = audio.sample_rate ? Number(audio.sample_rate) : null;
      result.channels = audio.channels ? Number(audio.channels) : null;
      result.format = (j.format && j.format.format_name) || null;
      const tags = (j.format && j.format.tags) || {};
      result.icyName = result.icyName || tags['icy-name'] || tags.title || null;
      result.icyGenre = result.icyGenre || tags['icy-genre'] || null;
      result.streamTitle = tags.StreamTitle || tags.Title || null;
    } else {
      result.warnings.push('no audio stream in probe');
    }
  } catch { result.warnings.push('ffprobe output unparseable'); }
  if (probe.err && !result.probeOk) result.warnings.push('ffprobe: ' + (probe.stderr.trim().split('\n')[0] || probe.err.message));

  // 3) decode test: actually pull ~4s of audio and decode it.
  const dec = await run('ffmpeg', [
    '-v', 'error', '-rw_timeout', '15000000', '-t', '4', '-i', url,
    '-map', '0:a:0', '-f', 'null', '-',
  ], 30000);
  result.decodeOk = !dec.err && !/error/i.test(dec.stderr);
  if (!result.decodeOk) {
    const line = dec.stderr.trim().split('\n').filter(Boolean).slice(-1)[0] || (dec.err && dec.err.message) || 'decode failed';
    result.warnings.push('decode: ' + line.slice(0, 160));
  }

  result.ok = result.probeOk && result.decodeOk &&
    (result.httpStatus === null || (result.httpStatus >= 200 && result.httpStatus < 400)) &&
    !result.warnings.some(w => /serves text\/html|serves application\/json/i.test(w));
  result.ms = Date.now() - t0;
  return result;
}

// simple concurrency pool
async function pool(items, size, fn) {
  const out = new Array(items.length);
  let i = 0;
  async function worker() {
    while (i < items.length) {
      const idx = i++;
      out[idx] = await fn(items[idx], idx);
    }
  }
  await Promise.all(Array.from({ length: size }, worker));
  return out;
}

// build task list
const tasks = [];
for (const s of stations) {
  const urls = [s.url, ...(s.altUrls || [])];
  urls.forEach((u, k) => tasks.push({ stationId: s.id, name: s.name, kind: k === 0 ? 'primary' : 'alt', url: u }));
}

console.error(`Checking ${tasks.length} stream URLs across ${stations.length} stations...`);
const results = await pool(tasks, 8, async (t) => ({ ...t, ...(await checkUrl(t.url)) }));

// group by station
const byStation = stations.map(s => {
  const mine = results.filter(r => r.stationId === s.id);
  const primary = mine.find(r => r.kind === 'primary');
  const alts = mine.filter(r => r.kind === 'alt');
  const anyOk = mine.some(r => r.ok);
  return { id: s.id, name: s.name, filter: s.filter,
    primaryOk: !!(primary && primary.ok), anyOk,
    primary: primary, alts };
});

const report = { generatedAt: new Date().toISOString(), stationCount: stations.length,
  urlCount: tasks.length, results, byStation };
writeFileSync(OUT, JSON.stringify(report, null, 2));

// console summary
for (const st of byStation) {
  const mark = st.anyOk ? (st.primaryOk ? 'OK  ' : 'ALT ') : 'FAIL';
  console.log(`${mark} ${st.id}  (${st.name})`);
  for (const r of [st.primary, ...st.alts].filter(Boolean)) {
    const kind = r.kind === 'primary' ? '  * ' : '  + ';
    console.log(`${kind}${r.ok ? 'ok' : 'XX'} ${r.url}` +
      (r.codec ? ` [${r.codec}${r.sampleRate ? ' ' + r.sampleRate + 'Hz' : ''}${r.channels ? ' ' + r.channels + 'ch' : ''}]` : '') +
      ` http=${r.httpStatus ?? '-'} ${r.ms}ms` +
      (r.icyName ? ` icy="${r.icyName}"` : '') +
      (r.warnings.length ? `  WARN: ${r.warnings.join(' | ')}` : ''));
  }
}
const okStations = byStation.filter(s => s.anyOk).length;
console.log(`\nStations with at least one working stream: ${okStations}/${stations.length}`);
console.log(`Report written to ${OUT}`);

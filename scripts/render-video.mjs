#!/usr/bin/env node
// Render a deterministic canvas page to MP4, frame by frame, in parallel headless browsers.
// Page contract: window.videoSource = { duration, canvas, renderFrame(seconds) }.
//   node scripts/render-video.mjs --dir <page folder> --out video.mp4 [--audio file.wav] [--fps 30] [--workers 3] [--crf 17] [--query scale=1]
//   node scripts/render-video.mjs --dir <page folder> --out <folder> --stills 1,2.5,40
// Exit 0 ok, 1 page/encode failure, 2 usage. It records what the browser drew; it never judges it.
import { createServer } from 'node:http';
import { readFile, mkdir, writeFile, rm, mkdtemp } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)('playwright');
const arg = {}; for (let i = 2; i < process.argv.length; i += 2) arg[process.argv[i].replace(/^--/, '')] = process.argv[i + 1];
if (!arg.dir || !arg.out) { console.error('usage: render-video.mjs --dir <page folder> --out <file.mp4|folder> [--audio f] [--fps n] [--workers n] [--crf n] [--query q] [--stills t,t]'); process.exit(2); }
const root = path.resolve(arg.dir), fps = Number(arg.fps || 30), workers = Number(arg.workers || 3);
const types = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.woff2': 'font/woff2', '.wav': 'audio/wav', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg' };
const server = createServer(async (q, r) => {
  const file = path.join(root, decodeURIComponent(new URL(q.url, 'http://x').pathname).replace(/\/$/, '/index.html'));
  try { if (!file.startsWith(root + path.sep)) throw 0; const b = await readFile(file); r.writeHead(200, { 'content-type': types[path.extname(file)] || 'application/octet-stream' }).end(b); } catch { r.writeHead(404).end(); }
}).listen(0, '127.0.0.1'); await once(server, 'listening');

async function open() {
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), page = await browser.newPage();
  const errors = []; page.on('pageerror', e => errors.push(e.message)); page.on('console', m => m.type() === 'error' && !/favicon|404/.test(m.text()) && errors.push(m.text()));
  await page.goto(`http://127.0.0.1:${server.address().port}/?${arg.query || ''}`);
  try { await page.waitForFunction(() => window.videoSource, null, { timeout: 60000 }); } catch { throw new Error(`page never became ready: ${errors.join(' | ')}`); }
  const frame = async t => { const b = await page.evaluate(x => { const v = window.videoSource; v.renderFrame(x); return v.canvas.toDataURL('image/jpeg', .96); }, t); if (errors.length) throw new Error(errors.join(' | ')); return Buffer.from(b.slice(23), 'base64'); };
  return { browser, page, frame };
}
const ffmpeg = args => { const p = spawn('ffmpeg', ['-v', 'error', '-y', ...args], { stdio: ['pipe', 'inherit', 'inherit'] }); p.finished = once(p, 'close').then(([c]) => { if (c) throw new Error(`ffmpeg exited ${c}`); }); return p; };

try {
  if (arg.stills) {
    await mkdir(arg.out, { recursive: true }); const times = arg.stills.split(',').map(Number);
    await Promise.all(Array.from({ length: Math.min(workers, times.length) }, async (_, w) => { const s = await open(); for (let i = w; i < times.length; i += workers) { const a = Date.now(); await writeFile(path.join(arg.out, `t${times[i].toFixed(2).padStart(6, '0')}.jpg`), await s.frame(times[i])); console.log(times[i], `${Date.now() - a} ms`); } await s.browser.close(); }));
  } else {
    const tmp = await mkdtemp(path.join(tmpdir(), 'render-video-')), probe = await open(), duration = Number(arg.duration || await probe.page.evaluate(() => window.videoSource.duration)); await probe.browser.close();
    const total = Math.round(duration * fps), chunk = 90, jobs = Array.from({ length: Math.ceil(total / chunk) }, (_, i) => i), started = Date.now(); let done = 0;
    await Promise.all(Array.from({ length: workers }, async () => {
      const s = await open();
      for (let j; (j = jobs.shift()) !== undefined;) {
        const enc = ffmpeg(['-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', String(fps), '-i', '-', '-vf', 'scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-c:v', 'libx264', '-preset', 'fast', '-crf', arg.crf || '17', '-threads', '1', path.join(tmp, `${String(j).padStart(4, '0')}.mp4`)]);
        for (let i = j * chunk; i < Math.min(total, (j + 1) * chunk); i++) if (!enc.stdin.write(await s.frame(i / fps))) await once(enc.stdin, 'drain');
        enc.stdin.end(); await enc.finished; done++; console.log(`${done}/${Math.ceil(total / chunk)} chunks, ${((Date.now() - started) / 1000).toFixed(0)} s`);
      }
      await s.browser.close();
    }));
    await writeFile(path.join(tmp, 'list.txt'), Array.from({ length: Math.ceil(total / chunk) }, (_, i) => `file '${String(i).padStart(4, '0')}.mp4'`).join('\n'));
    await mkdir(path.dirname(path.resolve(arg.out)), { recursive: true });
    await ffmpeg(['-f', 'concat', '-i', path.join(tmp, 'list.txt'), ...(arg.audio ? ['-i', arg.audio, '-map', '0:v', '-map', '1:a', '-c:a', 'aac', '-b:a', '256k', '-shortest'] : []), '-c:v', 'copy', '-movflags', '+faststart', arg.out]).finished;
    await rm(tmp, { recursive: true });
  }
} catch (e) { console.error(e.message); process.exitCode = 1; } finally { server.close(); }
if (process.exitCode) process.exit(1);

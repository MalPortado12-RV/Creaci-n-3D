// Graba video.html cuadro a cuadro y lo une con la banda sonora.
// Uso: node video/grabar.mjs CARPETA salida.mp4 [--desde N --hasta N] [--muestra t1,t2,…]
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createServer } from 'vite';

const { chromium } = createRequire(import.meta.url)('playwright');
const [carpeta, destino] = process.argv.slice(2);
const op = n => { const i = process.argv.indexOf('--' + n); return i < 0 ? null : process.argv[i + 1]; };
const dir = resolve(carpeta);
const raiz = resolve(import.meta.dirname, '..');
const vite = await createServer({ root: raiz, logLevel: 'error', server: { port: 0, host: '127.0.0.1', watch: null, hmr: false, fs: { allow: [raiz, dir] } } });
await vite.listen();
const url = `http://127.0.0.1:${vite.httpServer.address().port}/video.html?guion=/@fs${dir}/guion.json`;
const nav = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const pag = await nav.newPage({ viewport: { width: 540, height: 960 }, deviceScaleFactor: 2 });
pag.on('pageerror', e => { console.error(e.message); process.exitCode = 1; });
await pag.goto(url);
await pag.waitForFunction('window.__sceneReady===true', null, { timeout: 90000 });
const { fps, duracion } = await pag.evaluate(() => ({ fps: __guion.fps, duracion: __guion.duracion }));
const foto = async () => pag.screenshot({ type: 'jpeg', quality: 95, timeout: 60000 });

if (op('muestra')) {
  const t0 = Date.now();
  for (const s of op('muestra').split(',')) {
    // asienta la pose del gesto antes de la foto
    await pag.evaluate(n => { for (let i = Math.max(0, n - 90); i < n; i++) __cuadro(i, true); __cuadro(n); }, Math.round(s * fps));
    writeFileSync(resolve(dir, `m${s}.jpg`), await foto());
  }
  console.log('ms', Date.now() - t0);
} else {
  const total = Math.floor(duracion * fps), desde = +(op('desde') ?? 0), hasta = Math.min(total, +(op('hasta') ?? total));
  const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(fps), '-c:v', 'mjpeg', '-i', '-',
    '-c:v', 'libx264', '-preset', 'medium', '-crf', '17', '-pix_fmt', 'yuv420p', '-threads', '1', resolve(destino)], { stdio: ['pipe', 'inherit', 'inherit'] });
  // el tramo reproduce lo anterior sin pintar para llegar con la misma pose
  await pag.evaluate(n => { for (let i = 0; i < n; i++) window.__cuadro(i, true); }, desde);
  const t0 = Date.now();
  for (let i = desde; i < hasta; i++) {
    await pag.evaluate(n => __cuadro(n), i);
    if (!ff.stdin.write(await foto())) await once(ff.stdin, 'drain');
    if ((i - desde) % 60 === 59) console.log(i + 1, '/', hasta, Math.round((Date.now() - t0) / (i - desde + 1)), 'ms/cuadro');
  }
  ff.stdin.end();
  await once(ff, 'close');
}
await nav.close();
await vite.close();

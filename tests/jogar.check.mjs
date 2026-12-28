// Verifica o inicializador nas quatro situações, sem abrir o navegador. Uso: node tests/jogar.check.mjs
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
const wait = ms => new Promise(r => setTimeout(r, ms));
const env = { ...process.env, SEM_NAVEGADOR: '1', PORTA: '4280' }, kids = [];
const run = () => { const p = spawn(process.execPath, ['tools/jogar.mjs'], { env }); p.out = ''; p.code = null; p.stdout.on('data', d => (p.out += d)); p.stderr.on('data', d => (p.out += d)); p.on('exit', c => (p.code = c)); kids.push(p); return p; };
const until = async p => { for (let i = 0; i < 150 && !/http:/.test(p.out) && p.code === null; i++) await wait(100); await wait(400); return p.out.trim().split('\n')[0]; };
let bad = 0; const check = (name, ok, info) => { console.log(`${ok ? 'OK   ' : 'FALHA'} ${name}: ${info}`); if (!ok) bad++; };
try {
  const a = run(), l1 = await until(a); check('primeira abertura', /Jogo aberto.*4280/.test(l1), l1);
  const b = run(), l2 = await until(b); check('já estava aberto', /já estava aberto.*4280/.test(l2) && b.code === 0, l2);
  a.kill(); await wait(600);
  const other = createServer((_, r) => r.end('outro programa')); await new Promise(r => other.listen(4280, '127.0.0.1', r));
  const c = run(), l3 = await until(c); check('porta ocupada', /Jogo aberto.*4281/.test(l3), l3);
  check('responde', (await fetch('http://127.0.0.1:4281/')).ok, 'HTTP 200'); other.close(); other.closeAllConnections();
} finally { for (const k of kids) k.kill(); }
process.exit(bad ? 1 : 0);

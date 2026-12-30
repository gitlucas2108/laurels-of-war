// Abre o protótipo. Se já houver um servidor dele aberto, reaproveita; se a porta
// estiver ocupada por outro programa, usa a próxima livre.
import { spawn } from 'node:child_process';
import { createServer } from 'node:net';
import { build, preview } from 'vite';

const HOST = '127.0.0.1', open = !process.env.SEM_NAVEGADOR, FIRST = Number(process.env.PORTA) || 4180;
const browse = url => open && spawn('cmd', ['/c', 'start', '', url], { stdio: 'ignore', detached: true }).unref();
// Tenta mais de uma vez: logo após a montagem, o servidor aberto pode demorar a responder.
const ours = async port => {
  for (let i = 0; i < 3; i++) {
    try { return (await (await fetch(`http://${HOST}:${port}/`, { signal: AbortSignal.timeout(4000) })).text()).includes('<title>Laurels of War: prot'); }
    catch (e) { if (e.cause?.code === 'ECONNREFUSED') return false; await new Promise(r => setTimeout(r, 300)); }
  }
  return false;
};
const free = port => new Promise(r => { const s = createServer(); s.once('error', () => r(false)); s.listen(port, HOST, () => s.close(() => r(true))); });

await build({ logLevel: 'error' });
// Só dez portas: a 4190 é bloqueada pelos navegadores.
for (let port = FIRST; port < FIRST + 10; port++) {
  const url = `http://${HOST}:${port}/`;
  if (await ours(port)) {
    console.log(`\n  O jogo já estava aberto em ${url}\n  Abri no navegador. Esta janela pode ser fechada.`); browse(url); process.exit(0);
  }
  if (!(await free(port))) continue;
  await preview({ logLevel: 'error', preview: { host: HOST, port, strictPort: true } });
  console.log(`\n  Jogo aberto em ${url}\n  Mantenha esta janela aberta enquanto joga. Para encerrar, feche-a.`); browse(url);
  break;
}

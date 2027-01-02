// Mostra a tela de abertura antes de baixar e montar o jogo, que ocupa o navegador por alguns segundos.
const bar = document.getElementById('loadbar')!, text = document.getElementById('loadtext')!, screen = document.getElementById('load')!;
// Espera o navegador desenhar. O limite de tempo cobre a aba em segundo plano, que não desenha.
const painted = () => new Promise<void>(r => { let done = false; const go = () => { if (!done) { done = true; r(); } }; requestAnimationFrame(() => setTimeout(go)); setTimeout(go, 120); });
export async function step(label: string, part: number) {
  screen.className = 'show'; text.textContent = label; bar.style.width = Math.round(part * 100) + '%'; bar.parentElement!.setAttribute('aria-valuenow', String(Math.round(part * 100))); await painted();
}
export const loaded = () => { screen.className = ''; };

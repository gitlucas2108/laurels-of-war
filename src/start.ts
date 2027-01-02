import { step } from './boot';

step('Abrindo o jogo', 0.02).then(() => import('./main')).catch(e => {
  console.error(e); document.getElementById('loadtext')!.textContent = 'Não foi possível abrir o jogo. Recarregue a página; se continuar, atualize o navegador e o driver de vídeo.';
});

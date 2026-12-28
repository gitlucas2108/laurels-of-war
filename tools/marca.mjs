// Fotografa a marcação das tropas: escolhida, sob o cursor e de longe. Uso: node tools/marca.mjs
import fs from 'node:fs';
let t = fs.readFileSync('tests/novo-alvo.check.mjs', 'utf8').replaceAll('\r\n', '\n'); const i = t.indexOf('  const G = e =>'), j = t.indexOf('} finally');
t = t.slice(0, i) + `
  const cam = (x, z, d, p, y) => js(\`const v=__game.view;v.dist=\${d};v.pitch=\${p};v.yaw=\${y};v.target.set(\${x},0,\${z});return 1\`);
  const h = await js('const u=__game.snap().units.filter(u=>u.side===0&&u.type==="principes")[1];__game.view.selected.clear();__game.view.selected.add(u.id);return [u.x,u.z]');
  await ev('mouseMoved', 760, 60); await cam(h[0], h[1], 38, 0.42, 0.35); await wait(900); await shot('marca-perto.jpg'); await cam(h[0], h[1], 120, 0.55, 0); await wait(900); await shot('marca-longe.jpg'); ws.close();
` + t.slice(j); fs.writeFileSync('tests/_marca.mjs', t); await import('../tests/_marca.mjs'); fs.unlinkSync('tests/_marca.mjs');

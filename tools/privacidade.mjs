// Impede que dados pessoais e arquivos indevidos entrem no repositório.
// Uso: node tools/privacidade.mjs [--commits]
// Mostra só o arquivo, a linha e a regra. Nunca mostra o dado encontrado.
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { hostname, userInfo } from 'node:os';

const git = (...a) => { try { return execFileSync('git', a, { encoding: 'utf8', maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'ignore'] }); } catch { return ''; } };
const problems = [], add = (where, rule) => problems.push(`${where}: ${rule}`);
const anonymous = e => /@users\.noreply\.github\.com$|^noreply@(github|anthropic)\.com$/i.test(e);

// Termos deste computador: lidos na hora, para não ficarem escritos no código.
const local = new Set();
if (!process.env.CI) {
  const system = /^(public|p[úu]blico|default.*|all users|todos os.*|usu[áa]rio padr.*|administrator|administrador|desktop\.ini)$/i;
  const people = [userInfo().username, ...(existsSync('C:/Users') ? readdirSync('C:/Users').filter(n => !system.test(n)) : [])];
  // Nome inteiro, com qualquer separador, e primeiro nome. O sobrenome sozinho pode ser palavra comum.
  for (const name of people) {
    const parts = name.split(/[\s._-]+|(?<=[a-zà-ú])(?=[A-ZÀ-Ú])/);
    for (const t of [name, ...['', ' ', '.', '_', '-'].map(j => parts.join(j)), parts[0]]) if (t.length >= 4) local.add(t.toLowerCase());
  }
  local.add(hostname().toLowerCase());
  const mail = git('config', '--global', 'user.email').trim().toLowerCase(); if (mail && !anonymous(mail)) local.add(mail);
}
const login = /gitlucas2108/gi; // conta pública, dona do repositório

const rules = [
  ['caminho com nome de usuário', /(?:[a-z]:|\/[a-z])?[\\/]+Users[\\/]+(?!runner\b|Public\b)[^\\/\s"'`<>|]+|\/home\/(?!runner\b)[a-z][\w-]+/i],
  ['CPF', /\b\d{3}\.\d{3}\.\d{3}-\d{2}\b/],
  ['telefone', /\+55[\s(]*\d{2}[\s)]*9?\d{4}[-\s]?\d{4}\b|\(\d{2}\)\s?9?\d{4}-\d{4}\b/],
  ['chave ou senha', /\b(?:gh[pousr]_\w{30,}|github_pat_\w{30,}|AKIA[0-9A-Z]{16}|sk-[\w-]{30,})|-----BEGIN [A-Z ]*PRIVATE KEY-----/],
];
const email = /[\w.+-]+@[\w-]+(?:\.[\w-]+)*\.[a-z]{2,}/gi;
const forbidden = /\.(pdf|docx?|xlsx?|mp4|mkv|webm|mov|avi|cas|tga|dds|pack|zip|7z|rar|env)$/i, image = /\.(jpe?g|png|webp|gif|avif)$/i;
// Pasta nova na raiz só entra depois de incluída aqui: evita publicar material de referência por engano.
const folders = /^(\.githooks|\.github|docs|public|src|tests|tools)\//;
const metadata = ['Exif\0\0', 'http://ns.adobe.com/xap', 'Photoshop 3.0', 'eXIf', 'tEXt', 'iTXt', 'zTXt'];

const files = [...new Set(git('ls-files', '-z', '--cached', '--others', '--exclude-standard').split('\0').filter(Boolean))].filter(existsSync);
for (const f of files) {
  if (f.includes('/') && !folders.test(f)) add(f, 'pasta não prevista no repositório');
  if (forbidden.test(f)) add(f, 'tipo de arquivo não permitido');
  const data = readFileSync(f), name = f.replace(login, '').toLowerCase();
  if ([...local].some(t => name.includes(t))) add(f, 'dado deste computador no nome do arquivo');
  if (image.test(f)) {
    if (!f.startsWith('docs/imagens/')) add(f, 'imagem fora de docs/imagens');
    if (metadata.some(m => data.includes(m, 0, 'latin1'))) add(f, 'imagem com metadados');
    continue;
  }
  if (data.includes(0)) { add(f, 'arquivo binário não previsto'); continue; }
  data.toString('utf8').split('\n').forEach((raw, i) => {
    const line = raw.replace(login, ''), low = line.toLowerCase(), at = `${f}:${i + 1}`;
    for (const [rule, re] of rules) if (re.test(line)) add(at, rule);
    if ((raw.match(email) ?? []).some(e => !anonymous(e))) add(at, 'e-mail');
    if ([...local].some(t => low.includes(t))) add(at, 'dado deste computador');
  });
}
if (process.argv.includes('--commits')) for (const row of git('log', '--all', '--format=%h%x09%ae%x09%ce').split('\n').filter(Boolean)) {
  const [hash, author, committer] = row.split('\t');
  if (!anonymous(author) || !anonymous(committer)) add(`commit ${hash}`, 'autoria com e-mail pessoal');
}
if (!files.length) add('repositório', 'nenhum arquivo para conferir');
console.log(problems.length ? `Dados pessoais ou arquivos indevidos:\n  ${problems.join('\n  ')}` : `Nada pessoal encontrado em ${files.length} arquivos.`);
process.exit(problems.length ? 1 : 0);

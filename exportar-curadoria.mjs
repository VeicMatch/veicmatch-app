import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { chavesDoAnuncio } from './curadoria-identidade.cjs';

const pasta = process.argv[2];
function linhasLocais(nome) {
  const partes = readdirSync(pasta).sort().filter(arquivo => arquivo.startsWith(nome + '-') && arquivo.endsWith('.ndjson'));
  if (!partes.length) throw new Error('Arquivo de origem ausente: ' + nome);
  return partes.flatMap(arquivo => readFileSync(join(pasta, arquivo), 'utf8').trimEnd().split('\n').map(JSON.parse));
}

async function lerPlanilha(id, intervalo) {
  const token = process.env.VEICMATCH_SHEETS_ACCESS_TOKEN;
  if (!token || !id) throw new Error('Configure o acesso de leitura do Google Sheets e os IDs das duas planilhas.');
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(id)}/values/${encodeURIComponent(intervalo)}`;
  const resposta = await fetch(url + '?valueRenderOption=UNFORMATTED_VALUE', {
    headers: { Authorization: 'Bearer ' + token },
    signal: AbortSignal.timeout(45000)
  });
  if (!resposta.ok) throw new Error(`A leitura do intervalo ${intervalo} retornou HTTP ${resposta.status}.`);
  const { values } = await resposta.json();
  if (!values?.length) throw new Error('Intervalo sem dados: ' + intervalo);
  return values;
}

const central = process.env.VEICMATCH_CURADORIA_ID;
const motor = process.env.VEICMATCH_MOTOR_PERFIL_ID;
const [catalogoLido, justificativasLidas, anunciosLidos] = pasta
  ? ['catalogo', 'justificativas', 'anuncios'].map(linhasLocais)
  : await Promise.all([
    lerPlanilha(central, "'Catálogo'!A4:T"),
    lerPlanilha(central, "'Justificativas das notas'!A2:L"),
    lerPlanilha(motor, "'Anúncios'!A4:P").then(linhas => linhas.map(r => [r[0], r[8], r[14], r[15]]))
  ]);

function normalizar(valor) {
  return String(valor ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

const atributos = ['Economia', 'Manutenção', 'Espaço', 'Conforto', 'Segurança', 'Tecnologia', 'Desempenho', 'Design', 'Revenda'];
const colunaPorAtributo = new Map(atributos.map((nome, indice) => [normalizar(nome), indice + 11]));
const catalogo = new Map(catalogoLido.filter(linha => linha[0]).map(linha => [linha[0], linha]));
const fichas = Object.create(null);
const idPorChave = new Map();
const chavePorId = new Map();
for (const [id, ficha] of catalogo) {
  const [, marca, modelo, versao, ano, cambio, combustivel] = ficha;
  const partes = [marca + ' ' + modelo, versao, ano, cambio, combustivel].map(normalizar);
  if (partes.some(parte => !parte)) continue;
  const chave = partes.join('|');
  idPorChave.set(chave, idPorChave.has(chave) ? null : id);
  chavePorId.set(id, chave);
}
let publicados = 0;
for (const linha of justificativasLidas) {
  const [id, , , , , , , atributo, nota, texto, ressalva, fonte] = linha;
  const ficha = catalogo.get(id);
  const coluna = colunaPorAtributo.get(normalizar(atributo));
  const motivo = String(texto ?? '').trim();
  const referencia = String(fonte ?? '').trim();
  if (!ficha || !Number.isFinite(nota) || nota < 0 || nota > 10 || ficha[coluna] !== nota || !motivo || !referencia) continue;
  const notas = fichas[id] ??= Object.create(null);
  const nome = atributos[coluna - 11];
  const dado = { nota, motivo, ressalva: String(ressalva ?? '').trim(), fonte: referencia };
  if (notas[nome] && JSON.stringify(notas[nome]) !== JSON.stringify(dado)) throw new Error('Fundamentos conflitantes: ' + id + ' / ' + nome);
  if (!notas[nome]) publicados++;
  notas[nome] = dado;
}

const idsVinculados = new Map();
for (const [id, url, anuncio, status] of anunciosLidos) {
  if (!id || (status && !String(status).startsWith('Disponível'))) continue;
  for (const chave of chavesDoAnuncio(anuncio, url)) {
    if (idsVinculados.has(chave) && idsVinculados.get(chave) !== id) idsVinculados.set(chave, null);
    else idsVinculados.set(chave, id);
  }
}
const porAnuncio = Object.create(null);
for (const [chave, id] of idsVinculados) {
  porAnuncio[createHash('sha256').update(chave).digest('hex')] = id;
}

if (!publicados || !Object.keys(porAnuncio).length) throw new Error('Exportação vazia. Confira as abas de origem.');
const chavesAmbiguas = [...new Set(Object.keys(fichas).map(id => chavePorId.get(id))
  .filter(chave => idPorChave.get(chave) === null))];

writeFileSync(new URL('./motor-2/justificativas-das-notas.js', import.meta.url),
  '// Gerado a partir de Catálogo e Justificativas das notas da Central de Curadoria.\n' +
  'const fichasVeicMatch = ' + JSON.stringify(fichas, null, 2) + ';\n' +
  'const chavesVeicMatch = ' + JSON.stringify(Object.fromEntries([...idPorChave].filter(([, id]) => fichas[id]))) + ';\n' +
  'if (typeof module !== "undefined") module.exports = fichasVeicMatch;\n' +
  'else {\n' +
  '  window.veicMatchJustificativasDasNotas = Object.fromEntries(\n' +
  '    Object.entries(chavesVeicMatch).map(([chave, id]) => [chave, fichasVeicMatch[id]]));\n' +
  '  window.veicMatchChavesAmbiguas = new Set(' + JSON.stringify(chavesAmbiguas) + ');\n' +
  '}\n');
writeFileSync(new URL('./api/curadoria-anuncios.json', import.meta.url), JSON.stringify(porAnuncio) + '\n');
console.log({ fichas: Object.keys(fichas).length, justificativas: publicados, chavesSemAmbiguidade: [...idPorChave.values()].filter(id => fichas[id]).length, chavesDeAnuncio: Object.keys(porAnuncio).length });

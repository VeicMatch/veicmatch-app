const { catalogo } = require('../marcas-estoque.json');

const normalizar = texto => String(texto ?? '').normalize('NFD').replace(/\p{M}/gu, '')
  .toUpperCase().replace(/[^A-Z0-9]+/g, ' ').trim();

const aliases = {
  'GM - CHEVROLET': ['CHEVROLET', 'GM'],
  'VW - VOLKSWAGEN': ['VOLKSWAGEN', 'VW'],
  'KIA MOTORS': ['KIA'],
  'MERCEDES-BENZ': ['MERCEDES'],
  'CAOA CHANGAN': ['CAOACHANGAN'],
  'CAOA CHERY/CHERY': ['CHERY']
};
const prefixos = catalogo.flatMap(marca =>
  [marca, ...(aliases[marca] || [])].map(nome => [normalizar(nome), marca])
).sort(([a], [b]) => b.length - a.length);

function marcasDosAnuncios(anuncios) {
  const presentes = new Set();
  for (const anuncio of anuncios) {
    for (const descricao of [anuncio.modelo, anuncio.descricaoAnuncio]) {
      const nome = normalizar(descricao).replace(/^(?:ANO )?\d{4} /, '');
      const marca = prefixos.find(([prefixo]) => nome === prefixo || nome.startsWith(prefixo + ' '));
      if (marca) {
        presentes.add(marca[1]);
        break;
      }
    }
  }
  return [...presentes].sort((a, b) => a.localeCompare(b, 'pt-BR'));
}

const estoqueUrl = 'https://script.google.com/macros/s/AKfycbxnLLJ5Sbg__atv4CnbwXXyAf9iRmi0xs0WinKucyHTEw5kn6USDa4EwQvdnL3bf7a2/exec';

module.exports = async function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).end();
  try {
    const resposta = await fetch(estoqueUrl, {
      method: 'POST',
      body: JSON.stringify({ registrarHistorico: false, temCarro: false, entradaExtra: 0, parcelaMax: 0 }),
      signal: AbortSignal.timeout(50000)
    });
    if (!resposta.ok) throw new Error('Estoque indisponível');
    const dados = await resposta.json();
    if (dados.ok === false || !Array.isArray(dados.matches)) throw new Error('Estoque inválido');
    res.setHeader('Cache-Control', 'public, max-age=60, s-maxage=300, stale-while-revalidate=60');
    return res.json({ marcas: marcasDosAnuncios(dados.matches) });
  } catch {
    res.setHeader('Cache-Control', 'no-store');
    return res.status(503).json({ erro: 'Não foi possível consultar as marcas do estoque.' });
  }
};

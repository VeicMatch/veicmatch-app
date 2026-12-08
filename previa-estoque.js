'use strict';

function configurarPreviaEstoque() {
  const formulario = document.getElementById('matchForm');
  const previa = document.getElementById('previaEstoque');
  const estado = document.getElementById('estadoPreviaEstoque');
  const ofertas = document.getElementById('ofertaPreviaEstoque');
  const repetir = document.getElementById('repetirPreviaEstoque');
  const filtros = ['desejadoMarca', 'desejadoModelo', 'desejadoAnoMin', 'desejadoVersao'];
  const campos = filtros.map(id => document.getElementById(id));
  const veiculo = previa.closest('[data-etapa]');
  const buscarOutro = {
    rotulo: 'Buscar outro carro',
    executar() {
      const marca = campoMarcaDesejada();
      etapasBusca.abrirCampo(marca);
    }
  };
  function mostrarEstado(texto, buscando = false) {
    estado.textContent = texto;
    estado.classList.toggle('busca-em-andamento', buscando);
  }
  const orcamento = document.getElementById('entradaExtra').closest('[data-etapa]');
  new MutationObserver(() => {
    if (orcamento.hidden) veiculo.insertBefore(previa, veiculo.querySelector('.etapas-acoes'));
    else orcamento.prepend(previa);
  }).observe(orcamento, { attributes: true, attributeFilter: ['hidden'] });
  let consulta;
  let espera;
  let chaveAtual;

  function atualizar(forcar = false) {
    const [marca, modelo, ano, versao] = campos.map(campo => campo.value);
    const cidade = cidadesPorNome.get(normalizarCidade(cidadeClienteEl.value));
    const chave = JSON.stringify([marca, modelo, ano, versao, cidade?.[0] || '']);
    if (!forcar && chaveAtual === chave) return;
    chaveAtual = chave;
    consulta?.abort();
    clearTimeout(espera);
    ofertas.replaceChildren();
    ofertas.hidden = repetir.hidden = true;
    previa.hidden = !marca || !modelo;
    etapasBusca.definirAcaoAvancar(veiculo, null);
    if (previa.hidden) {
      mostrarEstado('');
      return;
    }
    if (!cidade) {
      mostrarEstado('Informe sua cidade para ver as ofertas.');
      return;
    }
    mostrarEstado('Buscando carros…', true);
    espera = setTimeout(() => pesquisar({ marca, modelo, ano, versao, cidade: cidade[0] }), 450);
  }

  async function pesquisar({ marca, modelo, ano, versao, cidade }) {
    const atual = new AbortController();
    consulta = atual;
    try {
      const filtros = {
        cidadeCliente: cidade,
        desejadoMarca: marca,
        desejadoModelo: modelo,
        desejadoAnoMin: Number(ano) || null
      };
      const resposta = await consultarOfertasSemOrcamento(filtros, versao, atual.signal);
      if (atual.signal.aborted) return;
      if (resposta === null) {
        mostrarEstado('Não foi possível consultar o estoque.');
        repetir.hidden = false;
        return;
      }
      const carros = filtrarOfertasDaCidade(resposta, cidade, filtros.desejadoAnoMin);
      if (!carros.length) {
        mostrarEstado(`Sem ofertas em ${cidade} para esses filtros.`);
        etapasBusca.definirAcaoAvancar(veiculo, buscarOutro);
        return;
      }
      ofertas.append(criarCartaoPrevia(carros[0], cidade));
      adicionarGrupoOfertas(ofertas, 'Ver mais ofertas na cidade', carros.slice(1),
        { criarCartao: carro => criarCartaoPrevia(carro, cidade) });
      ofertas.hidden = false;
      const quantidade = carros.length === 1 ? '1 oferta' : `${carros.length} ofertas`;
      mostrarEstado(`${quantidade} em ${cidade}.`);
    } catch {
      if (atual.signal.aborted) return;
      mostrarEstado('Não foi possível consultar o estoque.');
      repetir.hidden = false;
    }
  }

  function criarCartaoPrevia(carro, cidade) {
    const cartao = document.createElement('article');
    cartao.className = 'previa-estoque-oferta';
    const nome = tituloOferta(carro);
    const titulo = document.createElement('h4');
    titulo.textContent = nome;
    const preco = document.createElement('p');
    preco.className = 'previa-estoque-preco';
    preco.textContent = Number(carro.preco) > 0 ? formatarMoeda(carro.preco) : 'Preço a confirmar';
    const municipio = document.createElement('p');
    municipio.textContent = cidade;
    const dados = document.createElement('div');
    const loja = document.createElement('p');
    loja.textContent = nomeDaLojaDaOferta(carro);
    dados.append(titulo, preco, municipio, loja);
    cartao.append(criarFotosOferta(carro, nome), dados);
    return cartao;
  }

  cidadeClienteEl.addEventListener('input', () => atualizar());
  formulario.addEventListener('change', evento => {
    if (filtros.includes(evento.target.id) || evento.target === cidadeClienteEl) atualizar();
  });
  formulario.addEventListener('reset', () => queueMicrotask(atualizar));
  repetir.addEventListener('click', () => atualizar(true));
  atualizar();
}

async function consultarOfertasSemOrcamento(payload, versao, cancelamento) {
  const limite = AbortSignal.timeout(45000);
  const signal = cancelamento ? AbortSignal.any([limite, cancelamento]) : limite;
  const filtros = {
    ...payload, desejadoVersao: versao, temCarro: false,
    entradaExtra: 0, parcelaMax: 0, registrarHistorico: false
  };
  const ofertas = fetch(APPS_SCRIPT_URL, {
    method: 'POST',
    body: JSON.stringify(filtros),
    signal
  }).then(async resposta => {
    if (!resposta.ok) return null;
    const dados = await resposta.json();
    return dados.ok !== false && Array.isArray(dados.matches) ? dados.matches : null;
  }).catch(() => null);

  // As duas consultas podem demorar. A busca por FIPE começa junto da busca pelo nome.
  return incluirOfertasDaVersao(filtros, ofertas, signal);
}

document.addEventListener('DOMContentLoaded', configurarPreviaEstoque);

async function incluirOfertasDaVersao(payload, ofertas, cancelamento) {
  if (!payload.desejadoVersao) return ofertas;
  const opcao = document.getElementById('desejadoVersao').selectedOptions[0];
  const codigoFipe = opcao?.value === payload.desejadoVersao ? opcao.dataset.codigoFipe : '';
  if (!codigoFipe) return ofertas;

  const limite = AbortSignal.timeout(45000);
  const signal = cancelamento ? AbortSignal.any([cancelamento, limite]) : limite;
  try {
    const { whatsappCliente, nomeCliente, ...filtros } = payload;
    const resposta = await fetch(APPS_SCRIPT_URL, {
      method: 'POST',
      body: JSON.stringify({ ...filtros, desejadoVersao: '', registrarHistorico: false }),
      signal
    });
    if (!resposta.ok) return ofertas;
    const dados = await resposta.json();
    if (dados.ok === false || !Array.isArray(dados.matches)) return ofertas;
    const ofertasExatas = await ofertas;
    const recuperadas = (await Promise.all(
      Array.from({ length: Math.ceil(dados.matches.length / 200) }, async (_, indice) => {
        const lote = dados.matches.slice(indice * 200, (indice + 1) * 200);
        const resultado = await fetch('/api/versao-estoque', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            codigoFipe,
            ofertas: lote.map(({ idAnuncio, url, ano }) => ({ idAnuncio, url, ano }))
          }),
          signal
        });
        if (!resultado.ok) throw new Error('Falha ao confirmar as versões');
        const { posicoes } = await resultado.json();
        return posicoes.map(posicao => lote[posicao]);
      })
    )).flat();
    return reunirOfertasDaVersao(ofertasExatas ?? [], recuperadas);
  } catch {
    return ofertas;
  }
}

function reunirOfertasDaVersao(ofertas, estoque) {
  function chaves(carro) {
    const id = String(carro.idAnuncio || '').trim();
    const url = String(carro.url || '').trim().replace(/#.*$/, '').replace(/\/+(?=\?|$)/, '');
    return [id && 'id:' + id, url && 'url:' + url].filter(Boolean);
  }

  const vistos = new Set(ofertas.flatMap(chaves));
  const recuperadas = estoque.filter(carro => {
    const chavesCarro = chaves(carro);
    if (chavesCarro.some(chave => vistos.has(chave))) return false;
    chavesCarro.forEach(chave => vistos.add(chave));
    return true;
  });
  return [...ofertas, ...recuperadas];
}

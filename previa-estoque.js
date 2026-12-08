'use strict';

function configurarPreviaEstoque() {
  const formulario = document.getElementById('matchForm');
  const previa = document.getElementById('previaEstoque');
  const estado = document.getElementById('estadoPreviaEstoque');
  const ofertas = document.getElementById('ofertaPreviaEstoque');
  const fotos = document.getElementById('fotosOfertaEscolhida');
  const resumo = document.getElementById('resumoOfertaEscolhida');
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
  let ofertaEscolhida;

  function selecionarOferta(carro) {
    if (ofertaEscolhida !== carro) document.getElementById('resultado').style.display = 'none';
    ofertaEscolhida = carro;
    resumo.hidden = !carro;
    resumo.textContent = carro ? 'Oferta escolhida: ' + dadosOferta(carro).join(' · ') : '';
    if (fotos.firstElementChild) observarFotos?.unobserve(fotos.firstElementChild);
    fotos.replaceChildren();
    if (carro) fotos.append(criarFotosOferta(carro, tituloOferta(carro)));
  }

  function validarEscolha() {
    if (ofertaEscolhida) return;
    const primeiraOpcao = ofertas.querySelector('input:not(:disabled)');
    return {
      campo: primeiraOpcao || (repetir.hidden ? estado : repetir),
      mensagem: primeiraOpcao ? 'Escolha uma oferta para seguir com a simulação.' : estado.textContent
    };
  }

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
    selecionarOferta(null);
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
      const podeSimular = carros.map(carro => Number(carro.preco) > 0 && chavesDaOferta(carro).length > 0);
      carros.forEach((carro, indice) => ofertas.append(criarOpcao(carro, podeSimular[indice])));
      ofertas.hidden = false;
      const quantidade = carros.length === 1 ? '1 oferta' : `${carros.length} ofertas`;
      if (!podeSimular.includes(true)) {
        mostrarEstado(`${quantidade} em ${cidade}, com preço ou anúncio a confirmar.`);
        etapasBusca.definirAcaoAvancar(veiculo, buscarOutro);
        return;
      }
      mostrarEstado(`${quantidade} em ${cidade}. Escolha uma oferta para simular.`);
      if (carros.length === 1) {
        ofertas.querySelector('input').checked = true;
        selecionarOferta(carros[0]);
      }
    } catch {
      if (atual.signal.aborted) return;
      mostrarEstado('Não foi possível consultar o estoque.');
      repetir.hidden = false;
    }
  }

  function criarOpcao(carro, podeSimular) {
    const linha = document.createElement('label');
    linha.className = 'previa-estoque-opcao';
    const radio = document.createElement('input');
    radio.type = 'radio';
    radio.name = 'ofertaEstoque';
    radio.disabled = !podeSimular;
    radio.addEventListener('change', () => selecionarOferta(carro));
    linha.append(radio);
    for (const [indice, valor] of dadosOferta(carro).entries()) {
      const campo = document.createElement('span');
      campo.textContent = valor;
      if (indice === 2) campo.className = 'previa-estoque-preco';
      linha.append(campo);
    }
    return linha;
  }

  function dadosOferta(carro) {
    return [
      tituloOferta(carro, false),
      carro.ano || 'Ano a confirmar',
      Number(carro.preco) > 0 ? formatarMoeda(carro.preco) : 'Preço a confirmar',
      nomeDaLojaDaOferta(carro)
    ];
  }

  cidadeClienteEl.addEventListener('input', () => atualizar());
  formulario.addEventListener('change', evento => {
    if (filtros.includes(evento.target.id) || evento.target === cidadeClienteEl) atualizar();
  });
  formulario.addEventListener('reset', () => queueMicrotask(atualizar));
  repetir.addEventListener('click', () => atualizar(true));
  atualizar();
  return { ofertaEscolhida: () => ofertaEscolhida, validarEscolha };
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

function chavesDaOferta(carro) {
  const id = String(carro.idAnuncio || '').trim();
  const url = String(carro.url || '').trim().replace(/#.*$/, '').replace(/\/+(?=\?|$)/, '');
  return [id && 'id:' + id, url && 'url:' + url].filter(Boolean);
}

function mesmaOferta(a, b) {
  const idA = String(a.idAnuncio || '').trim();
  const idB = String(b.idAnuncio || '').trim();
  if (idA && idB) return idA === idB;
  const urls = chavesDaOferta(b).filter(chave => chave.startsWith('url:'));
  return chavesDaOferta(a).some(chave => urls.includes(chave));
}

function reunirOfertasDaVersao(ofertas, estoque) {
  const vistos = new Set(ofertas.flatMap(chavesDaOferta));
  const recuperadas = estoque.filter(carro => {
    const chavesCarro = chavesDaOferta(carro);
    if (chavesCarro.some(chave => vistos.has(chave))) return false;
    chavesCarro.forEach(chave => vistos.add(chave));
    return true;
  });
  return [...ofertas, ...recuperadas];
}

'use strict';

function configurarPreviaEstoque() {
  const formulario = document.getElementById('matchForm');
  const previa = document.getElementById('previaEstoque');
  const estado = document.getElementById('estadoPreviaEstoque');
  const oferta = document.getElementById('ofertaPreviaEstoque');
  const repetir = document.getElementById('repetirPreviaEstoque');
  const filtros = ['desejadoMarca', 'desejadoModelo', 'desejadoAnoMin', 'desejadoVersao'];
  const campos = filtros.map(id => document.getElementById(id));
  const veiculo = previa.closest('[data-etapa]');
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
    oferta.replaceChildren();
    oferta.hidden = repetir.hidden = true;
    previa.hidden = !marca || !modelo;
    estado.textContent = previa.hidden ? '' : 'Buscando uma oferta no estoque…';
    if (previa.hidden) return;
    espera = setTimeout(() => pesquisar({ marca, modelo, ano, versao, cidade }), 450);
  }

  async function pesquisar({ marca, modelo, ano, versao, cidade }) {
    const atual = new AbortController();
    consulta = atual;
    try {
      const cliente = cidade?.[0] || '';
      const filtros = {
        cidadeCliente: cliente,
        desejadoMarca: marca,
        desejadoModelo: modelo,
        desejadoAnoMin: Number(ano) || null
      };
      const carros = await consultarOfertasSemOrcamento(filtros, versao, atual.signal);
      if (atual.signal.aborted) return;
      if (carros === null) {
        estado.textContent = 'Não foi possível carregar a prévia. Você pode continuar com a busca.';
        repetir.hidden = false;
        return;
      }
      if (!carros.length) {
        estado.textContent = 'Sem oferta para esses filtros na prévia. Você pode continuar com a busca.';
        return;
      }
      const carro = cidade ? ordenarPorProximidade(carros, cidade)[0].carro : carros[0];
      const nome = tituloOferta(carro);
      const local = carro.cidade || String(carro.loja || '').match(/\(([^()]*)\)\s*$/)?.[1];
      const titulo = document.createElement('h4');
      titulo.textContent = nome;
      const preco = document.createElement('p');
      preco.className = 'previa-estoque-preco';
      preco.textContent = Number(carro.preco) > 0 ? formatarMoeda(carro.preco) : 'Preço a confirmar';
      const municipio = document.createElement('p');
      municipio.textContent = local || 'Cidade a confirmar';
      const dados = document.createElement('div');
      const loja = document.createElement('p');
      loja.textContent = 'Loja exemplo - Piloto';
      dados.append(titulo, preco, municipio, loja);
      oferta.append(criarFotosOferta(carro, nome), dados);
      oferta.hidden = false;
      estado.textContent = '';
    } catch {
      if (atual.signal.aborted) return;
      estado.textContent = 'Não foi possível carregar a prévia. Você pode continuar com a busca.';
      repetir.hidden = false;
    }
  }

  formulario.addEventListener('change', evento => {
    if (filtros.includes(evento.target.id) || evento.target === cidadeClienteEl) atualizar();
  });
  formulario.addEventListener('reset', () => queueMicrotask(atualizar));
  repetir.addEventListener('click', () => atualizar(true));
  atualizar();
}

async function consultarOfertasSemOrcamento(payload, versao, cancelamento) {
  const limite = AbortSignal.timeout(15000);
  try {
    const consulta = await fetch(APPS_SCRIPT_URL, {
      method: 'POST',
      body: JSON.stringify({
        registrarHistorico: false,
        cidadeCliente: payload.cidadeCliente,
        temCarro: false,
        desejadoMarca: payload.desejadoMarca,
        desejadoModelo: payload.desejadoModelo,
        desejadoAnoMin: payload.desejadoAnoMin,
        desejadoVersao: versao,
        entradaExtra: 0,
        parcelaMax: 0
      }),
      signal: cancelamento ? AbortSignal.any([limite, cancelamento]) : limite
    });
    if (!consulta.ok) return null;
    const dados = await consulta.json();
    return dados.ok !== false && Array.isArray(dados.matches) ? dados.matches : null;
  } catch {
    return null;
  }
}

document.addEventListener('DOMContentLoaded', configurarPreviaEstoque);

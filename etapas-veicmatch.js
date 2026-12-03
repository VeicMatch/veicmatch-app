function configurarEtapas(formulario, { validar, revisar }) {
  const etapas = Array.from(formulario.querySelectorAll('[data-etapa]'));
  const envio = formulario.querySelector('button[type="submit"]');
  const progresso = document.createElement('div');
  progresso.className = 'etapas-progresso';
  const legenda = document.createElement('p');
  const barra = document.createElement('progress');
  barra.max = etapas.length;
  const erro = document.createElement('p');
  erro.setAttribute('role', 'status');
  erro.className = 'etapas-erro';
  progresso.append(legenda, barra, erro);
  formulario.prepend(progresso);

  const acoes = document.createElement('div');
  acoes.className = 'etapas-acoes';
  const voltar = document.createElement('button');
  const avancar = document.createElement('button');
  voltar.type = avancar.type = 'button';
  voltar.textContent = 'Voltar';
  acoes.append(voltar, avancar);

  let atual = 0;
  function mostrar(indice, focar = true) {
    atual = indice;
    const etapa = etapas[atual];
    const texto = `Etapa ${atual + 1} de ${etapas.length} · ${etapa.dataset.etapa}`;
    legenda.textContent = texto;
    barra.value = atual + 1;
    barra.setAttribute('aria-label', texto);
    erro.textContent = '';
    erro.hidden = true;
    etapas.forEach((painel, posicao) => { painel.hidden = posicao !== atual; });
    voltar.hidden = atual === 0;
    avancar.textContent = etapa.dataset.rotuloAvancar || 'Continuar';
    avancar.hidden = atual === etapas.length - 1;
    etapa.append(acoes);
    if (avancar.hidden) revisar();
    if (focar) etapa.querySelector('[data-titulo-etapa]').focus();
  }

  function abrirCampo(campo) {
    mostrar(etapas.findIndex(etapa => etapa.contains(campo)), false);
    let detalhe = campo.closest('details');
    while (detalhe) {
      detalhe.open = true;
      detalhe = detalhe.parentElement.closest('details');
    }
    campo.focus();
  }

  function conferir(indice) {
    const etapa = etapas[indice];
    const nativo = Array.from(formulario.elements).find(campo =>
      etapa.contains(campo) && campo.willValidate && !campo.validity.valid);
    if (nativo) {
      abrirCampo(nativo);
      nativo.reportValidity();
      return false;
    }
    const pendencia = validar(etapa.dataset.etapa);
    if (!pendencia) return true;
    abrirCampo(pendencia.campo);
    erro.hidden = false;
    erro.textContent = pendencia.mensagem;
    return false;
  }

  function continuar() {
    if (conferir(atual)) mostrar(atual + 1);
  }

  formulario.noValidate = true;
  formulario.addEventListener('input', () => {
    erro.textContent = '';
    erro.hidden = true;
  });
  formulario.addEventListener('submit', evento => {
    if (envio.disabled) {
      evento.preventDefault();
      evento.stopImmediatePropagation();
      return;
    }
    if (atual < etapas.length - 1) {
      evento.preventDefault();
      evento.stopImmediatePropagation();
      continuar();
    } else if (!etapas.every((_, indice) => conferir(indice))) {
      evento.preventDefault();
      evento.stopImmediatePropagation();
    }
  }, true);
  voltar.addEventListener('click', () => { if (!envio.disabled) mostrar(atual - 1); });
  avancar.addEventListener('click', continuar);
  mostrar(0, false);
  return { abrirCampo, reiniciar: () => mostrar(0) };
}

function preencherRevisao(lista, linhas) {
  lista.replaceChildren();
  for (const [rotulo, valor] of linhas) {
    const termo = document.createElement('dt');
    const detalhe = document.createElement('dd');
    termo.textContent = rotulo;
    detalhe.textContent = valor;
    lista.append(termo, detalhe);
  }
}

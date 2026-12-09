'use strict';

function estimarAlcanceMotor1({ entradaExtra, parcelaMax, temCarro }, troca, modo, prazo) {
  if (modo === 'indefinido' || (!entradaExtra && !parcelaMax && !troca && !temCarro)) return null;
  // Estimativa da vitrine. O Apps Script mantém a decisão financeira da busca.
  const taxaMensal = 0.023;
  const financiavel = parcelaMax * (1 - (1 + taxaMensal) ** -prazo) / taxaMensal;
  return Math.round((entradaExtra + troca + financiavel) * 100) / 100;
}

function classificarMatchMotor1(preco, alcance, cabe) {
  if (!(Number(preco) > 0)) return 'sem_oferta';
  if (alcance === null) return 'indefinido';
  if (cabe) return 'ideal';
  if (dentroDaMargemDeNegociacao(preco, alcance)) return 'potencial';
  return 'alternativo';
}

function dentroDaMargemDeNegociacao(preco, alcance) {
  if (alcance === null) return false;
  const precoEmCentavos = Math.round(Number(preco) * 100);
  const diferenca = precoEmCentavos - Math.round(alcance * 100);
  return diferenca > 0 && diferenca * 20 <= precoEmCentavos;
}

function modelosComEstoque(marca, modelos, ofertas) {
  const normalizar = texto => String(texto ?? '').normalize('NFD')
    .replace(/\p{M}/gu, '').toLocaleUpperCase('pt-BR').replace(/[-–—]/g, '')
    .replace(/[^A-Z0-9]+/g, ' ').trim();
  const marcaNormalizada = normalizar(marca);
  const prefixos = marcaNormalizada === 'GM CHEVROLET' ? [marcaNormalizada, 'CHEVROLET', 'GM'] : [marcaNormalizada];
  const catalogo = modelos.map(valor => ({ valor, chave: normalizar(valor) }))
    .filter(modelo => modelo.chave).sort((a, b) => b.chave.length - a.chave.length);
  const disponiveis = new Set();
  for (const oferta of ofertas) {
    let nome = normalizar(oferta.modelo);
    const prefixo = prefixos.find(item => nome.startsWith(item + ' '));
    if (prefixo) nome = nome.slice(prefixo.length + 1);
    const modelo = catalogo.find(({ chave }) => nome === chave || nome.startsWith(chave + ' '));
    if (modelo) disponiveis.add(modelo.valor);
  }
  return modelos.filter(valor => disponiveis.has(valor));
}

function registrarEtapaMotor1(etapa) {
  navigator.sendBeacon?.('/api/funil-motor-1', etapa);
}

function guardarBuscaParaMotor2(payload) {
  const { registrarHistorico, whatsappCliente, ...dados } = payload;
  try {
    sessionStorage.setItem('veicmatch-motor-1-para-2', JSON.stringify(dados));
  } catch {
    // O questionário continua disponível se o navegador bloquear armazenamento.
  }
}

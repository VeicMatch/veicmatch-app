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
  if (preco > alcance && preco <= Math.round(alcance * 110) / 100) return 'potencial';
  return 'alternativo';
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

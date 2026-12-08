(() => {
  const lNunes = { nome: 'L Nunes Veículos', whatsapp: '5551981827823' };
  const vico = { nome: 'Vico Motors', whatsapp: '555121652222' };
  const automac = { nome: 'Automac', whatsapp: '5551992381592' };
  const lojas = new Map([
    ['lnunes', lNunes],
    ['lnunesveiculos', lNunes],
    ['vicomotors', vico],
    ['automac', automac],
    ['automacveiculos', automac]
  ]);

  function identificarLoja(nome) {
    const chave = String(nome ?? '')
      .replace(/\s*\([^()]*\)\s*$/, '')
      .replace(/\s+[–—]\s+(?:av\.|avenida|rua)\s.*$/i, '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '');
    return lojas.get(chave);
  }

  window.nomeLojaSemTarjaPiloto = (nome) => identificarLoja(nome)?.nome;
  window.whatsappDoAnuncio = (anuncio) => {
    const loja = identificarLoja(anuncio.loja);
    if (loja) return loja.whatsapp;

    const numero = String(anuncio.whatsappLoja || '').replace(/\D/g, '');
    if (anuncio.parceiroValidado === true && /^55[1-9]\d{9,10}$/.test(numero) && numero !== '5551996862383') {
      return numero;
    }
  };
})();

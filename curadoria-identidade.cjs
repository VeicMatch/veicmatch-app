function chavesDoAnuncio(id, endereco) {
  const chaves = [];
  if (typeof id === 'string' && id.trim()) chaves.push('id:' + id.trim());
  if (typeof endereco === 'string' && endereco.trim()) {
    try {
      const url = new URL(endereco.trim());
      if (url.protocol === 'https:' || url.protocol === 'http:') {
        url.hash = '';
        url.pathname = url.pathname.replace(/\/+$/, '') || '/';
        chaves.push('url:' + url.href);
      }
    } catch {
      // Um endereço inválido não serve para ligar a oferta a uma ficha.
    }
  }
  return chaves;
}

module.exports = { chavesDoAnuncio };

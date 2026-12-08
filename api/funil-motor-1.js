const etapas = new Set([
  'busca_iniciada', 'vitrine_exibida', 'possibilidades',
  'simulacao_iniciada', 'simulacao_falhou', 'resultado_ideal', 'resultado_potencial',
  'resultado_alternativo', 'resultado_indefinido', 'resultado_sem_oferta',
  'ressimulacao', 'outras_versoes', 'outra_busca', 'motor_2', 'whatsapp_aberto'
]);

module.exports = function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).end();
  if (!etapas.has(req.body)) return res.status(400).end();
  console.info('motor_1_funil', req.body);
  return res.status(204).end();
};

(() => {
  'use strict';

  const endpoint = 'https://script.google.com/macros/s/AKfycbxnLLJ5Sbg__atv4CnbwXXyAf9iRmi0xs0WinKucyHTEw5kn6USDa4EwQvdnL3bf7a2/exec';
  const sitekey = document.querySelector('meta[name="vm-turnstile-sitekey"]')?.content.trim() || '';
  const motor = location.pathname.includes('/motor-2') ? '2' : '1';
  if (!sitekey) return;

  let sessionId;
  try {
    sessionId = sessionStorage.getItem('vm_metrics_session_id');
    if (!sessionId) {
      sessionId = crypto.randomUUID();
      sessionStorage.setItem('vm_metrics_session_id', sessionId);
    }
  } catch { return; }

  let auth;
  try { auth = JSON.parse(sessionStorage.getItem('vm_metrics_auth') || 'null'); } catch { auth = null; }
  let sessionPromise;
  let widgetId;
  let widgetNode;

  function valor(...selectors) {
    for (const selector of selectors) {
      const element = document.querySelector(selector);
      const value = element?.value?.trim();
      if (value) return value;
    }
    return '';
  }

  function faixa(value) {
    const number = Number(String(value || '').replace(/[^0-9,.-]/g, '').replace(',', '.'));
    if (!Number.isFinite(number) || number <= 0) return '';
    if (number <= 800) return 'até 800';
    if (number <= 1200) return '801–1200';
    if (number <= 1800) return '1201–1800';
    if (number <= 2500) return '1801–2500';
    return 'acima de 2500';
  }

  function contexto() {
    const prioridades = [valor('[name="prioridade1"]'), valor('[name="prioridade2"]'), valor('[name="prioridade3"]')].filter(Boolean).join(' | ');
    return {
      city: valor('#cidadeCliente', '[name="cidade"]'),
      brand: valor('#desejadoMarca', '[name="marca"]'),
      model: valor('#desejadoModelo', '[name="modelo"]'),
      year: valor('#desejadoAnoMin', '[name="ano"]'),
      bodyType: valor('#carroceria', '[name="carroceria"]'),
      budgetBand: faixa(valor('#entradaExtra', '[name="entrada"]')),
      installmentBand: faixa(valor('#parcelaMax', '[name="parcela"]')),
      mission: valor('[name="missao"]'),
      priorities
    };
  }

  function carregarTurnstile() {
    if (window.turnstile) return Promise.resolve();
    return new Promise((resolve, reject) => {
      const existente = document.querySelector('script[data-vm-turnstile]');
      if (existente) {
        existente.addEventListener('load', resolve, { once: true });
        existente.addEventListener('error', reject, { once: true });
        return;
      }
      const script = document.createElement('script');
      script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
      script.async = true;
      script.defer = true;
      script.dataset.vmTurnstile = 'true';
      script.onload = resolve;
      script.onerror = reject;
      document.head.append(script);
    });
  }

  async function post(payload) {
    const response = await fetch(endpoint, {
      method: 'POST',
      mode: 'cors',
      credentials: 'omit',
      redirect: 'follow',
      headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
      body: JSON.stringify(payload)
    });
    if (!response.ok) throw new Error('Registro indisponível');
    return response.json();
  }

  async function criarSessao() {
    if (auth && auth.expiresAt > Date.now() + 30000) return auth;
    if (sessionPromise) return sessionPromise;
    sessionPromise = (async () => {
      await carregarTurnstile();
      if (!widgetNode) {
        widgetNode = document.createElement('div');
        widgetNode.id = 'vm-turnstile-session';
        widgetNode.setAttribute('aria-label', 'Verificação de segurança');
        const alvo = document.querySelector('form button[type="submit"], form [type="submit"]');
        if (alvo?.parentElement) alvo.parentElement.insertBefore(widgetNode, alvo);
        else document.body.append(widgetNode);
        await new Promise((resolve, reject) => {
          widgetId = window.turnstile.render(widgetNode, {
            sitekey,
            action: 'veicmatch_session',
            execution: 'execute',
            appearance: 'interaction-only',
            callback: token => resolve(token),
            'error-callback': () => reject(new Error('Verificação indisponível')),
            'expired-callback': () => reject(new Error('Verificação expirada'))
          });
          window.turnstile.execute(widgetId);
        }).then(async token => {
          const issued = await post({ vmAction: 'issue_session', sessionId, turnstileToken: token });
          if (!issued?.ok || !issued.signature) throw new Error('Verificação não confirmada');
          auth = { expiresAt: issued.expiresAt, signature: issued.signature, sourceHost: issued.sourceHost };
          sessionStorage.setItem('vm_metrics_auth', JSON.stringify(auth));
          return auth;
        });
      }
      if (!auth) throw new Error('Sessão não validada');
      return auth;
    })().finally(() => { sessionPromise = null; });
    return sessionPromise;
  }

  async function registrar(eventName, extras = {}) {
    try {
      const sessao = await criarSessao();
      const event = {
        eventId: crypto.randomUUID(),
        event: eventName,
        step: String(extras.step || '').slice(0, 40),
        outcome: String(extras.outcome || '').slice(0, 40),
        recommendedCount: Math.max(0, Math.min(100, Number(extras.recommendedCount) || 0)),
        selectedStore: String(extras.selectedStore || '').slice(0, 80),
        ...contexto()
      };
      await post({ vmAction: 'track_batch', sessionId, motor, expiresAt: sessao.expiresAt, signature: sessao.signature, sourceHost: sessao.sourceHost, events: [event] });
    } catch {
      // A medição não bloqueia formulários nem resultados.
    }
  }

  window.VeicMatchMetrics = Object.freeze({ record: registrar });

  let buscaIniciada = false;
  document.addEventListener('input', () => {
    if (!buscaIniciada) { buscaIniciada = true; registrar('session_started'); registrar('motor_opened'); registrar('search_started'); }
  }, { capture: true, passive: true, once: true });
  document.addEventListener('focusin', () => {
    if (!buscaIniciada) { buscaIniciada = true; registrar('session_started'); registrar('motor_opened'); }
  }, { capture: true, once: true });
  document.addEventListener('change', event => {
    const field = event.target;
    if (field?.matches('select,input[list]')) registrar('step_completed', { step: field.name || field.id || 'campo' });
  }, true);
  document.addEventListener('click', event => {
    const link = event.target.closest('a[href*="wa.me/"]');
    if (link) registrar('whatsapp_clicked', { selectedStore: link.dataset.loja || '' });
  }, true);
  const resultados = document.getElementById('resultados');
  if (resultados && window.MutationObserver) {
    new MutationObserver(() => {
      if (resultados.hidden) return;
      const links = resultados.querySelectorAll('a[href*="wa.me/"]').length;
      registrar('search_completed');
      registrar(links ? 'results_found' : 'results_none', { outcome: links ? 'com_ofertas' : 'sem_ofertas', recommendedCount: links });
      if (links) registrar('match_generated', { outcome: 'com_ofertas', recommendedCount: links });
    }).observe(resultados, { attributes: true, attributeFilter: ['hidden'] });
  }
})();

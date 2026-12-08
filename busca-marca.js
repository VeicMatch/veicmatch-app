function configurarBuscaMarca(select) {
  const campo = document.getElementById("buscaMarca");
  const lista = document.getElementById("listaMarcas");
  const aviso = document.getElementById("avisoBuscaMarca");
  let opcoes = [];
  let ativa = -1;
  let interagindoNaLista = false;

  const normalizar = texto => texto.normalize("NFD").replace(/\p{M}/gu, "")
    .toLocaleLowerCase("pt-BR").replace(/[^a-z0-9]/g, "");

  function fechar() {
    lista.hidden = true;
    aviso.hidden = true;
    campo.setAttribute("aria-expanded", "false");
    campo.removeAttribute("aria-activedescendant");
    ativa = -1;
  }

  function mostrar(filtro = "") {
    const termo = normalizar(filtro);
    const marcas = Array.from(select.options).filter(opcao =>
      opcao.value && normalizar(opcao.textContent).includes(termo));
    ativa = -1;
    campo.removeAttribute("aria-activedescendant");
    opcoes = marcas.map(({ value, textContent }, indice) => {
      const opcao = document.createElement("li");
      opcao.id = `marca-opcao-${indice}`;
      opcao.dataset.marca = value;
      opcao.setAttribute("role", "option");
      opcao.setAttribute("aria-selected", String(select.value === value));
      const nome = document.createElement("span");
      nome.textContent = textContent;
      const estado = document.createElement("small");
      estado.textContent = "Em estoque";
      opcao.classList.add("marca-com-estoque");
      opcao.append(nome, estado);
      return opcao;
    });
    lista.replaceChildren(...opcoes);
    lista.hidden = !opcoes.length;
    aviso.hidden = opcoes.length > 0 || !filtro.trim();
    campo.setAttribute("aria-expanded", String(!lista.hidden));
    lista.scrollTop = 0;
  }

  function sincronizar() {
    campo.value = select.value ? select.selectedOptions[0].textContent : "";
  }

  function escolher(opcao) {
    select.value = opcao.dataset.marca;
    sincronizar();
    fechar();
    select.dispatchEvent(new Event("change", { bubbles: true }));
  }

  campo.addEventListener("focus", () => {
    if (select.value) campo.select();
    mostrar(select.value ? "" : campo.value);
  });
  campo.addEventListener("click", () => {
    if (lista.hidden) mostrar(select.value ? "" : campo.value);
  });
  campo.addEventListener("input", () => {
    if (select.value) {
      const digitado = campo.value;
      select.value = "";
      select.dispatchEvent(new Event("change", { bubbles: true }));
      campo.value = digitado;
    }
    mostrar(campo.value);
  });
  campo.addEventListener("blur", () => {
    if (!interagindoNaLista) fechar();
  });
  lista.addEventListener("pointerdown", evento => {
    if (!evento.target.closest("[role=option]")) return;
    interagindoNaLista = true;
    if (evento.pointerType === "mouse") evento.preventDefault();
  });
  lista.addEventListener("pointercancel", () => { interagindoNaLista = false; });
  document.addEventListener("pointerdown", evento => {
    if (lista.contains(evento.target) || evento.target === campo) return;
    interagindoNaLista = false;
    fechar();
  });
  lista.addEventListener("click", evento => {
    const opcao = evento.target.closest("[role=option]");
    interagindoNaLista = false;
    if (opcao) escolher(opcao);
  });
  campo.addEventListener("keydown", evento => {
    if (evento.isComposing) return;
    if (evento.key === "Escape" && !lista.hidden) {
      evento.preventDefault();
      fechar();
    }
    if (evento.key === "ArrowDown" || evento.key === "ArrowUp") {
      evento.preventDefault();
      if (lista.hidden) mostrar(select.value ? "" : campo.value);
      if (!opcoes.length) return;
      const passo = evento.key === "ArrowDown" ? 1 : -1;
      ativa = ativa < 0 && passo < 0 ? opcoes.length - 1 : Math.max(0, Math.min(opcoes.length - 1, ativa + passo));
      for (const [indice, opcao] of opcoes.entries()) opcao.classList.toggle("marca-ativa", indice === ativa);
      campo.setAttribute("aria-activedescendant", opcoes[ativa].id);
      opcoes[ativa].scrollIntoView({ block: "nearest" });
    }
    if (evento.key === "Enter" && (!lista.hidden || !select.value)) {
      evento.preventDefault();
      const opcao = opcoes[ativa] ?? (opcoes.length === 1 ? opcoes[0] : null);
      if (!lista.hidden && opcao) escolher(opcao);
    }
  });
  select.addEventListener("change", sincronizar);
  select.form.addEventListener("reset", () => queueMicrotask(() => {
    sincronizar();
    fechar();
  }));

}

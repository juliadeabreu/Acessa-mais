(function () {
  "use strict";

  const id = (x) => document.getElementById(x);
  const painel = id("local-selecionado");
  const desktop = window.matchMedia("(min-width: 900px)");
  const reduzir = window.matchMedia("(prefers-reduced-motion: reduce)");
  const NIVEIS = ["recolhido", "meio", "cheio"];

  let camadas = [];
  let ultimoGatilho = null;

  document.addEventListener(
    "click",
    (e) => { ultimoGatilho = e.target.closest("button, a") || ultimoGatilho; },
    true
  );

  /* ===== Item 19: botão voltar fecha a camada aberta ===== */
  const abertas = () => camadas.filter((c) => c.aberta());

  window.PainelAcessa = {
    registrar(nome, fechar, aberta) {
      camadas = camadas.filter((c) => c.nome !== nome || c.aberta());
      if (camadas.some((c) => c.nome === nome)) return;
      camadas.push({ nome, fechar, aberta });
      history.pushState({ acessa: nome }, "");
    },
    voltar() {
      if (abertas().length) history.back();
      else if (!painel.hidden) fecharLocal();
    }
  };

  window.addEventListener("popstate", () => {
    let camada;
    while ((camada = camadas.pop())) {
      if (camada.aberta()) {
        camada.fechar();
        break;
      }
    }
  });

  /* ===== Itens 7 e 13: painel e gaveta com 3 alturas ===== */
  const nivel = () => painel.dataset.nivel || "recolhido";

  function setNivel(novo) {
    painel.dataset.nivel = novo;
    id("btn-expandir").disabled = novo === "cheio";
    id("btn-recolher").disabled = novo === "recolhido";

    if (novo === "cheio" && !desktop.matches) {
      window.PainelAcessa.registrar(
        "cheio",
        () => setNivel("meio"),
        () => nivel() === "cheio"
      );
    }
  }

  function mudarNivel(delta) {
    if (desktop.matches) return;
    const i = NIVEIS.indexOf(nivel()) + delta;
    setNivel(NIVEIS[Math.min(2, Math.max(0, i))]);
  }

  function fecharLocal() {
    painel.hidden = true;

    const fluxo = id("fluxo-avaliacao");
    if (fluxo) fluxo.hidden = true;
    document.body.classList.remove("fluxo-aberto");

    const alvo =
      ultimoGatilho &&
      document.contains(ultimoGatilho) &&
      !ultimoGatilho.closest("[hidden]")
        ? ultimoGatilho
        : id("campo-busca-local");
    alvo.focus({ preventScroll: true });
  }

  id("btn-expandir").addEventListener("click", () => mudarNivel(1));
  id("btn-recolher").addEventListener("click", () => mudarNivel(-1));
  id("btn-fechar-painel").addEventListener("click", fecharLocal);

  /* ===== Item 8: ver (padrão) ou avaliar (secundário) ===== */
  id("btn-ver").addEventListener("click", () => {
    if (!desktop.matches) setNivel(nivel() === "recolhido" ? "meio" : "cheio");
    setTimeout(() => {
      id("resultados-comunidade").scrollIntoView({
        block: "start",
        behavior: reduzir.matches ? "auto" : "smooth"
      });
    }, 280);
  });

  id("btn-avaliar").addEventListener("click", () => {
    if (typeof window.abrirFluxoAvaliacao === "function") {
      window.abrirFluxoAvaliacao();
    }
  });

  /* ===== Arrastar a alça (sempre com botões como alternativa) ===== */
  const topo = painel.querySelector(".painel-topo");
  let y0 = null;

  topo.addEventListener(
    "touchstart",
    (e) => { y0 = e.touches[0].clientY; },
    { passive: true }
  );

  topo.addEventListener("touchend", (e) => {
    if (y0 === null) return;
    const dy = e.changedTouches[0].clientY - y0;
    y0 = null;
    if (Math.abs(dy) > 40) mudarNivel(dy < 0 ? 1 : -1);
  });

  /* ===== Abrir: quando o nome do local muda, a gaveta abre recolhida ===== */
  function aoAbrir() {
    if (painel.hidden) return;

    setNivel("recolhido");
    const corpo = painel.querySelector(".painel-corpo");
    if (corpo) corpo.scrollTop = 0;

    window.PainelAcessa.registrar("local", fecharLocal, () => !painel.hidden);
    painel.focus({ preventScroll: true });
  }

  new MutationObserver(aoAbrir).observe(id("nome-local"), {
    childList: true,
    characterData: true,
    subtree: true
  });

  /* ===== Esc ===== */
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;

    if (document.querySelector(".menu-lateral.aberto")) return;

    const sug = id("lista-sugestoes");
    if (sug && !sug.hidden) {
      sug.hidden = true;
      sug.replaceChildren();
      return;
    }

    if (abertas().length) {
      history.back();
      return;
    }

    if (!painel.hidden) {
      fecharLocal();
      return;
    }

    const res = id("secao-resultados");
    if (res && !res.hidden) res.hidden = true;
  });

  /* ===== Item 20: teclado virtual não esconde nada ===== */
  document.addEventListener("focusin", (e) => {
    const campo = e.target;
    if (!campo.matches("input, textarea, select")) return;
    if (campo.closest("#form-busca-local")) return;

    setTimeout(() => {
      campo.scrollIntoView({
        block: "center",
        behavior: reduzir.matches ? "auto" : "smooth"
      });
    }, 300);
  });

  if (window.visualViewport) {
    const ajustar = () => {
      const raiz = document.documentElement.style;
      raiz.setProperty("--vv-h", window.visualViewport.height + "px");
      raiz.setProperty("--vv-top", window.visualViewport.offsetTop + "px");
    };
    window.visualViewport.addEventListener("resize", ajustar);
    window.visualViewport.addEventListener("scroll", ajustar);
    ajustar();
  }

  /* ===== Item 9: perfil do usuário primeiro, os demais recolhidos ===== */
  const containerAvaliacoes = id("resultados-comunidade");

  function organizarPerfis() {
    const grade = containerAvaliacoes.querySelector(".grade-mini");
    if (!grade || grade.dataset.ordenado) return;
    grade.dataset.ordenado = "1";

    if (typeof DADOS === "undefined" || !DADOS) return;

    let meusIds = [];
    try {
      meusIds = JSON.parse(localStorage.getItem("acessaMais.perfis")) || [];
    } catch { /* sem perfis salvos */ }

    const meusNomes = new Set(
      DADOS.perfis.filter((p) => meusIds.includes(p.id)).map((p) => p.nome)
    );
    if (meusNomes.size === 0) return;

    const cartoes = [...grade.children];
    const meus = cartoes.filter((c) =>
      meusNomes.has(c.querySelector("h5")?.textContent)
    );
    const outros = cartoes.filter((c) => !meus.includes(c));
    if (meus.length === 0 || outros.length === 0) return;

    observador.disconnect();

    grade.replaceChildren(...meus);

    const detalhes = document.createElement("details");
    detalhes.className = "detalhes-painel";
    const resumo = document.createElement("summary");
    resumo.textContent = "Outros perfis (" + outros.length + ")";
    const lista = document.createElement("div");
    lista.className = "grade-mini";
    lista.append(...outros);
    detalhes.append(resumo, lista);
    grade.after(detalhes);

    observador.observe(containerAvaliacoes, { childList: true, subtree: true });
  }

  const observador = new MutationObserver(organizarPerfis);
  observador.observe(containerAvaliacoes, { childList: true, subtree: true });
})();
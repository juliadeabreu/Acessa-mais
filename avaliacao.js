(function () {
  "use strict";

  const id = (x) => document.getElementById(x);

  const fluxo = id("fluxo-avaliacao");
  const titulo = id("fluxo-titulo");
  const conteudo = id("fluxo-conteudo");
  const barra = id("fluxo-barra");
  const progTxt = id("fluxo-progresso-txt");
  const msg = id("fluxo-msg");
  const btnVoltar = id("fluxo-voltar");
  const btnProxima = id("fluxo-proxima");

  let E = null;
  let enviando = false;

  const esc = (s) =>
    String(s).replace(/[&<>"']/g, (c) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    }[c]));

  function perfisUsuario() {
    try {
      const p = JSON.parse(localStorage.getItem("acessaMais.perfis"));
      return Array.isArray(p) ? p : [];
    } catch {
      return [];
    }
  }

  function nomePerfil(pid) {
    const p = DADOS.perfis.find((x) => x.id === pid);
    return p ? p.nome : pid;
  }

  function areasDisponiveis() {
    const comPerguntas = new Set(DADOS.perguntas.map((q) => q.perfil));
    const lista = DADOS.perfis.filter((p) => comPerguntas.has(p.id));
    return typeof window.ordenarPerfisUsuarioPrimeiro === "function"
      ? window.ordenarPerfisUsuarioPrimeiro(lista)
      : lista;
  }

  /* ---------- Renderização por fase ---------- */

  function renderAreas() {
    titulo.textContent = "Avaliar este local";
    const meus = perfisUsuario();

    const itens = areasDisponiveis().map((p) => {
      const feita = E.concluidas.includes(p.id);
      const marcada = meus.includes(p.id) && !feita;
      return `
        <label class="opcao-resposta">
          <input type="checkbox" name="area" value="${esc(p.id)}"
                 ${marcada ? "checked" : ""} ${feita ? "disabled" : ""}>
          <span>${esc(p.nome)}${feita ? " (já enviada)" : ""}</span>
        </label>`;
    }).join("");

    conteudo.innerHTML = `
      <fieldset class="pergunta-opcoes">
        <legend id="fluxo-h">Sobre o que você quer contar?</legend>
        <p>Marcamos o seu perfil. Você também reparou em outra área?
           Marque para ajudar mais pessoas. Pode avaliar qualquer área,
           mesmo fora do seu perfil.</p>
        <div class="linha-opcoes">${itens}</div>
      </fieldset>`;

    barra.hidden = true;
    progTxt.textContent = "";
    btnVoltar.hidden = true;
    btnProxima.textContent = "Começar";
  }

  function renderPergunta() {
    const item = E.lista[E.i];
    const q = item.pergunta;
    const opcoes = DADOS.tiposResposta[q.tipo] || [];

    titulo.textContent = "Avaliação: " + item.perfilNome;

    const radios = opcoes.map((o) => `
      <label class="opcao-resposta">
        <input type="radio" name="resp" value="${esc(o.rotulo)}"
               ${E.respostas[q.id] === o.rotulo ? "checked" : ""}>
        <span>${esc(o.rotulo)}</span>
      </label>`).join("");

    conteudo.innerHTML = `
      <fieldset class="pergunta-opcoes">
        <legend id="fluxo-h">${esc(q.texto)}</legend>
        <div class="linha-opcoes">${radios}</div>
      </fieldset>`;

    barra.hidden = false;
    barra.max = E.lista.length + 1;
    barra.value = E.i + 1;
    progTxt.textContent =
      "Área " + item.areaN + " de " + E.areas.length +
      " · pergunta " + item.perguntaN + " de " + item.total;

    btnVoltar.hidden = false;
    btnProxima.textContent = "Próxima";
  }

  function renderVoltaria() {
    titulo.textContent = "Quase lá";

    const radios = ["Sim", "Talvez", "Não"].map((v) => `
      <label class="opcao-resposta">
        <input type="radio" name="voltaria" value="${v}"
               ${E.voltaria === v ? "checked" : ""}>
        <span>${v}</span>
      </label>`).join("");

    conteudo.innerHTML = `
      <fieldset class="pergunta-opcoes">
        <legend id="fluxo-h">Você voltaria a esse local?</legend>
        <div class="linha-opcoes">${radios}</div>
      </fieldset>
      <p class="aviso-prototipo">
        Ao salvar, suas respostas serão compartilhadas no banco público do
        projeto. A avaliação é anônima: não enviamos nome nem idade.
      </p>`;

    barra.hidden = false;
    barra.max = E.lista.length + 1;
    barra.value = E.lista.length + 1;
    progTxt.textContent = "Última etapa";

    btnVoltar.hidden = false;
    btnProxima.textContent = "Salvar avaliação";
  }

  function renderObrigado() {
    titulo.textContent = "Obrigado!";

    const nomes = E.areas.map(nomePerfil);
    const texto =
      nomes.length > 1
        ? nomes.slice(0, -1).join(", ") + " e " + nomes[nomes.length - 1]
        : nomes[0];

    const restantes = areasDisponiveis().filter(
      (p) => !E.concluidas.includes(p.id)
    );

    conteudo.innerHTML = `
      <h4 id="fluxo-h" style="font-size:1.2rem;margin-top:0">
        Avaliação enviada
      </h4>
      <p>Sua avaliação agora ajuda pessoas com ${esc(texto)}.</p>
      ${restantes.length
        ? '<button type="button" id="fluxo-outra" class="botao secundario">Avaliar outra área</button>'
        : ""}`;

    barra.hidden = true;
    progTxt.textContent = "";
    btnVoltar.hidden = true;
    btnProxima.textContent = "Concluir";
  }

  function render() {
    msg.textContent = "";
    if (E.fase === "areas") renderAreas();
    else if (E.fase === "perguntas") renderPergunta();
    else if (E.fase === "voltaria") renderVoltaria();
    else renderObrigado();

    const h = id("fluxo-h");
    if (h) {
      h.setAttribute("tabindex", "-1");
      h.focus({ preventScroll: true });
    }
    conteudo.scrollTop = 0;
  }

  /* ---------- Abrir e fechar ---------- */

  function fecharFluxo() {
    fluxo.hidden = true;
    document.body.classList.remove("fluxo-aberto");
    const volta = id("btn-avaliar");
    if (volta && !volta.closest("[hidden]")) volta.focus({ preventScroll: true });
  }

  window.abrirFluxoAvaliacao = function () {
    if (!window.localSelecionadoAcessa || typeof DADOS === "undefined" || !DADOS) {
      return;
    }

    E = {
      fase: "areas",
      areas: [],
      lista: [],
      i: 0,
      respostas: {},
      voltaria: "",
      concluidas: []
    };

    fluxo.hidden = false;
    document.body.classList.add("fluxo-aberto");

    if (window.PainelAcessa) {
      window.PainelAcessa.registrar("avaliar", fecharFluxo, () => !fluxo.hidden);
    }

    render();
  };

  // Ao trocar de local, fecha o fluxo e descarta o rascunho.
  window.prepararFormularioAvaliacao = function () {
    if (!fluxo.hidden) fluxo.hidden = true;
    document.body.classList.remove("fluxo-aberto");
    E = null;
    const m = id("mensagem-avaliacao");
    if (m) m.textContent = "";
  };

  id("fluxo-fechar").addEventListener("click", () => {
    if (window.PainelAcessa) window.PainelAcessa.voltar();
    else fecharFluxo();
  });

  /* ---------- Navegação ---------- */

  function guardarResposta() {
    if (E.fase === "perguntas") {
      const m = conteudo.querySelector('input[name="resp"]:checked');
      if (m) E.respostas[E.lista[E.i].pergunta.id] = m.value;
    } else if (E.fase === "voltaria") {
      const m = conteudo.querySelector('input[name="voltaria"]:checked');
      if (m) E.voltaria = m.value;
    }
  }

  btnVoltar.addEventListener("click", () => {
    if (!E) return;
    guardarResposta();

    if (E.fase === "perguntas") {
      if (E.i > 0) E.i--;
      else E.fase = "areas";
    } else if (E.fase === "voltaria") {
      E.fase = "perguntas";
      E.i = E.lista.length - 1;
    }
    render();
  });

  btnProxima.addEventListener("click", async () => {
    if (!E || enviando) return;
    msg.textContent = "";

    if (E.fase === "areas") {
      const sel = [...conteudo.querySelectorAll('input[name="area"]:checked')]
        .map((i) => i.value);

      if (!sel.length) {
        msg.textContent = "Marque pelo menos uma área.";
        return;
      }

      E.areas = sel;
      E.lista = [];
      E.respostas = {};

      sel.forEach((pid, a) => {
        const qs = DADOS.perguntas.filter((q) => q.perfil === pid);
        qs.forEach((q, k) => {
          E.lista.push({
            perfilId: pid,
            perfilNome: nomePerfil(pid),
            pergunta: q,
            areaN: a + 1,
            perguntaN: k + 1,
            total: qs.length
          });
        });
      });

      E.i = 0;
      E.fase = "perguntas";
      render();
      return;
    }

    if (E.fase === "perguntas") {
      const m = conteudo.querySelector('input[name="resp"]:checked');
      if (!m) {
        msg.textContent = "Escolha uma opção. Se não souber, marque “Não sei”.";
        return;
      }
      E.respostas[E.lista[E.i].pergunta.id] = m.value;

      if (E.i < E.lista.length - 1) E.i++;
      else E.fase = "voltaria";
      render();
      return;
    }

    if (E.fase === "voltaria") {
      const m = conteudo.querySelector('input[name="voltaria"]:checked');
      if (!m) {
        msg.textContent = "Responda se você voltaria ao local.";
        return;
      }
      E.voltaria = m.value;
      await salvar();
      return;
    }

    if (E.fase === "obrigado") {
      if (window.PainelAcessa) window.PainelAcessa.voltar();
      else fecharFluxo();
    }
  });

  conteudo.addEventListener("click", (e) => {
    if (e.target.id === "fluxo-outra" && E) {
      E.fase = "areas";
      E.areas = [];
      E.lista = [];
      E.respostas = {};
      E.voltaria = "";
      render();
    }
  });

  /* ---------- Salvar ---------- */

  async function salvar() {
    const local = window.localSelecionadoAcessa;

    if (!local || !local.placeId) {
      msg.textContent = "Selecione um estabelecimento antes de avaliar.";
      return;
    }
    if (typeof bancoAcessa === "undefined") {
      msg.textContent = "A conexão com o banco não está disponível.";
      return;
    }

    const meus = perfisUsuario();
    const registros = [];

    for (const pid of E.areas) {
      const qs = DADOS.perguntas.filter((q) => q.perfil === pid);
      const respostas = {};
      qs.forEach((q) => { respostas[q.id] = E.respostas[q.id] || ""; });

      const temValida = qs.some((q) => {
        const opcoes = DADOS.tiposResposta[q.tipo] || [];
        const o = opcoes.find((x) => x.rotulo === respostas[q.id]);
        return o && o.valor !== null;
      });

      if (!temValida) {
        msg.textContent =
          "Em “" + nomePerfil(pid) + "”, responda ao menos uma pergunta " +
          "diferente de “Não sei” ou “Não se aplica”.";
        E.fase = "perguntas";
        E.i = Math.max(0, E.lista.findIndex((x) => x.perfilId === pid));
        const aviso = msg.textContent;
        render();
        msg.textContent = aviso;
        return;
      }

      registros.push({
        place_id: local.placeId,
        perfil: pid,
        respostas,
        peso: meus.includes(pid)
          ? DADOS.config.pesoPerfilCorrespondente
          : DADOS.config.pesoOutros,
        voltaria: E.voltaria
      });
    }

    enviando = true;
    btnProxima.disabled = true;
    btnProxima.textContent = "Salvando...";
    msg.textContent = "Enviando avaliação...";

    try {
      const { error } = await bancoAcessa.from("avaliacoes").insert(registros);
      if (error) throw error;
    } catch (erro) {
      console.error("Erro ao enviar avaliação:", erro);
      msg.textContent =
        "Não foi possível enviar. Suas respostas continuam aqui para tentar de novo.";
      return;
    } finally {
      enviando = false;
      btnProxima.disabled = false;
      btnProxima.textContent = "Salvar avaliação";
    }

    E.concluidas.push(...E.areas);
    E.fase = "obrigado";
    render();

    if (typeof window.carregarAvaliacoesLocal === "function") {
      try {
        await window.carregarAvaliacoesLocal();
      } catch (erro) {
        console.error("Avaliação enviada, mas o resumo não atualizou:", erro);
      }
    }
  }
})();
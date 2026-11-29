let DADOS = null;
const CHAVE = "acessaMais.perfis";
const CHAVE_USUARIO = "acessaMais.usuario";

async function carregarDados() {
  const resp = await fetch("perguntas.json");
  if (!resp.ok) throw new Error("Não foi possível carregar perguntas.json");
  DADOS = await resp.json();
}

function perfisSalvos() {
  try { return JSON.parse(localStorage.getItem(CHAVE)) || []; }
  catch { return []; }
}

/* Perfis do usuário primeiro. */
function ordenarPerfisUsuarioPrimeiro(lista) {
  const meus = perfisSalvos();
  return [...lista].sort(
    (a, b) => meus.includes(b.id) - meus.includes(a.id)
  );
}
window.ordenarPerfisUsuarioPrimeiro = ordenarPerfisUsuarioPrimeiro;

function renderPerfis() {
  const salvos = perfisSalvos();
  const jaEscolheu = localStorage.getItem(CHAVE) !== null;
  const nenhumMarcado = jaEscolheu && salvos.length === 0;

  const alvo = document.getElementById("lista-perfis");
  alvo.innerHTML = "";

  DADOS.perfis.forEach(p => {
    const label = document.createElement("label");
    label.className = "chip";
    label.innerHTML = `
      <input type="checkbox" name="perfil" value="${p.id}"
             aria-describedby="desc-${p.id}"
             ${salvos.includes(p.id) ? "checked" : ""}>
      <span class="chip__rotulo">${p.nome}</span>
      <small id="desc-${p.id}" class="chip__desc">${p.descricao}</small>
    `;
    alvo.appendChild(label);
  });

  const nenhum = document.createElement("label");
  nenhum.className = "chip";
  nenhum.innerHTML = `
    <input type="checkbox" id="perfil-nenhum" name="perfil-nenhum"
           aria-describedby="desc-nenhum" ${nenhumMarcado ? "checked" : ""}>
    <span class="chip__rotulo">Nenhuma dessas</span>
    <small id="desc-nenhum" class="chip__desc">
      Vou contribuir como visitante, sem representar uma dessas necessidades.
    </small>
  `;
  alvo.appendChild(nenhum);

  // "Outros" (em desenvolvimento): não é selecionável.
  const outros = document.createElement("div");
  outros.className = "chip chip--desabilitado";
  outros.setAttribute("aria-disabled", "true");
  outros.innerHTML = `
    <span class="chip__rotulo">Outros <em>(em desenvolvimento)</em></span>
    <small class="chip__desc">
      Idosos, gestantes, deficiência intelectual e outras necessidades.
    </small>
  `;
  alvo.appendChild(outros);

  // "Nenhuma dessas" não pode ficar marcada junto com os outros perfis.
  alvo.onchange = evento => {
    const campo = evento.target;
    const caixaNenhum = document.getElementById("perfil-nenhum");

    if (campo.id === "perfil-nenhum" && campo.checked) {
      alvo.querySelectorAll('input[name="perfil"]').forEach(i => {
        i.checked = false;
      });
    } else if (campo.name === "perfil" && campo.checked) {
      caixaNenhum.checked = false;
    }

    document.getElementById("erro-perfil").textContent = "";
  };
}

function renderResumo() {
  const salvos = perfisSalvos();

  const nomes = DADOS.perfis
    .filter(perfil => salvos.includes(perfil.id))
    .map(perfil => perfil.nome);

  const texto = document.getElementById("texto-resumo");

  if (nomes.length > 0) {
    texto.textContent = "Seus perfis: " + nomes.join(", ") + ".";
  } else {
    texto.textContent =
      "Você pode consultar e avaliar locais mesmo sem selecionar um perfil.";
  }
}

function mostrar(tela) {
  // Mapa em tela cheia só na tela principal.
  document.body.classList.toggle("modo-mapa", tela === "resumo");

  document.getElementById("tela-perfil").hidden = tela !== "perfil";
  document.getElementById("tela-resumo").hidden = tela !== "resumo";

  const btnTopo = document.getElementById("btn-perfil-topo");
  if (btnTopo) btnTopo.hidden = tela !== "resumo";

  const titulo = document.getElementById(
    tela === "perfil" ? "titulo-perfil" : "titulo-resumo"
  );
  if (titulo) {
    titulo.setAttribute("tabindex", "-1");
    titulo.focus({ preventScroll: true });
  }

  if (tela === "resumo") {
    requestAnimationFrame(() => {
      const status = document.getElementById("status-mapa");

      if (typeof window.iniciarMapaAcessa !== "function") {
        status.textContent =
          "O arquivo maps.js não foi carregado corretamente. " +
          "Confira o nome do arquivo e as tags de script.";
        console.error("A função iniciarMapaAcessa não está disponível.");
        return;
      }

      window.iniciarMapaAcessa();
    });
  }
}

/* A avaliação é sempre anônima. Mantemos a chave de usuário para não
   quebrar outros arquivos, mas sem coletar nome nem idade. */
function salvarEContinuar(perfisEscolhidos) {
  localStorage.setItem(CHAVE, JSON.stringify(perfisEscolhidos));
  localStorage.setItem(
    CHAVE_USUARIO,
    JSON.stringify({ nome: "", idade: "", anonimo: true })
  );
  renderResumo();
  mostrar("resumo");
}

function editarPerfis() {
  // Fecha painel e avaliação abertos antes de voltar aos perfis.
  const painelLocal = document.getElementById("local-selecionado");
  if (painelLocal) painelLocal.hidden = true;
  const fluxo = document.getElementById("fluxo-avaliacao");
  if (fluxo) fluxo.hidden = true;
  const resultados = document.getElementById("secao-resultados");
  if (resultados) resultados.hidden = true;

  renderPerfis();
  mostrar("perfil");
}

/* Cálculo (será usado na Etapa 4) */
function notaPergunta(pergunta, avaliacoes) {
  const opcoes = DADOS.tiposResposta[pergunta.tipo];
  let soma = 0, pesos = 0;
  avaliacoes.forEach(a => {
    const rotulo = a.respostas[pergunta.id];
    const op = opcoes.find(o => o.rotulo === rotulo);
    if (!op || op.valor === null) return;
    const w = a.perfisAvaliador.includes(pergunta.perfil)
      ? DADOS.config.pesoPerfilCorrespondente : DADOS.config.pesoOutros;
    soma += w * op.valor; pesos += w;
  });
  return pesos ? soma / pesos : null;
}

function notaPerfil(perfilId, avaliacoes) {
  const notas = DADOS.perguntas.filter(q => q.perfil === perfilId)
    .map(q => notaPergunta(q, avaliacoes)).filter(n => n !== null);
  if (!notas.length) return null;
  return (notas.reduce((a, b) => a + b, 0) / notas.length) * 100;
}

function faixa(nota) {
  return DADOS.config.faixas.find(f => nota >= f.min).rotulo;
}

async function iniciar() {
  try { await carregarDados(); }
  catch (e) {
    document.getElementById("conteudo").innerHTML =
      '<p class="erro">Erro ao carregar as perguntas. Abra o site com a extensão Live Server do VS Code.</p>';
    return;
  }

  renderPerfis();

  document.getElementById("btn-sem-perfil").addEventListener("click", () => {
    salvarEContinuar([]);
  });

  document.getElementById("form-perfil").addEventListener("submit", e => {
    e.preventDefault();

    const marcados = [
      ...document.querySelectorAll('input[name="perfil"]:checked')
    ].map(i => i.value);
    const nenhum = document.getElementById("perfil-nenhum").checked;

    if (marcados.length === 0 && !nenhum) {
      document.getElementById("erro-perfil").textContent =
        "Escolha pelo menos uma opção para continuar.";
      return;
    }

    salvarEContinuar(marcados);
  });

  document.getElementById("btn-editar")?.addEventListener("click", editarPerfis);
  document.getElementById("btn-perfil-topo")?.addEventListener("click", editarPerfis);
  document.getElementById("btn-perfil-mapa")?.addEventListener("click", editarPerfis);

  // Retorno direto: quem já escolheu perfil vai direto para o mapa.
  if (localStorage.getItem(CHAVE) !== null) {
    renderResumo();
    mostrar("resumo");
  }
}
/* Letras maiores para Idoso e Baixa visão */
function atualizarFonteMaior() {
  const perfis = perfisSalvos();
  const precisa = perfis.includes("idoso") || perfis.includes("visual");
  document.documentElement.classList.toggle("fonte-maior", precisa);
}

// Chama sempre que os perfis mudam
const originalSalvarEContinuar = salvarEContinuar;
salvarEContinuar = function (perfisEscolhidos) {
  originalSalvarEContinuar(perfisEscolhidos);
  atualizarFonteMaior();
};

// Chama ao carregar a página (para quem já escolheu antes)
atualizarFonteMaior();
iniciar();
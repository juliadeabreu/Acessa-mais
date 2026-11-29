let promessaCarregamentoGoogle = null;
let promessaInicializacaoMapa = null;

let mapaAcessa = null;
let marcadorAcessa = null;
let marcadoresResultados = [];

let ClassePlace = null;
let ClasseSugestao = null;
let ClasseToken = null;
let ClasseMarcador = null;

let tokenSessao = null;
let temporizadorSugestoes = null;

window.localSelecionadoAcessa = null;

const idAc = (id) => document.getElementById(id);

function definirStatus(texto, erro = false) {
  const status = idAc("status-mapa");
  status.textContent = texto;
  status.classList.toggle("status-erro", erro);
}

async function obterChaveGoogle() {
  const resp = await fetch("/api/maps-key");
  if (!resp.ok) {
    throw new Error("Não foi possível obter a chave do Google Maps.");
  }
  const dados = await resp.json();
  if (!dados.key) {
    throw new Error("Chave do Google Maps não configurada no backend.");
  }
  return dados.key;
}

function carregarGoogleMaps(chave) {
  if (window.google?.maps?.importLibrary) return Promise.resolve();
  if (promessaCarregamentoGoogle) return promessaCarregamentoGoogle;

  promessaCarregamentoGoogle = new Promise((resolve, reject) => {
    window.googleMapsDemoPronto = () => {
      resolve();
      delete window.googleMapsDemoPronto;
    };

    const parametros = new URLSearchParams({
      key: chave,
      loading: "async",
      callback: "googleMapsDemoPronto",
      v: "weekly",
      language: "pt-BR",
      region: "BR"
    });

    const script = document.createElement("script");
    script.src = "https://maps.googleapis.com/maps/api/js?" + parametros;
    script.async = true;
    script.onerror = () =>
      reject(new Error("Não foi possível carregar a biblioteca do Google Maps."));
    document.head.appendChild(script);
  });

  return promessaCarregamentoGoogle;
}

function criarPin(rotulo, ativo) {
  const pin = document.createElement("div");
  pin.className = "pin-acessa" + (ativo ? " pin-acessa--ativo" : "");
  pin.textContent = rotulo;
  return pin;
}

function limparMarcadoresResultados() {
  marcadoresResultados.forEach((m) => { m.map = null; });
  marcadoresResultados = [];
}

function desenharMarcadoresResultados(locais) {
  limparMarcadoresResultados();

  locais.forEach((local) => {
    const marcador = new ClasseMarcador({
      map: mapaAcessa,
      position: local.location,
      title: (local.displayName || "Local") + ". Toque para abrir.",
      content: criarPin("A+", false),
      gmpClickable: true
    });
    marcador.addEventListener("gmp-click", () => selecionarLocal(local));
    marcadoresResultados.push(marcador);
  });
}

function limparSelecaoLocal() {
  window.localSelecionadoAcessa = null;
  idAc("local-selecionado").hidden = true;
  if (marcadorAcessa) marcadorAcessa.map = null;
  limparMarcadoresResultados();
}

function selecionarLocal(local) {
  if (!local.location) return;

  mapaAcessa.setCenter(local.location);
  mapaAcessa.setZoom(17);

  marcadorAcessa.position = local.location;
  marcadorAcessa.title = local.displayName || "Local selecionado";
  marcadorAcessa.map = mapaAcessa;

  window.localSelecionadoAcessa = {
    placeId: local.id,
    nome: local.displayName || "Local sem nome",
    endereco: local.formattedAddress || "",
    latitude: local.location.lat(),
    longitude: local.location.lng()
  };

  idAc("nome-local").textContent = window.localSelecionadoAcessa.nome;
  idAc("endereco-local").textContent = window.localSelecionadoAcessa.endereco;
  idAc("local-selecionado").hidden = false;
  idAc("secao-resultados").hidden = true;

  if (typeof window.prepararFormularioAvaliacao === "function") {
    window.prepararFormularioAvaliacao();
  }
  if (typeof window.carregarAvaliacoesLocal === "function") {
    window.carregarAvaliacoesLocal();
  }

  definirStatus("Local selecionado: " + window.localSelecionadoAcessa.nome);
}

function mostrarResultados(locais) {
  const lista = idAc("lista-resultados");
  lista.replaceChildren();

  locais.forEach((local) => {
    const item = document.createElement("li");
    item.className = "resultado-local";

    const nome = document.createElement("h4");
    nome.textContent = local.displayName || "Local sem nome";

    const endereco = document.createElement("p");
    endereco.textContent = local.formattedAddress || "Endereço não informado";

    const botao = document.createElement("button");
    botao.type = "button";
    botao.className = "botao";
    botao.textContent = "Selecionar este local";
    botao.setAttribute(
      "aria-label",
      "Selecionar " + (local.displayName || "este local") + ", " +
        (local.formattedAddress || "endereço não informado")
    );
    botao.addEventListener("click", () => selecionarLocal(local));

    item.append(nome, endereco, botao);
    lista.appendChild(item);
  });

  idAc("secao-resultados").hidden = false;

  if (window.PainelAcessa) {
    window.PainelAcessa.registrar(
      "resultados",
      () => { idAc("secao-resultados").hidden = true; },
      () => !idAc("secao-resultados").hidden
    );
  }
}

function fecharSugestoes() {
  const lista = idAc("lista-sugestoes");
  lista.hidden = true;
  lista.replaceChildren();
}

async function buscarSugestoes(texto) {
  try {
    tokenSessao = tokenSessao || new ClasseToken();

    const { suggestions } = await ClasseSugestao.fetchAutocompleteSuggestions({
      input: texto,
      sessionToken: tokenSessao,
      includedRegionCodes: ["br"],
      language: "pt-BR",
      locationBias: mapaAcessa.getCenter()
    });

    if (texto !== idAc("campo-busca-local").value.trim()) return;

    const itens = suggestions.filter((s) => s.placePrediction).slice(0, 6);
    const lista = idAc("lista-sugestoes");
    lista.replaceChildren();

    if (itens.length === 0) {
      lista.hidden = true;
      return;
    }

    itens.forEach((s) => {
      const previsao = s.placePrediction;
      const li = document.createElement("li");
      const botao = document.createElement("button");
      botao.type = "button";

      const nome = document.createElement("strong");
      nome.textContent = previsao.mainText?.toString() || previsao.text.toString();

      const detalhe = document.createElement("small");
      detalhe.textContent = previsao.secondaryText?.toString() || "";

      botao.append(nome, detalhe);
      botao.addEventListener("click", () => escolherSugestao(previsao));
      li.appendChild(botao);
      lista.appendChild(li);
    });

    lista.hidden = false;
    definirStatus(itens.length + " sugestão(ões) disponível(is).");
  } catch (erro) {
    console.error("Erro no autocomplete:", erro);
    fecharSugestoes();
  }
}

async function escolherSugestao(previsao) {
  fecharSugestoes();
  try {
    const local = previsao.toPlace();
    await local.fetchFields({
      fields: ["id", "displayName", "formattedAddress", "location"]
    });
    tokenSessao = null;

    limparMarcadoresResultados();
    idAc("secao-resultados").hidden = true;
    idAc("campo-busca-local").value = local.displayName || "";
    idAc("btn-limpar-busca").hidden = false;

    selecionarLocal(local);
  } catch (erro) {
    console.error("Erro ao abrir sugestão:", erro);
    definirStatus("Não foi possível abrir esse local. Tente buscar pelo nome.", true);
  }
}

function configurarAutocomplete() {
  const campo = idAc("campo-busca-local");
  const limpar = idAc("btn-limpar-busca");
  const lista = idAc("lista-sugestoes");

  campo.addEventListener("input", () => {
    limpar.hidden = !campo.value;
    clearTimeout(temporizadorSugestoes);

    const texto = campo.value.trim();
    if (texto.length < 3) {
      fecharSugestoes();
      return;
    }
    temporizadorSugestoes = setTimeout(() => buscarSugestoes(texto), 250);
  });

  campo.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown") {
      const primeiro = lista.querySelector("button");
      if (primeiro) {
        e.preventDefault();
        primeiro.focus();
      }
    }
  });

  lista.addEventListener("keydown", (e) => {
    const botoes = [...lista.querySelectorAll("button")];
    const i = botoes.indexOf(document.activeElement);
    if (e.key === "ArrowDown" && i < botoes.length - 1) {
      e.preventDefault();
      botoes[i + 1].focus();
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      (i > 0 ? botoes[i - 1] : campo).focus();
    }
  });

  limpar.addEventListener("click", () => {
    campo.value = "";
    limpar.hidden = true;
    fecharSugestoes();
    campo.focus();
  });

  document.addEventListener("click", (e) => {
    if (!e.target.closest("#form-busca-local")) fecharSugestoes();
  });
}

async function buscarLocais(evento) {
  evento.preventDefault();

  const campo = idAc("campo-busca-local");
  const botao = idAc("btn-buscar-local");
  const texto = campo.value.trim();

  clearTimeout(temporizadorSugestoes);
  fecharSugestoes();

  if (!texto) {
    definirStatus("Digite o nome de um local e a cidade.", true);
    campo.focus();
    return;
  }

  botao.disabled = true;
  botao.textContent = "Buscando...";

  limparSelecaoLocal();
  idAc("secao-resultados").hidden = true;
  idAc("lista-resultados").replaceChildren();
  definirStatus("Buscando estabelecimentos...");

  try {
    const resposta = await ClassePlace.searchByText({
      textQuery: texto,
      fields: ["id", "displayName", "formattedAddress", "location"]
    });

    const locais = (resposta.places || [])
      .filter((local) => local.location)
      .slice(0, 5);

    if (locais.length === 0) {
      definirStatus("Nenhum local encontrado. Tente informar também a cidade.", true);
      return;
    }

    mostrarResultados(locais);
    desenharMarcadoresResultados(locais);

    const limites = new google.maps.LatLngBounds();
    locais.forEach((local) => limites.extend(local.location));

    if (locais.length === 1) {
      mapaAcessa.setCenter(locais[0].location);
      mapaAcessa.setZoom(16);
    } else {
      mapaAcessa.fitBounds(limites, { top: 90, bottom: 280, left: 40, right: 40 });
    }

    definirStatus(
      locais.length + " resultado(s) exibido(s). Confira os endereços e selecione um local."
    );
  } catch (erro) {
    console.error("Erro na busca de locais:", erro);
    definirStatus(
      "Não foi possível realizar a busca. Confira sua conexão e tente de novo.",
      true
    );
  } finally {
    botao.disabled = false;
    botao.textContent = "Buscar";
  }
}

async function montarMapa() {
  definirStatus("Carregando o Google Maps...");

  const chave = await obterChaveGoogle();
  await carregarGoogleMaps(chave);

  const { Map } = await google.maps.importLibrary("maps");
  const { AdvancedMarkerElement } = await google.maps.importLibrary("marker");
  const { Place, AutocompleteSuggestion, AutocompleteSessionToken } =
    await google.maps.importLibrary("places");

  ClassePlace = Place;
  ClasseSugestao = AutocompleteSuggestion;
  ClasseToken = AutocompleteSessionToken;
  ClasseMarcador = AdvancedMarkerElement;

  mapaAcessa = new Map(idAc("area-mapa"), {
    center: { lat: -23.5505, lng: -46.6333 },
    zoom: 12,
    mapId: "DEMO_MAP_ID",
    streetViewControl: false,
    mapTypeControl: false,
    fullscreenControl: false,
    clickableIcons: false,
    gestureHandling: "greedy",
    zoomControlOptions: { position: google.maps.ControlPosition.RIGHT_CENTER }
  });

  marcadorAcessa = new AdvancedMarkerElement({
    content: criarPin("A+", true),
    zIndex: 10
  });

  idAc("form-busca-local").addEventListener("submit", buscarLocais);
  configurarAutocomplete();

  idAc("btn-buscar-local").disabled = false;
  definirStatus("Mapa carregado. Digite um estabelecimento ou escolha uma sugestão.");
}

window.iniciarMapaAcessa = function () {
  if (!promessaInicializacaoMapa) {
    promessaInicializacaoMapa = montarMapa().catch((erro) => {
      console.error("Erro ao iniciar o mapa:", erro);
      definirStatus(
        "Não foi possível iniciar o mapa. Confira a chave, sua conexão e o Console do navegador.",
        true
      );
    });
  }
  return promessaInicializacaoMapa;
};
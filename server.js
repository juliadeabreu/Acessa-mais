const express = require("express");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 3000;

const GOOGLE_MAPS_KEY = process.env.GOOGLE_MAPS_KEY;
const ORIGENS_PERMITIDAS = (process.env.ORIGENS_PERMITIDAS || "")
  .split(",")
  .map((s) => s.trim().replace(/\/$/, ""))
  .filter(Boolean);

if (!GOOGLE_MAPS_KEY) {
  console.error("Defina GOOGLE_MAPS_KEY nas variáveis de ambiente do Render.");
}

// Arquivos do servidor que nunca devem ser baixados pelo navegador
const BLOQUEADOS = [
  "/server.js",
  "/package.json",
  "/package-lock.json",
  "/render.yaml",
  "/.env",
  "/.gitignore"
];

app.use((req, res, next) => {
  const caminho = req.path.toLowerCase();
  if (
    BLOQUEADOS.includes(caminho) ||
    caminho.startsWith("/node_modules") ||
    caminho.startsWith("/.git")
  ) {
    return res.status(404).send("Not found");
  }
  next();
});

// Entrega a chave só para chamadas vindas do próprio site
app.get("/api/maps-key", (req, res) => {
  const origem = (req.headers.origin || "").replace(/\/$/, "");
  const referer = req.headers.referer || "";
  const mesmoSite = req.headers["sec-fetch-site"] === "same-origin";

  const refererOk = ORIGENS_PERMITIDAS.some((o) => referer.startsWith(o + "/") || referer === o);
  const origemOk = ORIGENS_PERMITIDAS.includes(origem);

  const permitido =
    ORIGENS_PERMITIDAS.length === 0 ? mesmoSite : origemOk || refererOk;

  if (!permitido || !GOOGLE_MAPS_KEY) {
    return res.status(403).json({ erro: "Origem não permitida." });
  }

  res.set("Cache-Control", "no-store");
  res.json({ key: GOOGLE_MAPS_KEY });
});

// Site estático (index.html, css, js, perguntas.json...)
app.use(
  express.static(__dirname, {
    dotfiles: "ignore",
    extensions: ["html"]
  })
);

app.listen(PORT, () => {
  console.log("Servidor rodando na porta " + PORT);
});
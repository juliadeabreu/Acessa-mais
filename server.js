const express = require("express");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 3000;

// Chave fica só aqui, em variável de ambiente, nunca no código.
const GOOGLE_MAPS_KEY = process.env.GOOGLE_MAPS_KEY;

if (!GOOGLE_MAPS_KEY) {
  console.error("Defina GOOGLE_MAPS_KEY nas variáveis de ambiente do Render.");
}

// Servir os arquivos do site
app.use(express.static(path.join(__dirname, "public")));

// Endpoint que entrega a chave só para o seu domínio
app.get("/api/maps-key", (req, res) => {
  const origem = req.headers.origin || "";
  const permitidos = (process.env.ORIGENS_PERMITIDAS || "")
    .split(",")
    .map(s => s.trim())
    .filter(Boolean);

  const ok = permitidos.length === 0 || permitidos.includes(origem);

  if (!ok || !GOOGLE_MAPS_KEY) {
    return res.status(403).json({ erro: "Origem não permitida." });
  }

  res.json({ key: GOOGLE_MAPS_KEY });
});

app.listen(PORT, () => {
  console.log("Servidor rodando na porta " + PORT);
});
// ─── Config ───────────────────────────────────────────────────────────────────
// Altere para a URL real do seu N8N webhook após importar o workflow
const WEBHOOK_URL = "http://localhost:5678/webhook/sia-terrenos";

// ─── State ────────────────────────────────────────────────────────────────────
const formCard = document.getElementById("form-card");
const loadingCard = document.getElementById("loading-card");
const resultCard = document.getElementById("result-card");
const form = document.getElementById("sia-form");
const errorMsg = document.getElementById("error-msg");
const btnEnviar = document.getElementById("btn-enviar");

let progressTimer = null;

// ─── Step bar ─────────────────────────────────────────────────────────────────
function setStep(n) {
  for (let i = 1; i <= 3; i++) {
    const s = document.getElementById(`step${i}`);
    const c = document.getElementById(`conn${i}`);
    s.className = "step" + (i < n ? " done" : i === n ? " active" : "");
    if (c)
      c.className =
        "step-connector" + (i < n ? " done" : i === n ? " partial" : "");
  }
}

// ─── Progress animation ───────────────────────────────────────────────────────
function animateProgress() {
  const steps = [
    { id: "ps-1", delay: 300 },
    { id: "ps-2", delay: 900 },
    { id: "ps-3", delay: 1800 },
    { id: "ps-4", delay: 2800 },
    { id: "ps-5", delay: 3800 },
    { id: "ps-6", delay: 4800 },
  ];

  steps.forEach(({ id }) => {
    const li = document.getElementById(id);
    li.className = "";
    li.querySelector(".ps-icon").textContent = getIcon(id);
  });

  steps.forEach(({ id, delay }, idx) => {
    progressTimer = setTimeout(() => {
      if (idx > 0) {
        const prev = document.getElementById(steps[idx - 1].id);
        prev.className = "done";
        prev.querySelector(".ps-icon").textContent = "✓";
      }
      document.getElementById(id).className = "doing";
    }, delay);
  });
}

function getIcon(id) {
  const icons = {
    "ps-1": "📡",
    "ps-2": "🔍",
    "ps-3": "🧠",
    "ps-4": "📐",
    "ps-5": "⚖️",
    "ps-6": "📋",
  };
  return icons[id] || "●";
}

function finishProgress() {
  clearTimeout(progressTimer);
  ["ps-1", "ps-2", "ps-3", "ps-4", "ps-5", "ps-6"].forEach((id) => {
    const li = document.getElementById(id);
    li.className = "done";
    li.querySelector(".ps-icon").textContent = "✓";
  });
}

// ─── Show / Hide ──────────────────────────────────────────────────────────────
function showLoading() {
  formCard.style.display = "none";
  resultCard.style.display = "none";
  loadingCard.style.display = "block";
  setStep(2);
  animateProgress();
}

function showResult(data) {
  finishProgress();
  setTimeout(() => {
    loadingCard.style.display = "none";
    buildResult(data);
    resultCard.style.display = "block";
    setStep(3);
  }, 600);
}

function showForm() {
  resultCard.style.display = "none";
  loadingCard.style.display = "none";
  formCard.style.display = "block";
  form.reset();
  showError("");
  btnEnviar.disabled = false;
  setStep(1);
}

function showError(msg) {
  errorMsg.textContent = msg;
  errorMsg.style.display = msg ? "block" : "none";
}

// ─── Build result ─────────────────────────────────────────────────────────────
function formatCurrency(val) {
  if (!val && val !== 0) return "—";
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    maximumFractionDigits: 0,
  }).format(val);
}

function formatArea(val) {
  if (!val && val !== 0) return "—";
  return `${Number(val).toLocaleString("pt-BR")} m²`;
}

function buildResult(data) {
  const verdictArea = document.getElementById("verdict-area");
  const dataGrid = document.getElementById("data-grid");

  const isSuccess = data.status === "success";
  const isWarn = data.status === "warn";
  const bannerClass = isSuccess ? "success" : isWarn ? "warn" : "info";
  const bannerIcon = isSuccess ? "🎉" : isWarn ? "⚠️" : "ℹ️";
  const bannerTitle = isSuccess
    ? "Proposta Recebida — Prioridade Alta!"
    : "Proposta Registrada";

  verdictArea.innerHTML = `
    <div class="verdict-banner ${bannerClass}">
      <span class="verdict-icon">${bannerIcon}</span>
      <div class="verdict-text">
        <h3>${bannerTitle}</h3>
        <p>${data.mensagem || "Proposta processada com sucesso."}</p>
      </div>
    </div>
  `;

  const d = data.dados || {};
  const prioridade = data.prioridade || "—";
  const tagClass = prioridade === "Alta" ? "alta" : "baixa";
  const tagDot = prioridade === "Alta" ? "🟢" : "🔵";

  dataGrid.innerHTML = `
    <div class="data-cell">
      <div class="dc-label">Cidade</div>
      <div class="dc-value highlight">${d.cidade || "—"}</div>
    </div>
    <div class="data-cell">
      <div class="dc-label">Área</div>
      <div class="dc-value">${formatArea(d.area_m2)}</div>
    </div>
    <div class="data-cell">
      <div class="dc-label">Valor Pedido</div>
      <div class="dc-value">${formatCurrency(d.valor)}</div>
    </div>
    <div class="data-cell">
      <div class="dc-label">Valor / m²</div>
      <div class="dc-value">${formatCurrency(d.valor_por_m2)}</div>
    </div>
    <div class="data-cell">
      <div class="dc-label">Classificação Sia</div>
      <div class="dc-value" style="font-size:13px">${data.classificacao || "—"}</div>
    </div>
    <div class="data-cell">
      <div class="dc-label">Prioridade</div>
      <div class="dc-value">
        <span class="tag-prioridade ${tagClass}">${tagDot} ${prioridade}</span>
      </div>
    </div>
  `;
}

// ─── Form Submit ──────────────────────────────────────────────────────────────
form.addEventListener("submit", async (e) => {
  e.preventDefault();
  showError("");

  const nome = document.getElementById("nome_corretor").value.trim();
  const email = document.getElementById("email").value.trim();
  const descricao = document.getElementById("descricao").value.trim();

  if (!nome) {
    showError("Por favor, informe o nome do corretor.");
    return;
  }
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    showError("Por favor, informe um e-mail válido.");
    return;
  }
  if (!descricao || descricao.length < 20) {
    showError("Descreva o terreno com pelo menos 20 caracteres.");
    return;
  }

  btnEnviar.disabled = true;
  showLoading();

  try {
    const response = await fetch(WEBHOOK_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ nome_corretor: nome, email, descricao }),
    });

    if (!response.ok) {
      const errBody = await response.text();
      throw new Error(`Servidor retornou ${response.status}: ${errBody}`);
    }

    showResult(await response.json());
  } catch (err) {
    loadingCard.style.display = "none";
    formCard.style.display = "block";
    btnEnviar.disabled = false;
    setStep(1);

    if (err.name === "TypeError") {
      showError(
        "Não foi possível conectar ao servidor. Verifique se o N8N está rodando e se a URL do webhook está correta em WEBHOOK_URL.",
      );
    } else {
      showError(`Erro: ${err.message}`);
    }
  }
});

// ─── Reset ────────────────────────────────────────────────────────────────────
document.getElementById("btn-reset").addEventListener("click", showForm);

// Init
setStep(1);

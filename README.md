# Portal Sia — Expansão de Terrenos

Portal onde corretores parceiros enviam oportunidades de terrenos e recebem o veredito da **Sia** (Seazone IA) sem intervenção humana.

---

## Estrutura do Projeto

```
seazone/
├── frontend/
│   ├── index.html      ← Página do portal
│   ├── style.css       ← Estilos
│   ├── app.js          ← Lógica JavaScript
│   └── Dockerfile      ← Imagem Docker (nginx:alpine)
├── n8n/
│   ├── workflow_principal.json
│   └── workflow_sub_identificacao_corretor.json
└── README.md
```

---

## Arquitetura

```
Corretor preenche formulário
        │
        ▼
[ Frontend — Docker / nginx:alpine ]
  POST /webhook/sia-terrenos
        │
        ▼
┌─────────────────────────────────────────────────────────────┐
│  N8N WORKFLOW PRINCIPAL                                      │
│                                                              │
│  Webhook → Preparar Dados → Google Sheets (Verificar        │
│  Corretor) → IF Cadastrado?                                  │
│                │                    │                        │
│            TRUE (✓)           FALSE (✗)                     │
│                │                    │                        │
│     Groq — Llama 3.3 70B    Respond 403                     │
│     (Sia Analisa)                                            │
│                │                                             │
│     Code (Parse + Decide)                                    │
│                │                                             │
│     Google Sheets ← Salvar Terreno                          │
│                │                                             │
│     Google Sheets ← Salvar Log                              │
│                │                                             │
│     Respond JSON → { veredito, dados, prioridade }          │
└─────────────────────────────────────────────────────────────┘
        │
        ▼
[ Frontend exibe card de resultado (Alta/Baixa prioridade) ]
```

---

## Pré-requisitos

| Ferramenta     | Versão mínima                       |
| -------------- | ----------------------------------- |
| Node.js        | 18+ (para rodar N8N via `npx`)      |
| Docker         | qualquer versão recente             |
| Conta Groq     | gratuita — https://console.groq.com |
| Google Account | para Google Sheets (OAuth2)         |

---

## Como Rodar

### 1. N8N (backend / automação)

Não precisa instalação prévia — rode via `npx`:

```bash
npx n8n
```

Aguarde a mensagem no terminal:

```
Editor is now accessible via:
http://localhost:5678
```

Acesse http://localhost:5678 e conclua o setup inicial (criação de conta local).

> O N8N fica ativo enquanto o terminal estiver aberto.

---

### 2. Frontend (Docker)

```bash
cd frontend
docker build -t portal-sia .
docker run -p 3000:80 portal-sia
```

Acesse: http://localhost:3000

---

## Configuração Completa

### 1. Preparar Google Sheets

Crie uma planilha com **3 abas**:

#### Aba `Corretores`

| email                  | nome_corretor | creci     | ativo |
| ---------------------- | ------------- | --------- | ----- |
| bryan.nevesp@gmail.com | Bryan Neves   | CRECI-001 | TRUE  |

> Cadastre os e-mails dos corretores autorizados. O workflow verifica esta aba antes de processar qualquer proposta.

#### Aba `Terrenos`

| timestamp | nome_corretor | email | descricao | cidade | area_m2 | valor | valor_por_m2 | classificacao | prioridade |
| --------- | ------------- | ----- | --------- | ------ | ------- | ----- | ------------ | ------------- | ---------- |

#### Aba `Logs`

| timestamp | event | email_corretor | input_usuario | decisao_ia | prioridade | cidade_extraida | area_extraida | valor_extraido | ia_raw_response |
| --------- | ----- | -------------- | ------------- | ---------- | ---------- | --------------- | ------------- | -------------- | --------------- |

Copie o ID da planilha da URL:

```
https://docs.google.com/spreadsheets/d/SEU_ID_AQUI/edit
```

---

### 2. Configurar Credenciais no N8N

#### Google Sheets (OAuth2)

1. No N8N: **Settings → Credentials → New**
2. Tipo: `Google Sheets OAuth2 API`
3. Siga o fluxo OAuth com sua conta Google

#### Groq API

1. Acesse https://console.groq.com e crie uma conta gratuita
2. Gere uma API Key em **API Keys → Create API Key**
3. No N8N: **Settings → Credentials → New**
4. Tipo: `Groq API`
5. Cole sua API Key

---

### 3. Importar os Workflows

**Ordem:** sub-workflow primeiro, depois o principal.

1. N8N → **Workflows → Import from file** → `n8n/workflow_sub_identificacao_corretor.json`
   - Salve e anote o ID gerado (aparece na URL: `.../workflow/SEU_ID`)

2. N8N → **Workflows → Import from file** → `n8n/workflow_principal.json`

Após importar, clique nos nós do Google Sheets e Groq e vincule as credenciais pelo dropdown. Configure também o **Spreadsheet ID** nos nós do Google Sheets.

Após publicar o sub-workflow (passo 4), anote o ID numérico dele (aparece na URL do N8N: `.../workflow/123`). No workflow principal, abra o nó **"Identificar Corretor (Sub-Workflow)"** e selecione o sub-workflow pelo dropdown — ou substitua `SEU_SUB_WORKFLOW_ID` no JSON pelo ID real antes de importar.

---

### 4. Publicar os Workflows

1. Abra o **sub-workflow** → clique em **Publish**
2. Abra o **workflow principal** → clique em **Publish**

O webhook ficará disponível em:

```
http://localhost:5678/webhook/sia-terrenos
```

---

### 5. Testar

Use os dados abaixo no formulário do portal:

```
Nome: Bryan Neves
E-mail: bryan.nevesp@gmail.com (deve estar cadastrado na aba Corretores)
Descrição: Tenho um terreno de 500m² em Florianópolis, frente mar,
           no bairro Jurerê Internacional. Peço R$ 2 milhões.
           Documentação toda em dia.
```

**Resultado esperado:**

```json
{
  "prioridade": "Alta",
  "classificacao": "Interesse Imediato / Prioridade Alta",
  "cidade": "Florianópolis",
  "area_m2": 500,
  "valor": 2000000
}
```

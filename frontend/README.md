# FIPE System — Front-End

Interface web para consulta de preços na Tabela FIPE (carros, motos e caminhões).
HTML5, CSS3 e JavaScript Vanilla, sem frameworks e sem dependências.

**Regra de arquitetura:** o navegador só fala com o Back-End do FIPE System
(`http://127.0.0.1:8000/api/v1`). Nunca chama a Parallelum diretamente.

## Estrutura

```text
frontend/
├── index.html
├── README.md
└── assets/
    ├── css/    reset.css · style.css · responsive.css
    ├── js/     api.js · veiculos.js · main.js
    └── images/
```

| Arquivo | Responsabilidade |
|---|---|
| `api.js` | URL base única, GET reutilizável, timeout (20 s), erros HTTP/rede/JSON inválido, um método por endpoint |
| `veiculos.js` | Abas de tipo, selects dependentes, validação, consulta, resultado, controle de corridas entre requisições |
| `main.js` | Tema claro/escuro (`localStorage`, chave `fipe-tema`), ano do rodapé, indicador de conexão |

## Como executar

1. **Back-End** (pasta `backend`, com o ambiente virtual ativo):
   ```bash
   uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
   ```
2. **Libere o CORS** (próxima seção).
3. **Front-End** na porta 5500, de uma destas formas:
   - VS Code + extensão Live Server: botão direito em `index.html` → *Open with Live Server*; ou
   - `cd frontend && python -m http.server 5500 --bind 127.0.0.1`
4. Abra `http://127.0.0.1:5500`.

Para mudar a URL da API, edite **somente** `API_BASE_URL` em `assets/js/api.js`.

## CORS (obrigatório em desenvolvimento)

Front (porta 5500) e Back (porta 8000) são origens diferentes. Hoje o
`app/main.py` **não tem** `CORSMiddleware`, então o navegador bloqueia as
chamadas. Adicione o middleware **dentro de `create_app()`**, logo após criar
`application` (sem criar outra instância do FastAPI):

```python
from fastapi.middleware.cors import CORSMiddleware

def create_app() -> FastAPI:
    application = FastAPI(
        title=settings.APP_NAME,
        version="1.0.0",
        description="API própria para consulta de dados FIPE via Parallelum.",
        lifespan=lifespan,
    )

    application.add_middleware(
        CORSMiddleware,
        allow_origins=["http://127.0.0.1:5500", "http://localhost:5500"],
        allow_credentials=False,
        allow_methods=["GET"],
        allow_headers=["Accept", "Content-Type"],
    )
    # ... exception handlers e routers continuam como estão
```

Sintoma de CORS ausente: a página mostra "Não foi possível conectar ao
servidor…" e o console do navegador acusa bloqueio de CORS.

## O que foi verificado no Back-End enviado

- Rotas e prefixo `/api/v1` conferem com o contrato.
- O Back-End apenas repassa a resposta da Parallelum **v2**.
  Em `/modelos` o formato esperado é **lista direta** `[{code,name}]` (é o que o
  teste `tests/test_api.py` usa), e não `{"modelos":[…]}` como no prompt.
  O Front-End aceita **os dois formatos**.
- Erros vêm como `{"error":{"code","message"}}` (404, 422, 502, 503, 504).
  O Front-End mostra mensagens próprias por status e nunca exibe o corpo do erro.
- Tipo inválido retorna 422; o Front-End já barra tipos fora de
  `cars`, `motorcycles` e `trucks` antes de enviar.

## Comportamentos de interface

- Aba **Carros** carrega as marcas ao abrir a página.
- Trocar tipo, marca ou modelo cancela requisições pendentes e limpa os campos seguintes; respostas antigas são descartadas.
- Códigos como `2011-3` são enviados exatamente como recebidos (com `encodeURIComponent`).
- Ano `32000` (padrão FIPE para zero km) é exibido como "Zero km"; o código enviado não muda.
- Dados da API são inseridos com `textContent` (sem `innerHTML`).
- O indicador "Consulta online" muda para "Servidor indisponível" quando uma requisição falha por rede ou timeout.

## Testes

**Realizados (automatizados, Node.js, `fetch` simulado):** `api.js` — listas em
ambos os formatos, `code` numérico convertido para string, preservação de
`2011-3`, `encodeURIComponent`, HTTP 404/422/502/503, JSON inválido, formato
inesperado, lista vazia, back-end desligado, cancelamento, tipo inválido.
Verificação estática: sintaxe dos 3 arquivos JS, todos os IDs usados no JS existem
no HTML e todos os caminhos de CSS/JS do `index.html` existem.

**Ainda precisam ser feitos (em navegador, com o Back-End real):**
- Fluxo completo com dados reais da Parallelum (carros, motos e caminhões).
- Aparência nos temas claro/escuro e contraste (revisão visual).
- Layout em 360, 390, 768, 1024, 1366 e 1920 px e ausência de rolagem horizontal.
- Persistência do tema após recarregar; navegação por teclado e leitor de tela.
- Timeout real e erros 502/504 vindos do Back-End de verdade.
- Usabilidade do `<select>` com marcas que têm milhares de modelos.

# FIPE System — Backend

API própria em FastAPI que consulta a API FIPE da Parallelum. Nesta versão não há banco de dados: os dados são consultados em tempo real na fonte externa.

## Requisitos

- Python 3.10 ou superior
- Acesso à internet para consultar a Parallelum

## Instalação no Windows (PowerShell)

Entre na pasta `backend`:

```powershell
cd backend
py -m venv venv
.\venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
pip install -r requirements.txt
Copy-Item .env.example .env
```

Se o PowerShell bloquear a ativação do ambiente virtual, consulte a política de execução do seu Windows ou execute o Python pelo caminho do ambiente virtual.

## Executar

Ainda dentro da pasta `backend`:

```powershell
uvicorn app.main:app --reload
```

Documentação interativa: http://127.0.0.1:8000/docs

Verificação de saúde: http://127.0.0.1:8000/api/v1/saude

## Endpoints

| Método | Caminho |
|---|---|
| GET | `/api/v1/veiculos/{tipo_veiculo}/marcas` |
| GET | `/api/v1/veiculos/{tipo_veiculo}/marcas/{marca_id}/modelos` |
| GET | `/api/v1/veiculos/{tipo_veiculo}/marcas/{marca_id}/modelos/{modelo_id}/anos` |
| GET | `/api/v1/veiculos/{tipo_veiculo}/marcas/{marca_id}/modelos/{modelo_id}/anos/{ano_id}` |

Valores aceitos para `tipo_veiculo`:

- `cars`
- `motorcycles`
- `trucks`

Exemplo de consulta de preço:

```text
GET /api/v1/veiculos/cars/marcas/59/modelos/5940/anos/2011-3
```

O identificador de ano deve ser enviado completo, por exemplo `2011-3`, e não apenas `2011`.

## Respostas de erro

Os erros controlados seguem este formato:

```json
{
  "error": {
    "code": "fipe_unavailable",
    "message": "Não foi possível comunicar com a fonte FIPE."
  }
}
```

Principais situações:

- `422`: parâmetros inválidos, inclusive tipo de veículo não permitido.
- `404`: recurso não encontrado na fonte FIPE.
- `502`: erro da fonte externa ou resposta inválida.
- `503`: fonte FIPE indisponível.
- `504`: tempo limite excedido.

A API não devolve detalhes internos, URLs de infraestrutura ou rastreamentos de exceção ao consumidor.

## Testes automatizados

Os testes não fazem chamadas reais à Parallelum. Eles usam um cliente falso para validar as rotas e os contratos básicos.

```powershell
python -m pytest -v
```

## Organização

- `api/routes`: recebe requisições HTTP e define os endpoints.
- `services`: representa os casos de uso e coordena as consultas.
- `integrations`: comunica com a API externa Parallelum.
- `core`: configurações e exceções compartilhadas.
- `tests`: testes automatizados.

## Observações

- Não existe persistência, cache ou histórico nesta versão.
- O frontend deve consumir somente esta API, nunca chamar a Parallelum diretamente.
- Não versionar o arquivo `.env`; use `.env.example` como modelo.
- Antes de publicar em produção, configure HTTPS, logging, monitoramento, limites de requisição e uma política de cache adequada.

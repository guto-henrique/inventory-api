# Sistema de Gestão de Inventário

![Tests](https://github.com/guto-henrique/inventory-api/actions/workflows/tests.yml/badge.svg)

Aplicação Fullstack para gerenciamento de categorias, produtos e movimentações contábeis de estoque, com API REST em FastAPI, controle de concorrência no PostgreSQL, migrations versionadas, testes automatizados e painel interativo em React + Vite.

## Tecnologias

- **Backend:** Python, FastAPI, Pydantic v2, SQLAlchemy 2.0, PostgreSQL 16, Alembic e Pytest
- **Frontend:** React, Vite e CSS moderno
- **Infraestrutura:** Docker, Docker Compose, Nginx e GitHub Actions

## Executar

**Pré-requisitos:** Docker e Docker Compose.

```bash
git clone https://github.com/guto-henrique/inventory-api.git
cd inventory-api

cp .env.example .env

docker compose up --build -d
docker compose exec api alembic upgrade head
```

- **Painel Web (React):** `http://localhost:5173`
- **API REST:** `http://localhost:8000`

Para carregar dados de exemplo (12 categorias, 60 produtos e histórico de movimentações):

```bash
docker compose exec api python -m app.seed
```

Para parar a aplicação:

```bash
docker compose down
```

## Painel Operacional (Frontend)

### Catálogo de Produtos e Indicadores em Tempo Real
![Catálogo de Produtos e Estoque](docs/frontend-products.png)

### Livro-Razão de Movimentações (Auditoria e Estorno)
![Livro-Razão de Movimentações](docs/frontend-movements.png)

### Tratamento Visual de Regras de Negócio (`409 Conflict`)
| Proteção contra Estoque Negativo | Integridade Referencial de Categorias |
| --- | --- |
| ![Modal Saída 409](docs/frontend-modal-409.png) | ![Modal Categoria 409](docs/frontend-categories-409.png) |

## Documentação da API

- Swagger UI: `http://localhost:8000/docs`
- ReDoc: `http://localhost:8000/redoc`

![Swagger UI](docs/swagger.png)

## Endpoints

| Recurso | Operações |
| --- | --- |
| Categorias | `POST`, `GET`, `GET/{id}`, `PUT/{id}`, `DELETE/{id}` |
| Produtos | `POST`, `GET`, `GET/{id}`, `PUT/{id}`, `DELETE/{id}` |
| Movimentações | `POST`, `GET`, `GET/{id}`, `DELETE/{id}` |

## Regras de negócio

- O estoque não pode ficar negativo (controle transacional com lock pessimista `SELECT ... FOR UPDATE`).
- O saldo de estoque não pode ser editado diretamente via `PUT /products`, apenas por movimentações (`IN` / `OUT`).
- Produtos usam *soft delete* (`active = false`) para preservar o histórico contábil.
- Produtos inativos não recebem novas movimentações nem permitem estornos.
- Categorias com produtos vinculados não podem ser excluídas.
- Movimentações são imutáveis para edição; a exclusão realiza o estorno reverso validado no estoque.

## Testes

Defina `TEST_DATABASE_URL` no `.env` (veja `.env.example`) e execute:

```bash
pytest -v
```

Os testes de integração rodam automaticamente contra PostgreSQL 16 no GitHub Actions a cada push ou pull request.

## Estrutura

```text
alembic/     migrations versionadas do banco de dados
app/         código da API (models, schemas, crud, exceptions, routers)
docs/        capturas de tela do painel e da documentação OpenAPI
frontend/    interface web interativa (React + Vite + Nginx)
tests/       suíte de testes automatizados de integração (Pytest)
```
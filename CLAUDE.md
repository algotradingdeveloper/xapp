# CLAUDE.md

This file provides guidance to Claude Code when working with code in this repository.

## Project Overview

Enterprise Application Framework (EAF) - a production-ready monorepo with four backend implementations (primary .NET, plus Python, Node.js, Rust), five frontends (React SPA, Next.js SSR, shared React UI Kit, Avalonia desktop, GPUI desktop), and a shared OpenAPI specification.

## Quick Reference

### Common Commands

```bash
# Start infrastructure (Postgres, Redis, NATS, MinIO)
make dev

# Stop infrastructure
make dev-stop

# Check environment
make env-check
```

#### .NET Backend (Primary)
```bash
cd backends/dotnet
dotnet restore
dotnet build
dotnet test
dotnet run --project src/EAF.Api
```

#### Python Backend
```bash
cd backends/python
pip install -r requirements.txt
uvicorn src.eaf.main:app --reload --port 5001
pytest
```

#### Node.js Backend
```bash
cd backends/node
npm install
npm run dev
npm test
```

#### Rust Backend
```bash
cd backends/rust
cargo build
cargo run
cargo test
```

#### Frontends
```bash
cd frontends
pnpm install
pnpm --filter @eaf/react dev     # React SPA on :5173
pnpm --filter @eaf/nextjs dev    # Next.js on :3000
```

#### Docker
```bash
make dev                  # Infrastructure only
make docker-dotnet        # .NET backend + infra
make docker-python        # Python backend + infra
make docker-monitoring    # Prometheus, Grafana, Jaeger
```

## Project Structure

```
xapp/
├── spec/                          # OpenAPI 3.1 specification (source of truth)
│   ├── openapi.yaml               # Master spec
│   ├── paths/                     # Per-module endpoint definitions
│   ├── schemas/                   # JSON Schema definitions
│   └── security/                  # Security scheme definitions
│
├── backends/
│   ├── dotnet/                    # .NET 10 / ASP.NET Core (PRIMARY)
│   │   ├── src/
│   │   │   ├── EAF.Api/          # Web API host + middleware
│   │   │   ├── EAF.Core/         # Abstractions & interfaces
│   │   │   ├── EAF.Infrastructure/ # Provider implementations
│   │   │   ├── EAF.Shared/       # DTOs, requests, responses, constants
│   │   │   ├── EAF.ApiClient/    # .NET HTTP client library
│   │   │   └── EAF.Modules.*/    # Feature modules (Identity, Organizations, Teams, Users, Devices, Roles, ApiKeys)
│   │   └── tests/                # Unit, integration, architecture tests
│   ├── python/                    # Python / FastAPI + SQLAlchemy
│   ├── node/                      # Node.js / Fastify + TypeORM
│   └── rust/                      # Rust / Actix-web + sqlx
│
├── frontends/
│   ├── react-ui-kit/             # Shared Radix + Tailwind component library (@eaf/react-ui-kit)
│   ├── react/                     # React SPA (Vite)
│   ├── nextjs/                    # Next.js SSR
│   ├── avalonia/                  # Avalonia desktop (.NET)
│   └── gpui/                      # GPUI desktop (Rust)
│
├── docs/                          # Documentation
├── plan/                          # Sprint planning
├── deploy/                        # Docker, Kubernetes, Terraform
├── docker-compose.yml
└── Makefile
```

## Architecture

### Pattern: Service/Repository + Modular Monolith

All backends implement the same OpenAPI spec using consistent patterns:
- **Controllers/Handlers** - HTTP layer, input validation, response mapping
- **Services** - Business logic, returns `Result<T>` (not exceptions)
- **Repositories** - Data access, queries
- **Domain Entities** - Core business objects
- **DTOs** - Data transfer objects for API boundaries

### Key Decisions
- **Auth**: Custom-built (JWT + refresh tokens + MFA + OAuth 2.0/OIDC server)
- **Object Mapping**: Manual (zero dependencies)
- **Multi-tenancy**: Config toggle (single/multi), tenant resolved from JWT/header/subdomain
- **State Management**: Zustand + TanStack Query (frontends)
- **UI Components**: Radix UI + Tailwind CSS

### Domain Modules
| Module | Endpoints | Description |
|--------|-----------|-------------|
| Identity | `/api/v1/auth/*`, `/api/v1/oauth/*` | Auth, MFA, OAuth/OIDC |
| Organizations | `/api/v1/organizations` | Multi-tenant org management |
| Users | `/api/v1/users` | User CRUD + role assignment |
| Teams | `/api/v1/teams` | Team membership |
| Devices | `/api/v1/devices` | Device trust management |
| Roles | `/api/v1/roles`, `/api/v1/permissions` | RBAC |
| API Keys | `/api/v1/api-keys` | API key lifecycle |

### Infrastructure Providers
Swappable via configuration:
- **Database**: PostgreSQL / InMemory
- **Cache**: Redis / InMemory
- **Message Bus**: NATS / InMemory
- **Storage**: MinIO / Local filesystem
- **Email**: SMTP / Console

## Code Standards

### .NET (Primary)
- .NET 10, C# 13, file-scoped namespaces
- `Result<T>` pattern for service returns
- FluentValidation for input validation
- EF Core with interceptors (audit, soft-delete, tenant)
- xUnit + FluentAssertions + NSubstitute for testing

### Python
- Python 3.11+, FastAPI, Pydantic v2
- SQLAlchemy 2.0 async, Alembic migrations
- Type hints required, async/await throughout
- pytest + pytest-asyncio

### Node.js
- TypeScript strict mode, Fastify, TypeORM
- Zod for validation
- Vitest for testing

### Rust
- Actix-web 4, sqlx, serde
- thiserror for error types
- cargo fmt + cargo clippy

### Frontends
- TypeScript strict, React 18+
- Radix UI primitives + Tailwind CSS + CVA
- Zustand for client state, TanStack Query for server state
- Vitest + Testing Library

## Git Workflow

**Branches:** `main`, `develop`, `feature/*`, `fix/*`, `refactor/*`

**Commit Format:**
```
type(scope): description
```
Types: feat, fix, docs, style, refactor, test, chore

## Security

1. Never commit secrets - use .env or secret managers
2. Validate all inputs at system boundaries
3. Use prepared statements for database queries
4. JWT access tokens: 15 min, refresh tokens: 7 days
5. Account lockout after 5 failed attempts
6. API keys: hash-based storage, prefix for lookup
7. TOTP-based MFA with recovery codes

## Ports (Development)

| Service | Port |
|---------|------|
| .NET Backend | 5000 |
| Python Backend | 5001 |
| Node.js Backend | 5002 |
| React SPA (Vite) | 5173 |
| Next.js | 3000 |
| PostgreSQL | 5432 |
| Redis | 6379 |
| NATS | 4222 |
| MinIO API | 9000 |
| MinIO Console | 9001 |
| Grafana | 3001 |
| Jaeger | 16686 |

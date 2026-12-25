# AGENTS Guide for TWEE RECRU

This file helps AI coding agents become productive quickly in this repository.

## Project Map

- Frontend (Next.js): [front](front), entrypoint [front/app/layout.tsx](front/app/layout.tsx)
- Auth service (Node/Express): [back](back), entrypoint [back/server.js](back/server.js)
- Core service (Node/Express): [core-service](core-service), entrypoint [core-service/src/server.js](core-service/src/server.js)
- AI agent service (FastAPI): [ai-agent-service](ai-agent-service), entrypoint [ai-agent-service/app/main.py](ai-agent-service/app/main.py)
- Gateway (Nginx): [gateway](gateway), routing config [gateway/nginx.conf](gateway/nginx.conf)
- Orchestration: [docker-compose.yml](docker-compose.yml), env template [.env.example](.env.example)

Architecture and service overview: [README.md](README.md)

## Run and Verify

Preferred full stack run from repo root:

- docker compose up -d --build

Per-service local commands:

- Frontend ([front/package.json](front/package.json)): npm run dev, npm run build, npm run lint
- Auth ([back/package.json](back/package.json)): npm run dev, npm start
- Core ([core-service/package.json](core-service/package.json)): npm run dev, npm start, npm test
- AI agent ([ai-agent-service/README.md](ai-agent-service/README.md)): uvicorn app.main:app --reload --host 0.0.0.0 --port 3004

## Critical Conventions

- Gateway-first routing: if an API path looks correct in a service but fails from frontend, inspect [gateway/nginx.conf](gateway/nginx.conf) first.
- Auth propagation pattern:
  - Gateway validates token via internal /validate-token and forwards X-User-Id and X-User-Role.
  - Core verifies the Bearer JWT itself and never trusts forwarded X-User-* headers (roles: ADMIN, HR), see [core-service/src/shared/middleware/auth.js](core-service/src/shared/middleware/auth.js).
- WebSocket interview path must keep /ai/interview semantics across gateway and FastAPI:
  - Gateway WebSocket proxy is in [gateway/nginx.conf](gateway/nginx.conf).
  - Interview router is mounted with and without /ai prefix in [ai-agent-service/app/main.py](ai-agent-service/app/main.py).
  - Runtime flow is in [ai-agent-service/app/routers/interview.py](ai-agent-service/app/routers/interview.py).
- Dapr is optional (Helm `values-dapr.yaml`, see [helm/README.md](helm/README.md)):
  - Core calls the AI service through its sidecar; AI publishes `interview.completed`, handled in [core-service/src/modules/events/dapr.routes.js](core-service/src/modules/events/dapr.routes.js).
  - Without Dapr (Docker Compose), the AI service uses the HTTP webhook instead.
- AI provider in current code is Groq (not Gemini). Validate keys and model in [ai-agent-service/app/config.py](ai-agent-service/app/config.py).
- Keep host port values aligned between frontend env values and gateway host port overrides in [.env.example](.env.example) and [docker-compose.yml](docker-compose.yml).

## Where to Start for Common Tasks

- Frontend API/auth bugs:
  - [front/lib/api.ts](front/lib/api.ts)
  - [front/context/AuthContext.tsx](front/context/AuthContext.tsx)
  - [front/services/interviewService.ts](front/services/interviewService.ts)
- Recruitment/interview backend flow:
  - [core-service/src/modules/recruitment](core-service/src/modules/recruitment)
  - [ai-agent-service/app/routers/interview.py](ai-agent-service/app/routers/interview.py)
  - [ai-agent-service/app/services/ai_service.py](ai-agent-service/app/services/ai_service.py)
- Auth/profile issues:
  - [back/routes/user.js](back/routes/user.js)
  - [back/middleware/auth.js](back/middleware/auth.js)

## Documentation Links

- API contract: [openapi.yaml](front/public/docs/openapi.yaml), served at `/docs`. Update it with every route change, then run `python scripts/check_openapi.py` (also run by the CI).
- Root overview: [README.md](README.md)
- Docker transition notes: [DOCKER_TRANSITION.md](DOCKER_TRANSITION.md)
- Frontend details: [front/README.md](front/README.md)
- Core service details: [core-service/README.md](core-service/README.md)
- Auth service details: [back/README.md](back/README.md)
- AI agent details: [ai-agent-service/README.md](ai-agent-service/README.md)

Keep this file short and practical. Link to docs above for deeper background.
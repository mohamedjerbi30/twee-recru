# TWEE RECRU - Intelligent AI Recruitment Platform

> A distributed, AI-powered Human Resources management platform built with Next.js, Node.js, Python, and Llama-3-70b (via Groq).

## 🏗 Architecture Overview

The platform follows a **microservices architecture** consisting of 5 main components, orchestrated via Docker Compose and designed for Kubernetes deployment.

| Service | Technology | Description |
|---------|------------|-------------|
| **[Gateway](./gateway)** | Nginx | Reverse proxy handling routing, SSL, and WebSocket proxying for AI interviews. |
| **[Auth Service](./back)** | Node.js / Express | Identity management, JWT generation, and Multi-role RBAC. |
| **[Core Service](./core-service)** | Node.js / Express | Business logic: Recruitment, Internships, Employees, and Documents. |
| **[AI Agent](./ai-agent-service)** | Python / FastAPI | AI engine using **Groq** for CV scoring and **Deepgram** for voice interviews. |
| **[Frontend](./front)** | Next.js / React 19 | Modern dashboard for HR and Candidates with real-time feedback. |

### Infrastructure & DevSecOps
- **Databases**: MongoDB (Core & Auth), Redis (Cache & Sessions).
- **Security**: Trivy (Container scanning), Semgrep (SAST), GitLab CI/CD.
- **Orchestration**: Docker Compose (Local), Kubernetes (Cloud/Production).
- **Monitoring**: Prometheus & Grafana (kube-prometheus-stack).

---

## 🚀 Key Features

### 1. Smart Recruitment & Internship Modules
- **AI CV Analysis**: Automated extraction of skills, matching scores, and recommendations.
- **Dedicated Internship Lifecycle**: Manage "Candidats" and "Stagiaires Actifs" in separate flows.
- **Decision Engine**: HR Interview, Direct Accept, or Reject workflows.

### 2. Live AI Interviews
- **Multimodal**: Support for both Text and Voice (Real-time Speech-to-Text).
- **Context-Aware**: AI asks personalized questions based on the candidate's CV and the job description.
- **Auto-Reporting**: Generates a detailed interview report with strengths, weaknesses, and a final score.

---

## 🛠 Getting Started

### Prerequisites
- Docker & Docker Compose
- Groq API Key (for LLM)
- Deepgram API Key (for Voice)

### Quick Start (Local)
1. Clone the repository.
2. Create your root `.env` from `.env.example` and set keys.
3. Run with Docker Compose:
   ```bash
   docker compose up -d --build
   ```
4. Access the platform at `http://localhost`.

---

## ☸️ DevSecOps Roadmap

The platform is designed for a modern DevSecOps lifecycle:
- **CI/CD**: Fully automated pipeline in GitLab.
- **Scanning**: Automatic vulnerability checks in code and containers.
- **Deployment**: Zero-downtime deployments on Kubernetes.
- **Observability**: Centralized logging and metrics via the Prometheus stack.

---

## 📖 API Documentation

Served by the frontend at `/docs` (for example http://localhost:3000/docs):

- **Traffic simulation**: animated map of the messages exchanged between services (login, cache, CV analysis, interview, retries and circuit breaker, Core outage, autoscaling). `front/public/docs/index.html` also opens directly from the disk.
- **API reference**: every route, from [openapi.yaml](front/public/docs/openapi.yaml), with Swagger UI.

![Animated simulation of an AI interview: WebSocket, single-use link, event published through Dapr](front/public/docs/simulation.gif)

After changing a route, update `openapi.yaml` and run `python scripts/check_openapi.py` (needs PyYAML). The CI runs the same check.

## 📈 Load Test

Simulated users with k6, results in Prometheus and Grafana: see [tests/load/README.md](tests/load/README.md).

## ☁️ AWS Deployment

One EC2 server with k3s, Dapr and HTTPS: see [deploy/aws/README.md](deploy/aws/README.md).

## 📂 Project Structure

```bash
.
├── ai-agent-service/   # Python FastAPI + Groq/Deepgram
├── back/               # Auth Service (Node.js)
├── core-service/       # Main Business Logic (Node.js)
├── front/              # Next.js Frontend
├── gateway/            # Nginx Configuration
├── k8s/                # Kubernetes Manifests (Roadmap)
└── docker-compose.yml  # Local orchestration
```

---

**Version**: 1.2.0  
**Status**: Ready for Production / DevSecOps Phase  
**Author**: Mohamed Hedi KHOMSSI

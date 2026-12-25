# GitHub CI/CD Setup Guide (Step by Step)

This project now includes:
- `.github/workflows/ci.yml` for validation on push and pull requests.
- `.github/workflows/cd.yml` for Docker image build/push and VPS deployment.
- `deploy/docker-compose.prod.yml` for production runtime.
- `deploy/.env.production.example` as a production env template.

## 1. Push these files to GitHub

From your local project:

```bash
git add .github/workflows deploy docs/CI_CD_GITHUB.md
git commit -m "Add GitHub Actions CI/CD pipelines and production deploy templates"
git push origin main
```

## 2. Enable Actions permissions in GitHub

Open repository settings:
1. Go to `Settings` -> `Actions` -> `General`.
2. In `Workflow permissions`, select `Read and write permissions`.
3. Save.

This is required so `cd.yml` can push images to GHCR using `GITHUB_TOKEN`.

## 3. Prepare your VPS (one time)

Install Docker and Docker Compose plugin on the VPS.

Then create a deployment directory and put production files there:

```bash
mkdir -p /opt/pfa2/deploy
```

Copy `deploy/docker-compose.prod.yml` and create `/opt/pfa2/deploy/.env` from `deploy/.env.production.example`.

Example:

```bash
cp /opt/pfa2/deploy/.env.production.example /opt/pfa2/deploy/.env
# then edit /opt/pfa2/deploy/.env with real values
```

Important values:
- `GHCR_OWNER` must be your lowercase GitHub username/org.
- `IMAGE_TAG=latest` for automatic latest deploys.
- Set all API keys and secrets (`JWT_SECRET`, `GROQ_API_KEY`, `DEEPGRAM_API_KEY`, etc.).

## 4. Create a GHCR token for VPS pull access

On GitHub account settings:
1. Go to `Developer settings` -> `Personal access tokens`.
2. Create a token with at least `read:packages` scope.
3. Keep the token safely (you will use it in repository secrets).

## 5. Add repository secrets for deployment

In your repository:
1. Go to `Settings` -> `Secrets and variables` -> `Actions`.
2. Add these secrets:

- `DEPLOY_HOST`: VPS IP or domain.
- `DEPLOY_USER`: SSH user.
- `DEPLOY_SSH_KEY`: private key content for SSH access.
- `DEPLOY_PATH`: deployment root directory on server (example `/opt/pfa2`).
- `DEPLOY_GHCR_USERNAME`: GitHub username/org used for GHCR login.
- `DEPLOY_GHCR_TOKEN`: PAT with `read:packages`.

If these secrets are missing, the deploy job is skipped automatically.

## 6. How CI works

`ci.yml` runs on every push and pull request:
- Frontend: installs deps, runs lint, runs build.
- Auth service: installs deps and syntax-checks JS files.
- Core service: installs deps, syntax-checks JS, runs tests if test files exist.
- AI agent service: installs Python deps and compile-checks app code.

## 7. How CD works

`cd.yml` runs on pushes to `main` and on manual dispatch:
1. Builds and pushes Docker images to GHCR for:
   - auth-service
   - core-service
   - ai-agent-service
   - front
   - gateway
2. Tags each image as:
   - `sha-<commit>`
   - `latest`
3. If deploy secrets are present, it SSHes into VPS and runs:

```bash
docker compose -f deploy/docker-compose.prod.yml pull
docker compose -f deploy/docker-compose.prod.yml up -d --remove-orphans
```

## 8. First deployment checklist

Before first deployment, verify on VPS:
- `docker --version`
- `docker compose version`
- `/opt/pfa2/deploy/docker-compose.prod.yml` exists
- `/opt/pfa2/deploy/.env` exists and has real values
- GHCR login works from VPS account

Example manual test:

```bash
docker login ghcr.io -u <github-user>
docker pull ghcr.io/<github-owner>/pfa2-front:latest
```

## 9. Trigger deployment manually

In GitHub:
1. Open `Actions`.
2. Open workflow `CD`.
3. Click `Run workflow`.
4. Keep `deploy=true`.

## 10. Rollback strategy

Use SHA image tags for rollback:
1. Edit VPS `.env` and set `IMAGE_TAG=sha-<old-commit>`.
2. Run:

```bash
docker compose -f deploy/docker-compose.prod.yml pull
docker compose -f deploy/docker-compose.prod.yml up -d
```

This restores all services to images built from that commit.

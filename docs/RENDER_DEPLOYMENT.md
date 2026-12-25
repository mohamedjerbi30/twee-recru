# Deploy on Render Free Tier + Test CI/CD

This guide deploys the project **without gateway** to simplify Render free-tier hosting:
- `pfa2-auth-service`
- `pfa2-core-service`
- `pfa2-ai-agent-service`
- `pfa2-front`

The repo now includes:
- `render.yaml` (Render Blueprint)
- `.github/workflows/render-cd.yml` (deploy after CI success)

## 1) Push repository to GitHub

```bash
git add .
git commit -m "Add Render deployment and Render CD workflow"
git push origin bouthleja
```

If you want production deploy from `main`, push to `main` instead.

## 2) Create Render Blueprint

1. Open Render Dashboard -> **New** -> **Blueprint**.
2. Connect your GitHub repo.
3. Render will detect `render.yaml` automatically.
4. Click **Apply** to create 4 services.

If you want deploy **without merging**, set each Render service branch to `bouthleja`:
1. Open service -> **Settings**.
2. In **Build & Deploy** (or Git settings), set **Branch** = `bouthleja`.
3. Save.

Important: Render deploy hooks always deploy the branch configured on the service.

## 3) Configure Render environment variables

Set these values in Render services.

### A) `pfa2-auth-service`
- `NODE_ENV=production`
- `PORT=5000`
- `FRONTEND_URL=https://<your-front-service>.onrender.com`
- `JWT_SECRET=<same-shared-secret>`
- `MONGODB_URI=<atlas-uri>`
- `MONGO_URI=<atlas-uri>`
- `EMAIL_USER=<gmail-account>`
- `EMAIL_PASS=<gmail-app-password>`

### B) `pfa2-core-service`
- `NODE_ENV=production`
- `PORT=3005`
- `FRONTEND_URL=https://<your-front-service>.onrender.com`
- `JWT_SECRET=<same-shared-secret>`
- `INTERNAL_WEBHOOK_TOKEN=<same-shared-token>`
- `MONGO_URI=<atlas-uri>`
- `AUTH_SERVICE_URL=https://<your-auth-service>.onrender.com`
- `AI_AGENT_SERVICE_URL=https://<your-ai-service>.onrender.com`
- `SMTP_HOST=smtp.gmail.com`
- `SMTP_PORT=587`
- `SMTP_USER=<gmail-account>`
- `SMTP_PASS=<gmail-app-password>`
- `EMAIL_FROM=HR Platform <noreply@hr-platform.tn>`

Optional cache:
- `REDIS_URL=<render-redis-url>` (if you add Render Redis)

### C) `pfa2-ai-agent-service`
- `ENVIRONMENT=production`
- `PORT=3004`
- `JWT_SECRET=<same-shared-secret>`
- `INTERNAL_WEBHOOK_TOKEN=<same-shared-token>`
- `GROQ_API_KEY=<groq-key>`
- `GROQ_MODEL=openai/gpt-oss-120b`
- `DEEPGRAM_API_KEY=<deepgram-key>`
- `DEEPGRAM_VERSION=v2`
- `DEEPGRAM_MODEL=nova-2`
- `CORE_SERVICE_URL=https://<your-core-service>.onrender.com`
- `AUTH_SERVICE_URL=https://<your-auth-service>.onrender.com`

### D) `pfa2-front`
- `NODE_ENV=production`
- `NODE_VERSION=20`
- `NEXT_PUBLIC_API_URL=https://<your-auth-service>.onrender.com/api`
- `NEXT_PUBLIC_CORE_API_URL=https://<your-core-service>.onrender.com/api/v1`
- `NEXT_PUBLIC_AI_WS_URL=wss://<your-ai-service>.onrender.com`

## 4) First health checks

After first deploy, verify:
- `https://<auth-service>.onrender.com/health`
- `https://<core-service>.onrender.com/health`
- `https://<ai-service>.onrender.com/health`
- `https://<front-service>.onrender.com`

## 5) Configure GitHub Render CD secrets

In GitHub repo -> Settings -> Secrets and variables -> Actions, add:
- `RENDER_DEPLOY_HOOK_AUTH`
- `RENDER_DEPLOY_HOOK_CORE`
- `RENDER_DEPLOY_HOOK_AI`
- `RENDER_DEPLOY_HOOK_FRONT`

Get each value from Render service:
- Service -> Settings -> Deploy Hook -> copy URL.

## 6) How CI/CD now works

1. `CI` workflow runs on push/PR.
2. If CI succeeds on `main` or `bouthleja`, `Render CD` triggers deploy hooks automatically.
3. Render redeploys all services.

## 7) Test CI/CD end-to-end

### Test A: CI only (PR)
1. Create branch.
2. Push a small change.
3. Open PR.
4. Confirm `CI` passes.

### Test B: CI + CD (without merge)
1. Push commits to `bouthleja`.
2. Confirm `CI` succeeded.
3. Confirm `Render CD` ran and all hooks returned success.
4. Check Render deploy logs for each service.

### Test C: CI + CD (main)
1. Merge PR to `main`.
2. Confirm `CI` succeeded.
3. Confirm `Render CD` ran and all hooks returned success.
4. Check Render deploy logs for each service.

### Test D: Functional smoke test
1. Open frontend.
2. Login/register.
3. Open dashboard module that calls core API.
4. Optional: launch interview page and verify websocket connection.

## 8) Free-tier notes

- Render free services sleep after inactivity; first request may take ~30-90 seconds.
- For always-on behavior, you need paid instances.
- If you keep gateway deployment in future, you must adapt nginx upstream routing to Render service URLs.

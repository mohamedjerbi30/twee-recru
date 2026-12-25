# Guide: Transitioning to Fully Containerized Docker

Follow these steps to stop your manual terminal processes and start the entire HR Platform using Docker Compose.

## 1. Stop Current Processes
Before starting Docker, you **must** stop all services currently running in your terminals to free up the ports (3000, 5000, 3005, 80, etc.).

- Go to each terminal window (Front, Core, Auth, AI) and press `Ctrl + C`.
- Ensure no other process is using port 80 (common on Windows: check IIS or Skype).

## 2. Launch the Application with Docker
Open a **single terminal** at the root of the project and run:

```bash
docker-compose up --build -d
```

### What this command does:
- `--build`: Rebuilds the images (important because we added the Frontend Dockerfile).
- `-d`: Runs the containers in the background (detached mode).

## 3. Verify the Deployment
Once the command finishes, check the status of your containers:

```bash
docker ps
```

You should see 6 containers running:
1. `hr-front` (Port 3000)
2. `hr-gateway` (Port 80)
3. `hr-auth-service` (Port 5000)
4. `hr-core-service` (Port 3005)
5. `hr-ai-agent-service` (Port 3004)
6. `hr-mongodb` (Port 27017)
7. `hr-redis` (Port 6379)

## 4. Access the App
- **Dashboard**: [http://localhost:3000](http://localhost:3000)
- **API Gateway**: [http://localhost/api/v1/health](http://localhost/api/v1/health)

---

> [!TIP]
> **Logs**: If you want to see the logs for all services in real-time, run:
> `docker-compose logs -f`

> [!IMPORTANT]
> **Environment Variables**: Docker uses the `.env` file in the root. Ensure your `GEMINI_API_KEY` and other secrets are correctly set there.

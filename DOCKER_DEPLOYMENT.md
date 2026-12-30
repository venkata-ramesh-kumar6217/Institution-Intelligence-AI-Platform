# Docker deployment (existing Next.js application)

This repository contains the existing Next.js dashboard. The Docker setup here containerizes the dashboard without rebuilding or replacing the application.

## Requirements

- Docker Desktop with Docker Compose
- Existing n8n instance listening on host port 5678
- Existing MySQL instance listening on host port 3306
- The institutional database already created and populated

## 1. Configure the environment

Copy the example file:

```powershell
Copy-Item .env.example .env
```

Edit `.env` and enter the MySQL username/password. Keep the actual `.env` file private; it is ignored by Git.

The default URLs assume n8n and MySQL are running on the same Windows machine as Docker Desktop. MySQL must accept connections from Docker Desktop; do not expose MySQL directly to the public internet.

## 2. Build and start the dashboard container

```powershell
docker compose up -d --build
```

Open:

- http://localhost:3000

## 3. Check logs and stop

```powershell
docker compose logs -f institution-dashboard
docker compose down
```

## Important networking note

Inside a container, `localhost` refers to that container, not the Windows host. The example configuration therefore uses `host.docker.internal` for host-based n8n and MySQL.

If n8n or MySQL are moved into Docker Compose services later, replace these host addresses with the corresponding Compose service names and place the services on the same Docker network.

## Public internet deployment

This Compose file provides a local Docker deployment. It does not create a public website URL by itself. To make the application available outside your computer, deploy the container to a VPS/cloud container host, configure HTTPS and a domain, and make n8n plus MySQL securely reachable from that host. Do not publish database ports or commit production credentials.

## n8n workflows

Workflow JSON exports remain in `n8n/workflows` for version control. Import them into your n8n instance and configure credentials in n8n's credential manager. API keys and database passwords must not be stored in workflow exports.

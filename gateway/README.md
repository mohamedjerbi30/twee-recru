# API Gateway - TWEE RECRU

Point d'entrée unique de la plateforme RH géré par Nginx. Elle assure le routage intelligent, la sécurité et le support des communications temps-réel.

## 📋 Description
Nginx Gateway agissant en tant que reverse-proxy. Elle centralise les flux et protège les microservices internes.

## 🗺 Routage Actuel

| Préfixe | Service Cible | Description |
|---------|---------------|-------------|
| `/auth/v1/*` | `auth-service:5000` | Authentification et Profils. |
| `/api/v1/*` | `core-service:3005` | Gestion RH, Candidats, Stages. |
| `/ai/v1/*` | `ai-agent-service:3004` | Analyse de CV (REST). |
| `/ai/interview/*` | `ai-agent-service:3004` | **WebSocket** (Live AI Interview). |

## 🎙️ Support WebSockets
La gateway est configurée pour supporter le protocole `Upgrade` pour les WebSockets, permettant aux candidats de passer des entretiens IA interactifs avec une latence minimale.

## ⚙️ Sécurité
- Propagation des en-têtes d'authentification (`X-User-Id`, `X-User-Role`).
- Limitation de la taille des uploads pour les CV.
- Blocage des requêtes non autorisées au niveau du périmètre.

---

**Version**: 1.2.0  
**Garantit la fluidité et la sécurité des échanges**

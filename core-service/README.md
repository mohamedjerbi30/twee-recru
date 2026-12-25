# HR Platform - Core Service

Le **Core Service** est le service central gérant la logique métier, la persistance des données et l'orchestration des workflows de recrutement.

## 👥 Modules Principaux

### 1. Recrutement (Embauche & Stages)
- **Gestion des Offres** : Création et publication d'offres d'emploi et de stages.
- **Cycle de Candidature** : Du dépôt de CV au scoring IA.
- **Workflow de Décision** : 
    - `HR_INTERVIEW` : Passage en entretien face à face.
    - `ACCEPTED` : Recrutement final ou acceptation en stage.
    - `REJECTED` : Refus du candidat.

### 2. Gestion des Stagiaires
- Persistance des détails de stage (Sujet, Dates, Université, Niveau, Spécialité).
- Transformation automatique d'un candidat `ACCEPTED` en stagiaire actif.

## 🛠 Stack Technique
- **Runtime** : Node.js 20+
- **Framework** : Express.js
- **Database** : MongoDB (Mongoose)
- **File Storage** : GridFS / Local storage fallback

## 📡 API Endpoints (Nouveautés)

### Recrutement & Candidats
| Méthode | Endpoint | Description |
|---------|----------|-------------|
| GET | `/api/v1/recruitment/candidates` | Liste tous les candidats. |
| PATCH | `/api/v1/recruitment/candidates/:id` | Met à jour le statut ou les infos candidat. |
| POST | `/api/v1/recruitment/candidates/:id/schedule-interview` | Génère un token d'entretien IA. |

### Stages (Internships)
| Méthode | Endpoint | Description |
|---------|----------|-------------|
| GET | `/api/v1/internships` | Liste toutes les offres de stage. |
| GET | `/api/v1/internships/applications/all` | Liste toutes les candidatures de stage. |
| PATCH | `/api/v1/internships/applications/:id` | Met à jour le statut ou les détails du stage. |

## 🔗 Intégrations
- **AI Agent** : Appel pour l'analyse de CV (`POST /ai/analyze-cv`).
- **Auth Service** : Validation des rôles RH via Middleware.

---

**Version**: 1.2.0  
**Dernière mise à jour**: 2026-04-21  

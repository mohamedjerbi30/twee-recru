# Auth Service - TWEE RECRU

Service d'authentification centralisé gérant l'identité des utilisateurs (RH, Candidats, Employés) et les permissions.

## 🛠 Fonctionnalités

- **Gestion des Identités** : Inscription et authentification multi-rôles.
- **Contrôle d'Accès (RBAC)** :
    - `ADMIN` : Accès complet au système.
    - `RH_ADMIN` : Gestion des offres, candidats et stagiaires.
    - `RH_USER` : Consultation et gestion opérationnelle du recrutement.
- **Génération de Tokens Candidats** : Création automatique de tokens JWT sécurisés pour l'accès aux interfaces d'entretien IA.
- **Validation Inter-Services** : Endpoint `/validate-token` utilisé par la Gateway pour sécuriser les microservices.

## ⚙️ Stack Technique

- **Node.js / Express.js**
- **MongoDB** : Persistance des comptes utilisateurs.
- **Redis** : Mise en cache des sessions et validation rapide des tokens.

---

**Version**: 1.2.0  
**Gère la sécurité de l'écosystème TWEE RECRU**

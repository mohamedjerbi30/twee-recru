# TWEE RECRU - Frontend (Next.js)

Interface utilisateur moderne pour la plateforme RH intelligente, développée avec Next.js 15 (App Router) et TailwindCSS.

## 🚀 Fonctionnalités Clés

### 1. Tableaux de Bord RH
- **Dashboard Recrutement** : Gestion du pipeline de candidats, analyse de CV et planification d'entretiens.
- **Dashboard Stages** : 
    - Gestion des offres de stages et candidatures.
    - **Gestion des Stagiaires** : Onglet dédié aux stagiaires acceptés avec suivi des dates et sujets.
    - Workflow de décision (Entretien RH, Accepter, Refuser).

### 2. Expérience Candidat & IA
- **Portail Candidat** : Consultation des offres et soumission simplifiée.
- **Interface Interview IA** : 
    - Mode **Vocal** (Speech-to-Text en temps réel).
    - Mode **Texte**.
    - Feedback visuel dynamique pendant l'échange.

### 3. Administration & RH
- **Gestion des Employés** : Profils riches, compétences et historique.
- **Documents & Formations** : Suivi des parcours de montée en compétence.

## 🛠️ Stack Technique

- **Framework** : Next.js 15
- **Langage** : TypeScript
- **Styling** : TailwindCSS
- **Icônes** : Lucide React
- **Composants** : Radix UI / Custom UI System

## 📁 Structure du Projet

```bash
app/
├── (auth)/          # Pages Connexion / Inscription
├── (dashboard)/     # Dashboards (Recrutement, Stages, Employés)
├── (public)/        # Landing page et Offres publiques
└── interview/       # Interface d'entretien IA (Dynamic Route)
components/          # Composants réutilisables (Modals, Forms, UI)
services/            # Appels API (Core & AI services)
```

## 📦 Installation

```bash
npm install
npm run dev
```

---

**Version**: 1.2.0  
**Optimisé pour la gestion RH intelligente**

# HR Platform - AI Agent Service

AI-powered CV analysis and interview service built with FastAPI, Groq (Llama-3), and Deepgram.

## Description

Le AI Agent Service fournit 2 fonctionnalités principales :

- **Analyse de CV & Scoring** : Extraction de données et évaluation de matching basée sur le modèle Llama-3-70b.
- **Interview IA Vocale & Texte** : Système conversationnel via WebSocket utilisant **Deepgram** pour la transcription (STT) et **Groq** pour l'intelligence.

## Prérequis

- Python 3.11
- Clé API **Groq** (LLM)
- Clé API **Deepgram** (Voice-to-Text)

## ⚙️ Configuration du service

Fichier `.env` requis :

```env
GROQ_API_KEY=gsk_...
DEEPGRAM_API_KEY=...
JWT_SECRET=votre-secret
CORE_SERVICE_URL=http://core-service:3005
AUTH_SERVICE_URL=http://auth-service:5000
PORT=3004
```

## 📡 API Endpoints

- `GET /health` : État du service.
- `POST /ai/analyze-cv` : Analyse un CV (PDF) par rapport à une offre.
- `WS /ai/interview/{token}` : Canal WebSocket pour l'entretien interactif.

## 🧠 Logique de Scoring CV

Le score est calculé sur 100 points via un moteur hybride :
1. **Compétences (60%)** : Matching sémantique entre les `requiredSkills` et le CV.
2. **Expérience (20%)** : Vérification de la séniorité par rapport à l'offre.
3. **Éducation (10%)** : Mapping automatique du niveau d'études.
4. **Recommandation IA (10%)** : Analyse qualitative du profil.

## 🎙️ Interview IA (WebSocket)

Le flux d'entretien suit les étapes suivantes :
1. **Poignée de main (Handshake)** : Validation du token JWT du candidat.
2. **Mode Vocal** : Transcription temps réel via Deepgram.
3. **IA Cognitive** : Génération de questions ciblées basées sur le contexte (CV + Job).
4. **Clôture** : Envoi automatique du rapport d'entretien au `core-service`.

---

**Version**: 1.2.0  
**Last update**: 2026-04-21  


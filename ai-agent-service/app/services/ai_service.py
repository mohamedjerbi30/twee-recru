from groq import Groq
from app.config import settings
import logging
import json
from typing import List, Dict

logger = logging.getLogger(__name__)


class AIService:
    """
    Generic AI Service using GroqCloud (GPT-OSS-120B via LPU inference).
    Drop-in replacement for the former GeminiService.
    """

    def __init__(self):
        self.client = Groq(api_key=settings.GROQ_API_KEY)
        self.model_id = settings.GROQ_MODEL
        logger.info("AI Service (Groq) initialized with model: %s", self.model_id)

    def generate_text(self, prompt: str, temperature: float = 0.3, max_tokens: int = 4000) -> str:
        """
        Generate a plain text completion via GroqCloud.
        """
        try:
            response = self.client.chat.completions.create(
                model=self.model_id,
                messages=[{"role": "user", "content": prompt}],
                temperature=temperature,
                max_tokens=max_tokens,
            )
            return response.choices[0].message.content
        except Exception as e:
            logger.error("Groq generation failed: %s", e)
            raise

    def create_chat_session(self, system_prompt: str):
        """
        Create a stateful chat session for multi-turn conversations (interviews).
        Returns (message_history, system_prompt) — Groq has no native session object,
        so we carry the full history ourselves.
        """
        message_history: List[Dict] = []
        return message_history, system_prompt

    def chat(self, message_history: List[Dict], system_context: str, user_message: str) -> str:
        """
        Send a user message in an ongoing chat session and return the assistant reply.
        Mutates message_history in-place so context grows across turns.
        """
        message_history.append({"role": "user", "content": user_message})

        try:
            response = self.client.chat.completions.create(
                model=self.model_id,
                messages=[{"role": "system", "content": system_context}] + message_history,
                temperature=0.35,
                max_tokens=420,
            )
            reply = response.choices[0].message.content
            message_history.append({"role": "assistant", "content": reply})
            return reply
        except Exception as e:
            logger.error("Groq chat failed: %s", e)
            raise

    def extract_skills_from_cv(
        self,
        cv_text: str,
        required_skills: List[str],
        preferred_skills: List[str] | None = None,
        job_description: str = "",
        job_title: str | None = None,
        required_experience: int | None = None,
        job_type: str = "EMBAUCHE",
        candidate_name: str | None = None,
    ) -> Dict:
        """
        Extract structured CV data via the master prompt and return a strict JSON dict.
        Uses Groq's JSON mode to guarantee a parseable response.
        """
        preferred_skills_str = ", ".join(preferred_skills or [])
        required_skills_str = ", ".join(required_skills)

        system_prompt = (
            "Tu es un expert en recrutement. "
            "Tu réponds UNIQUEMENT en JSON valide, sans aucun texte supplémentaire, "
            "sans balises markdown, sans preamble."
        )

        user_prompt = f"""Analyse ce CV et compare-le aux critères de l'offre.

CONTEXTE :
- Type : {job_type}
- Nom recherché : {candidate_name or 'Non fourni'}
- Poste : {job_title or 'Non fourni'}
- Expérience requise : {required_experience if required_experience is not None else 'Non spécifiée'} ans
- Compétences clés : {required_skills_str}
- Compétences souhaitées : {preferred_skills_str or 'Non spécifiées'}
- Description : {job_description[:1500]}

CV TEXT :
{cv_text[:4000]}

RÈGLES D'IDENTITÉ (CRUCIALES) :
1. Extrais le nom complet trouvé sur le CV.
2. Compare-le au "Nom recherché" : {candidate_name}.
3. IGNORE TOTALEMENT LA CASSE (Majuscules/Minuscules).
4. Si les mots sont les mêmes, "correspondance_nom" doit être TRUE.

RÈGLES DE SCORING (STRICTES) :
- Compétences Hard (40%) : Matching sémantique avec les compétences requises.
- Expérience Professionnelle (40%) : 
  - Évalue UNIQUEMENT la pertinence par rapport au domaine du poste ({job_title}).
  - SI L'EXPÉRIENCE EST DANS UN DOMAINE DIFFÉRENT (ex: Mécanique pour IT, Industriel pour DevSecOps) : Le score d'expérience DOIT ÊTRE plafonné à 20% maximum.
  - Les stages et projets académiques comptent, mais doivent être pertinents au domaine cible.
- Soft Skills (10%) : Leadership, Autonomie, Communication, Adaptabilité.
- Éducation (10%) : Adéquation du diplôme et du niveau d'études.

CALCUL DU SCORE GLOBAL :
Le score_global doit être la moyenne pondérée exacte : (Hard*0.4) + (Exp*0.4) + (Soft*0.1) + (Edu*0.1).

Renvoie UNIQUEMENT le JSON suivant :
{{
  "analyse_identite": {{
    "nom_cv": "Nom exact extrait du CV",
    "correspondance_nom": true
  }},
  "scores": {{
    "hard_skills_pourcentage": 0,
    "soft_skills_pourcentage": 0,
    "education_pourcentage": 0,
    "experience_pourcentage": 0,
    "score_global": 0
  }},
  "details": {{
    "niveau_education_trouve": "Niveau et Diplôme",
    "annees_experience_calculees": "Texte explicatif (Précise si l'expérience est hors-domaine)",
    "annees_experience_numerique": 0.0,
    "points_forts_detectes": [],
    "points_soft_skills": [],
    "competences_manquantes": [],
    "justification_score": "Détail précis du calcul (ex: Expérience pénalisée car hors-domaine)"
  }},
  "recommandation_offre": "Texte court"
}}"""

        try:
            response = self.client.chat.completions.create(
                model=self.model_id,
                messages=[
                    {"role": "system", "content": system_prompt},
                    {"role": "user", "content": user_prompt},
                ],
                temperature=0.1,
                max_tokens=2000,
                response_format={"type": "json_object"},
            )

            content = response.choices[0].message.content.strip()

            # Defensive strip of markdown fences in case the model wraps anyway
            if content.startswith("```"):
                content = content.split("```")[1]
                if content.startswith("json"):
                    content = content[4:]
                content = content.strip()

            result = json.loads(content)
            return result

        except Exception as e:
            logger.error("Groq skill extraction failed: %s", e)
            return {
                "analyse_identite": {"nom_cv": "Erreur d'analyse", "correspondance_nom": False},
                "scores": {"score_global": 0},
                "details": {
                    "points_forts_detectes": [],
                    "competences_manquantes": ["Erreur Technique Groq"],
                },
            }


# Singleton instance
ai_service = AIService()

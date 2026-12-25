from fastapi import APIRouter, WebSocket, WebSocketDisconnect, HTTPException
from starlette.websockets import WebSocketState
from app.config import settings
from app.services.ai_service import ai_service
from app.services.deepgram_service import deepgram_service
from app.utils.prompts import (
    get_interview_system_prompt,
    get_final_evaluation_prompt,
    get_interviewer_runtime_settings,
)
import logging
import json
import re
from datetime import datetime
import httpx
from jose import jwt, JWTError
from app.utils.security import consume_interview_token

# pylint: disable=import-error,broad-exception-caught

logger = logging.getLogger(__name__)

router = APIRouter()

class InterviewAgent:
    """
    Interview Agent - Conducts AI interviews via WebSocket
    """
    
    def __init__(self):
        self.gemini = ai_service

    @staticmethod
    def _normalize_skills(raw_value) -> list:
        if not isinstance(raw_value, list):
            return []
        return [str(skill).strip() for skill in raw_value if str(skill).strip()]

    def _get_top_skill(self, candidate_data: dict, interview_language: str) -> str:
        cv_summary = candidate_data.get('cvSummary') or {}
        detected = self._normalize_skills(cv_summary.get('detectedSkills', [])) if isinstance(cv_summary, dict) else []
        required = self._normalize_skills(candidate_data.get('requiredSkills', []))
        preferred = self._normalize_skills(candidate_data.get('preferredSkills', []))

        required_lower = {skill.lower(): skill for skill in required}
        for detected_skill in detected:
            if detected_skill.lower() in required_lower:
                return detected_skill

        if detected:
            return detected[0]

        if required:
            return required[0]

        if preferred:
            return preferred[0]

        return 'vos competences cles' if interview_language.startswith('fr') else 'your key skills'

    @staticmethod
    def _normalize_voice_text(text: str) -> str:
        cleaned = str(text or '').strip()
        if not cleaned:
            return ''

        cleaned = cleaned.replace('\n', ' ')
        cleaned = re.sub(r'\s+', ' ', cleaned)
        cleaned = cleaned.replace('*', '').replace('#', '')

        # Keep voice output short and smooth.
        if len(cleaned) > 320:
            clipped = cleaned[:320]
            for separator in ['. ', '? ', '! ', '; ']:
                idx = clipped.rfind(separator)
                if idx > 80:
                    return clipped[:idx + 1].strip()
            return clipped.rstrip(' ,;') + '...'

        return cleaned

    @staticmethod
    def _is_low_information_answer(answer: str) -> bool:
        text = str(answer or '').strip()
        if len(text) < 8:
            return True

        tokens = [token for token in re.split(r'\s+', text) if token]
        if len(tokens) < 2:
            return True

        meaningful_tokens = [token for token in tokens if len(token) > 2]
        return len(meaningful_tokens) < 2

    async def validate_token(self, token: str) -> dict:
        """
        Validate interview token with Core Service
        
        Args:
            token: JWT interview token
            
        Returns:
            dict with candidate data
        """
        try:
            decoded = jwt.decode(token, settings.JWT_SECRET, algorithms=["HS256"])

            candidate_id = decoded.get('candidateId')
            # Only interview links are accepted here, never user access tokens.
            if not candidate_id or decoded.get('type') != 'interview':
                raise HTTPException(status_code=401, detail="Invalid interview token payload")

            # One link = one interview session.
            await consume_interview_token(token, decoded.get('exp'))
            
            return {
                'candidateId': candidate_id,
                'email': decoded.get('email'),
                'candidateName': decoded.get('candidateName', ''),
                'jobId': decoded.get('jobId'),
                'jobTitle': decoded.get('jobTitle', ''),
                'jobDepartment': decoded.get('jobDepartment', ''),
                'jobDescription': decoded.get('jobDescription', ''),
                'jobType': decoded.get('jobType', 'EMBAUCHE'),
                'requiredSkills': decoded.get('requiredSkills', []),
                'preferredSkills': decoded.get('preferredSkills', []),
                'requiredExperience': decoded.get('requiredExperience'),
                'cvSummary': decoded.get('cvSummary', {}),
                'cvFocus': decoded.get('cvFocus', 'SKILLS_FIRST'),
                'interviewerBrief': decoded.get('interviewerBrief', ''),
                'interviewMode': decoded.get('interviewMode', settings.INTERVIEW_DEFAULT_MODE),
                'interviewLanguage': decoded.get('interviewLanguage', settings.INTERVIEW_DEFAULT_LANGUAGE),
                'applicationType': decoded.get('applicationType', 'RECRUITMENT'),
            }
        except HTTPException:
            raise
        except JWTError as exc:
            logger.error("Token validation failed: %s", exc)
            raise HTTPException(status_code=401, detail="Invalid or expired token") from exc
        except Exception as e:
            logger.error("Token validation failed: %s", e)
            raise HTTPException(status_code=401, detail="Invalid or expired token") from e
    
    async def conduct_interview(
        self,
        websocket: WebSocket,
        candidate_data: dict
    ):
        """
        Conduct full interview via WebSocket
        
        Args:
            websocket: WebSocket connection
            candidate_data: Candidate information
        """
        interview_language = str(candidate_data.get('interviewLanguage', settings.INTERVIEW_DEFAULT_LANGUAGE)).lower()
        interview_mode = str(candidate_data.get('interviewMode', settings.INTERVIEW_DEFAULT_MODE)).upper()
        top_skill = self._get_top_skill(candidate_data, interview_language)

        cv_summary_payload = candidate_data.get('cvSummary', {})
        required_skills = self._normalize_skills(candidate_data.get('requiredSkills', []))
        preferred_skills = self._normalize_skills(candidate_data.get('preferredSkills', []))
        cv_highlights = self._normalize_skills(cv_summary_payload.get('detectedSkills', [])) if isinstance(cv_summary_payload, dict) else []

        # Initialize chat session with system prompt
        system_prompt = get_interview_system_prompt(
            cv_summary=json.dumps(candidate_data.get('cvSummary', {}), ensure_ascii=False),
            job_description=candidate_data.get('jobDescription', ''),
            interview_type=candidate_data.get('jobType', 'EMBAUCHE'),
            candidate_name=candidate_data.get('candidateName') or 'Candidate',
            company_name='Twee Digi Lance',
            job_title=candidate_data.get('jobTitle') or 'this role',
            top_skill=top_skill,
            interview_depth='screening',
            language=interview_language,
            cv_focus=candidate_data.get('cvFocus', 'SKILLS_FIRST'),
            interviewer_brief=candidate_data.get('interviewerBrief', ''),
        )
        
        chat_session, system_context = self.gemini.create_chat_session(system_prompt)
        
        # Determine baseline depth from job type, but keep flow conversational.
        job_type = candidate_data.get('jobType', 'EMBAUCHE')
        max_questions = (
            settings.INTERVIEW_MAX_QUESTIONS_EMBAUCHE 
            if job_type == 'EMBAUCHE' 
            else settings.INTERVIEW_MAX_QUESTIONS_STAGE
        )
        
        # Store conversation history
        conversation_history = []
        turn_count = 0
        max_turns = max(max_questions * 6, 40)
        runtime_settings = get_interviewer_runtime_settings(settings.INTERVIEW_DEFAULT_GREETING)
        
        try:
            await websocket.send_json({
                "type": "session_settings",
                "mode": interview_mode,
                "language": interview_language,
                "settings": runtime_settings,
                "voiceAvailable": bool(settings.DEEPGRAM_API_KEY),
                "context": {
                    "candidateName": candidate_data.get('candidateName') or 'Candidate',
                    "jobTitle": candidate_data.get('jobTitle') or 'this role',
                    "jobDepartment": candidate_data.get('jobDepartment') or '',
                    "jobDescription": candidate_data.get('jobDescription') or '',
                    "topSkill": top_skill,
                    "requiredSkills": required_skills[:8],
                    "preferredSkills": preferred_skills[:8],
                    "cvHighlights": cv_highlights[:8],
                }
            })

            # Send dynamic conversational opening (less scripted, still interview-focused).
            if interview_language.startswith('fr'):
                opening_instruction = (
                    "Commence l'entretien oral avec une ouverture naturelle en francais. "
                    "Sois humain, spontané, et contextuel au poste et au CV. "
                    "Garde 2 phrases maximum et termine par UNE question précise."
                )
            else:
                opening_instruction = (
                    "Start the voice interview with a natural opening in English. "
                    "Be human, spontaneous, and grounded in role + CV context. "
                    "Keep it concise, max 2 short sentences, ending with ONE clear question."
                )

            welcome_message = self.gemini.chat(
                chat_session,
                system_context,
                opening_instruction,
            )
            welcome_message = self._normalize_voice_text(welcome_message)

            if not welcome_message or not str(welcome_message).strip():
                if interview_language.startswith('fr'):
                    welcome_message = (
                        f"Bonjour {candidate_data.get('candidateName', 'Candidat')}, parlons de votre experience "
                        f"en {top_skill} pour le poste de {candidate_data.get('jobTitle', 'ce poste')}. "
                        "Quel projet concret illustre le mieux cette competence ?"
                    )
                else:
                    welcome_message = (
                        f"Hello {candidate_data.get('candidateName', 'Candidate')}, let's discuss your experience "
                        f"in {top_skill} for the {candidate_data.get('jobTitle', 'role')}. "
                        "What concrete project best shows this skill?"
                    )

            await websocket.send_json({
                "type": "question",
                "questionNumber": 1,
                "question": welcome_message,
                "totalQuestions": max_questions
            })
            
            conversation_history.append({
                "role": "assistant",
                "content": welcome_message
            })
            
            # Interview loop (free-flow conversation constrained to interview context)
            while turn_count < max_turns:
                # Receive candidate's answer
                try:
                    data = await websocket.receive_json()
                    is_audio_utterance = data.get('type') == 'audio_utterance'
                    answer = (data.get('answer') or data.get('transcript') or '').strip()

                    if data.get('type') == 'ping':
                        await websocket.send_json({"type": "pong"})
                        continue

                    if not answer and is_audio_utterance:
                        if not deepgram_service.enabled:
                            await websocket.send_json({
                                "type": "error",
                                "message": "Deepgram n'est pas configuré sur le serveur"
                            })
                            continue

                        answer = await deepgram_service.transcribe_base64_audio(
                            data.get('audioBase64', ''),
                            mime_type=data.get('mimeType', 'audio/webm'),
                            language=interview_language,
                        )

                        if answer and websocket.client_state == WebSocketState.CONNECTED:
                            await websocket.send_json({
                                "type": "transcript_ack",
                                "transcript": answer,
                            })

                    if is_audio_utterance and not answer:
                        if websocket.client_state == WebSocketState.CONNECTED:
                            await websocket.send_json({
                                "type": "no_speech",
                                "message": "Aucune voix détectée. Je vous écoute, vous pouvez continuer."
                            })
                        continue
                    
                    if not answer:
                        await websocket.send_json({
                            "type": "error",
                            "message": "Réponse vide reçue"
                        })
                        continue

                    if self._is_low_information_answer(answer):
                        if interview_language.startswith('fr'):
                            clarification = (
                                "Je n'ai pas bien saisi. Donnez un exemple concret: mission, outils utilisés et résultat obtenu."
                            )
                        else:
                            clarification = (
                                "I did not catch enough detail. Share one concrete example: task, tools used, and result."
                            )

                        await websocket.send_json({
                            "type": "question",
                            "questionNumber": min(turn_count + 1, max_questions),
                            "question": clarification,
                            "totalQuestions": max_questions
                        })
                        conversation_history.append({
                            "role": "assistant",
                            "content": clarification
                        })
                        continue

                    turn_count += 1
                    logger.info("Received candidate turn %s", turn_count)
                    
                    # Save answer to history
                    conversation_history.append({
                        "role": "user",
                        "content": answer
                    })
                    
                    # Generate conversational assistant turn (not rigid Q/A).
                    if turn_count >= max_questions:
                        break

                    if interview_language.startswith('fr'):
                        next_turn_instruction = (
                            "Réagis en mode entretien oral: "
                            "1) une phrase courte de reconnaissance du contenu, "
                            "2) une question de suivi unique, spécifique et contextualisée au poste/cv, "
                            "3) pas de liste, pas de paragraphe long, maximum 2 phrases.\n\n"
                            f"Réponse candidat: {answer}"
                        )
                    else:
                        next_turn_instruction = (
                            "Reply in oral interview mode: "
                            "1) one short acknowledgement sentence, "
                            "2) one specific follow-up question tied to role/cv context, "
                            "3) no list, no long paragraph, max 2 sentences.\n\n"
                            f"Candidate answer: {answer}"
                        )

                    assistant_turn = self.gemini.chat(
                        chat_session,
                        system_context,
                        next_turn_instruction,
                    )
                    assistant_turn = self._normalize_voice_text(assistant_turn)

                    if not assistant_turn:
                        if interview_language.startswith('fr'):
                            assistant_turn = "Merci. Pouvez-vous détailler un exemple précis lié au poste ?"
                        else:
                            assistant_turn = "Thanks. Could you detail one concrete example related to this role?"

                    await websocket.send_json({
                        "type": "question",
                        "questionNumber": turn_count + 1,
                        "question": assistant_turn,
                        "totalQuestions": max_questions
                    })

                    conversation_history.append({
                        "role": "assistant",
                        "content": assistant_turn
                    })
                    
                except WebSocketDisconnect:
                    logger.warning("WebSocket disconnected during interview")
                    raise
                except Exception as e:
                    logger.error("Error during interview: %s", e)
                    try:
                        if websocket.client_state == WebSocketState.CONNECTED:
                            await websocket.send_json({
                                "type": "error",
                                "message": f"Erreur: {str(e)}"
                            })
                    except Exception:
                        pass
            
            # Generate final evaluation
            logger.info("Generating final interview report")
            report = await self.generate_final_report(conversation_history)
            
            # Send completion message with feedback synthesis
            strengths = report.get('strengths', [])
            summary = report.get('summary', "Merci d'avoir participé à cet entretien.")
            
            await websocket.send_json({
                "type": "completed",
                "message": "Merci d'avoir participé à cet entretien ! Vos réponses ont été enregistrées.",
                "synthesis": {
                    "summary": summary,
                    "strengths": strengths,
                    "weaknesses": report.get('weaknesses', []),
                    "recommendation": report.get('recommendation', "Dossier en cours d'examen")
                }
            })
            
            # Send report to Core Service webhook
            await self.send_report_to_core(
                candidate_data['candidateId'],
                report,
                candidate_data.get('applicationType', 'RECRUITMENT'),
                conversation_history
            )

        except WebSocketDisconnect:
            logger.info("Interview ended after client disconnect (Abandoned)")
            # Send abandonment report to Core Service
            abandoned_report = {
                "score": 0,
                "summary": "Entretien abandonné par le candidat avant la fin.",
                "strengths": [],
                "weaknesses": [],
                "recommendation": "ABANDONED",
                "detailed_analysis": {"justification": "Le candidat a quitté l'entretien prématurément."}
            }
            await self.send_report_to_core(
                candidate_data['candidateId'],
                abandoned_report,
                candidate_data.get('applicationType', 'RECRUITMENT'),
                conversation_history
            )
            
        except Exception as e:
            logger.error("Interview failed: %s", e, exc_info=True)
            try:
                if websocket.client_state == WebSocketState.CONNECTED:
                    await websocket.send_json({
                        "type": "error",
                        "message": f"L'entretien a rencontré une erreur: {str(e)}"
                    })
            except Exception:
                pass
    
    async def generate_final_report(self, conversation_history: list) -> dict:
        """
        Generate final interview evaluation report
        
        Args:
            conversation_history: Full conversation
            
        Returns:
            Evaluation report dict
        """
        # Format conversation for analysis
        formatted_history = "\n\n".join([
            f"{'Assistant' if msg['role'] == 'assistant' else 'Candidat'}: {msg['content']}"
            for msg in conversation_history
        ])
        
        # Generate evaluation
        eval_prompt = get_final_evaluation_prompt(formatted_history)
        response = self.gemini.generate_text(eval_prompt, temperature=0.3)
        
        # Parse JSON response
        try:
            if '```json' in response:
                json_str = response.split('```json')[1].split('```')[0].strip()
            elif '```' in response:
                json_str = response.split('```')[1].split('```')[0].strip()
            else:
                json_str = response.strip()
            
            report = json.loads(json_str)
            report['timestamp'] = datetime.utcnow().isoformat()
            
            return report
        
        except Exception as e:
            logger.error("Failed to parse evaluation report: %s", e)
            # Return default report
            return {
                'score': 50,
                'summary': 'Évaluation automatique échouée',
                'strengths': [],
                'weaknesses': [],
                'recommendation': 'TO_REVIEW',
                'detailed_analysis': {},
                'timestamp': datetime.utcnow().isoformat()
            }
    
    async def send_report_to_core(self, candidate_id: str, report: dict, application_type: str = 'RECRUITMENT', history: list = None):
        """
        Send interview report to Core Service: Dapr event when enabled, HTTP webhook otherwise
        
        Args:
            candidate_id: Candidate ID
            report: Evaluation report
        """
        try:
            async with httpx.AsyncClient() as client:
                if str(application_type).upper() == 'INTERNSHIP':
                    url = f"{settings.CORE_SERVICE_URL}/api/v1/internships/applications/{candidate_id}/interview-report"
                else:
                    url = f"{settings.CORE_SERVICE_URL}/api/v1/recruitment/candidates/{candidate_id}/interview-report"
                payload = {
                    'score': report.get('score'),
                    'summary': report.get('summary'),
                    'strengths': report.get('strengths', []),
                    'weaknesses': report.get('weaknesses', []),
                    'recommendation': report.get('recommendation'),
                    'detailedReport': report.get('detailed_analysis', {}),
                    'history': history or []
                }

                if settings.DAPR_ENABLED:
                    url = (
                        f"http://localhost:{settings.DAPR_HTTP_PORT}/v1.0/publish/"
                        f"{settings.DAPR_PUBSUB_NAME}/{settings.DAPR_INTERVIEW_TOPIC}"
                    )
                    payload['candidateId'] = str(candidate_id)
                    payload['applicationType'] = str(application_type).upper()

                headers = {}
                if settings.INTERNAL_WEBHOOK_TOKEN and not settings.DAPR_ENABLED:
                    headers['x-internal-token'] = settings.INTERNAL_WEBHOOK_TOKEN

                response = await client.post(url, json=payload, headers=headers, timeout=30.0)
                response.raise_for_status()
                
                logger.info(
                    "Interview report sent to Core Service for %s application %s",
                    application_type,
                    candidate_id,
                )
        
        except Exception as e:
            logger.error("Failed to send report to Core Service: %s", e)
            # Don't raise - report is still saved locally

# Create singleton
interview_agent = InterviewAgent()

@router.websocket("/interview/{token}")
async def interview_websocket(websocket: WebSocket, token: str):
    """
    WebSocket endpoint for AI interview
    
    Args:
        token: JWT interview token from Core Service
    """
    await websocket.accept()
    logger.info("Interview WebSocket connection accepted")
    
    try :
        # Validate token and get candidate data
        candidate_data = await interview_agent.validate_token(token)
        
        # Conduct interview
        await interview_agent.conduct_interview(websocket, candidate_data)
    
    except HTTPException as e:
        try:
            if websocket.client_state == WebSocketState.CONNECTED:
                await websocket.send_json({
                    "type": "error",
                    "message": e.detail
                })
        except Exception:
            pass

        try:
            if websocket.application_state != WebSocketState.DISCONNECTED:
                await websocket.close()
        except Exception:
            pass
    
    except WebSocketDisconnect:
        logger.info("Client disconnected from interview")
    
    except Exception as e:
        logger.error("Interview WebSocket error: %s", e, exc_info=True)
        try:
            if websocket.client_state == WebSocketState.CONNECTED:
                await websocket.send_json({
                    "type": "error",
                    "message": f"Une erreur est survenue: {str(e)}"
                })
        except Exception:
            pass
        finally:
            try:
                if websocket.application_state != WebSocketState.DISCONNECTED:
                    await websocket.close()
            except Exception:
                pass
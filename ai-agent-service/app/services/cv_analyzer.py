from typing import List, Dict
import logging
from app.services.ai_service import ai_service
from app.services.pdf_parser import PDFParser

logger = logging.getLogger(__name__)

class CVAnalyzer:
    """
    CV Analysis Service - Analyzes CVs and scores candidates based on Master JSON structure
    """
    
    def __init__(self):
        self.gemini = ai_service
        self.pdf_parser = PDFParser()
    
    async def analyze_cv(
        self, 
        cv_url: str, 
        job_description: str, 
        required_skills: List[str],
        job_type: str,
        preferred_skills: List[str] | None = None,
        required_experience: int | None = None,
        job_title: str | None = None,
        department: str | None = None,
        candidate_name: str | None = None
    ) -> Dict[str, any]:
        """
        Complete CV analysis pipeline using Master Prompt
        """
        logger.info(f"Starting CV analysis for job type: {job_type}, candidate: {candidate_name}")
        
        try:
            preferred_skills = preferred_skills or []

            # Step 1: Extract text from PDF
            pdf_result = self.pdf_parser.download_and_extract(cv_url, None)
            
            if not pdf_result['success']:
                raise RuntimeError(f"PDF extraction failed: {pdf_result['error']}")
            
            cv_text = pdf_result['text']
            
            # Step 2: Extract structured information strictly via Gemini Master Prompt
            ai_report = self.gemini.extract_skills_from_cv(
                cv_text=cv_text,
                required_skills=required_skills,
                preferred_skills=preferred_skills,
                job_description=job_description,
                job_title=job_title,
                required_experience=required_experience,
                job_type=job_type,
                candidate_name=candidate_name
            )

            # Extract fields from AI JSON Response securely using .get
            scores = ai_report.get('scores', {})
            details = ai_report.get('details', {})
            
            final_score = int(round(scores.get('score_global', 0)))
            
            # Generate recommendation
            recommendation = self.get_recommendation(final_score)
            
            # Compile results complying exactly with CVAnalysisResponse Schema
            result = {
                'score': final_score,
                'detectedSkills': details.get('points_forts_detectes', []),
                'softSkills': details.get('points_soft_skills', []),
                'missingSkills': details.get('competences_manquantes', []),
                'justification': details.get('justification_score', ''),
                'yearsOfExperience': details.get('annees_experience_numerique', 0),
                'education': details.get('niveau_education_trouve', 'Non spécifiée'),
                'recommendation': recommendation,
                'extractedText': cv_text,
                'aiReport': ai_report
            }
            
            logger.info("CV analysis completed. Score: %s/100, Recommendation: %s", result['score'], recommendation)
            return result
            
        except Exception as e:
            logger.error("CV analysis failed: %s", e)
            raise
    
    def get_recommendation(self, score: int) -> str:
        """Get categorical recommendation based on final score"""
        if score >= 80:
            return 'HIGHLY_QUALIFIED'
        elif score >= 60:
            return 'QUALIFIED'
        elif score >= 40:
            return 'TO_REVIEW'
        else:
            return 'NOT_QUALIFIED'

# Singleton instance
cv_analyzer = CVAnalyzer()
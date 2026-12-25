from fastapi import APIRouter, Depends, HTTPException, status
from app.models.schemas import CVAnalysisRequest, CVAnalysisResponse
from app.services.cv_analyzer import cv_analyzer
from app.utils.security import require_internal_token
import logging

logger = logging.getLogger(__name__)

router = APIRouter()

@router.post(
    "/analyze-cv",
    response_model=CVAnalysisResponse,
    status_code=status.HTTP_200_OK,
    dependencies=[Depends(require_internal_token)],
)
async def analyze_cv(request: CVAnalysisRequest):
    """
    Analyze CV and calculate matching score
    
    This endpoint is called by the Core Service after a candidate uploads their CV.
    It extracts text from the PDF, identifies skills, calculates a matching score,
    and provides a hiring recommendation.
    
    Args:
        request: CVAnalysisRequest with cvUrl, jobDescription, requiredSkills, type
        
    Returns:
        CVAnalysisResponse with score, skills, recommendation, and detailed report
    """
    try:
        logger.info(f"Received CV analysis request for job type: {request.type}")
        
        # Perform analysis
        result = await cv_analyzer.analyze_cv(
            cv_url=request.cvUrl,
            job_description=request.jobDescription,
            required_skills=request.requiredSkills,
            preferred_skills=request.preferredSkills,
            required_experience=request.requiredExperience,
            job_title=request.jobTitle,
            department=request.department,
            job_type=request.type,
            candidate_name=request.candidateName
        )
        
        # Return response
        return CVAnalysisResponse(**result)
        
    except FileNotFoundError:
        logger.error(f"CV file not found: {request.cvUrl}")
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"CV file not found: {request.cvUrl}"
        )
    
    except Exception as e:
        logger.error(f"CV analysis failed: {str(e)}", exc_info=True)
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"CV analysis failed: {str(e)}"
        )

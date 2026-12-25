from pydantic import BaseModel, Field
from typing import List, Optional, Dict, Any

# ============= CV Analysis Models =============

class CVAnalysisRequest(BaseModel):
    cvUrl: str = Field(..., description="GridFS file ID or URL to CV PDF")
    jobDescription: str = Field(..., description="Job description text")
    requiredSkills: List[str] = Field(default=[], description="List of required skills")
    preferredSkills: List[str] = Field(default=[], description="List of preferred skills")
    requiredExperience: Optional[int] = Field(default=None, description="Minimum years of experience expected")
    jobTitle: Optional[str] = Field(default=None, description="Job title")
    department: Optional[str] = Field(default=None, description="Job department")
    type: str = Field(..., description="Job type: EMBAUCHE or STAGE")
    candidateName: Optional[str] = Field(default=None, description="Candidate name to verify identity")

class CVAnalysisResponse(BaseModel):
    score: float = Field(..., ge=0, le=100, description="Matching score (0-100)")
    detectedSkills: List[str] = Field(default=[], description="Skills detected in CV")
    missingSkills: List[str] = Field(default=[], description="Required skills not found in CV")
    yearsOfExperience: float = Field(default=0, description="Years of experience detected")
    education: str = Field(default="", description="Education level detected")
    recommendation: str = Field(..., description="HIGHLY_QUALIFIED, QUALIFIED, TO_REVIEW, or NOT_QUALIFIED")
    extractedText: str = Field(default="", description="Full extracted text from CV")
    aiReport: Dict[str, Any] = Field(default={}, description="Detailed AI analysis report")

# ============= Interview Models =============

class InterviewStartRequest(BaseModel):
    token: str = Field(..., description="Interview JWT token")

class InterviewQuestion(BaseModel):
    questionNumber: int
    question: str
    audio: Optional[str] = None  # Base64 encoded audio (if TTS enabled)

class InterviewAnswer(BaseModel):
    answer: str
    audio: Optional[str] = None  # Base64 encoded audio (if STT enabled)

class InterviewReport(BaseModel):
    score: int = Field(..., ge=0, le=100, description="Interview score (0-100)")
    summary: str = Field(..., description="Brief summary of interview")
    strengths: List[str] = Field(default=[], description="Candidate strengths")
    weaknesses: List[str] = Field(default=[], description="Areas for improvement")
    recommendation: str = Field(..., description="STRONGLY_RECOMMENDED, RECOMMENDED, TO_REVIEW, or NOT_RECOMMENDED")
    detailedReport: Dict[str, Any] = Field(default={}, description="Full interview analysis")

# ============= Common Models =============

class ErrorResponse(BaseModel):
    error: str
    message: str
    timestamp: str

class SuccessResponse(BaseModel):
    success: bool = True
    message: str
    data: Optional[Any] = None
    timestamp: str

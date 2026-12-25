// services/recruitmentService.ts
import coreApiClient from '@/lib/coreApi';
import axios from 'axios';
import { tokenStorage } from '@/utils/tokenStorage';

// Types alignés avec le backend (candidate.model.js, job.model.js)
export interface Job {
    _id: string;
    title: string;
    type: 'EMBAUCHE' | 'STAGE';
    department: string;
    description?: string;
    requiredSkills: string[];
    requiredExperience: number;
    location?: string;
    status: 'DRAFT' | 'OPEN' | 'CLOSED';
    candidatesCount?: number;
    createdAt: string;
}

export interface AiReport {
    analyse_identite?: {
        nom_cv?: string;
        correspondance_nom?: boolean;
    };
    scores?: {
        competences_requises_pourcentage?: number;
        hard_skills_pourcentage?: number;
        soft_skills_pourcentage?: number;
        education_pourcentage?: number;
        experience_pourcentage?: number;
        score_global?: number;
    };
    details?: {
        niveau_education_trouve?: string;
        annees_experience_calculees?: string;
        annees_experience_numerique?: number;
        points_forts_detectes?: string[];
        points_soft_skills?: string[];
        competences_manquantes?: string[];
        justification_score?: string;
    };
    recommandation_offre?: string;
}

export interface Candidate {
    _id: string;
    firstName: string;
    lastName: string;
    fullName?: string;
    email: string;
    phone?: string;
    jobId: Job | string;
    appliedAt: string;
    cvUrl: string;
    cvFileName?: string;
    status: 'NEW' | 'CV_ANALYSIS' | 'CV_SCORED' | 'INTERVIEW_SCHEDULED' | 'INTERVIEW_IN_PROGRESS' | 'INTERVIEW_COMPLETED' | 'INTERVIEW_ABANDONED' | 'HR_INTERVIEW' | 'RETAINED' | 'REJECTED';
    cvAnalysis?: {
        status: string;
        matchingScore?: number;
        detectedSkills?: string[];
        softSkills?: string[];
        missingSkills?: string[];
        recommendation?: string;
        justification?: string;
        yearsOfExperience?: number;
        education?: string;
        aiReport?: AiReport;
    };
    interviewReport?: {
        score?: number;
        summary?: string;
        strengths?: string[];
        weaknesses?: string[];
        recommendation?: string;
        justification?: string;
        history?: { role: string; content: string }[];
    };
    interviewMode?: 'TEXT' | 'VOICE';
    interviewLanguage?: 'fr' | 'en';
    interviewScheduledAt?: string;
    interviewToken?: string;
    interviewTokenExpiry?: string;
    totalScore?: number;
    notes?: { content: string; createdAt: string }[];
}

export interface ScheduleInterviewPayload {
    scheduledAt: string;
    mode?: 'TEXT' | 'VOICE';
    language?: 'fr' | 'en';
    cvFocus?: 'SKILLS_FIRST' | 'EXPERIENCE_FIRST' | 'EDUCATION_FIRST';
    jobDescriptionOverride?: string;
    interviewerBrief?: string;
}

export interface ScheduleInterviewResponse {
    success: boolean;
    data: {
        interviewLink: string;
        scheduledAt?: string;
        expiresAt?: string;
        mode?: 'TEXT' | 'VOICE';
        language?: 'fr' | 'en';
    };
}

export interface CreateJobData {
    title: string;
    type: 'EMBAUCHE' | 'STAGE';
    department: string;
    description?: string;
    requiredSkills?: string[];
    requiredExperience?: number;
    location?: string;
}

// Mapping des statuts backend → labels FR pour affichage
export const STATUS_LABELS: Record<string, string> = {
    NEW: 'Nouveau',
    CV_ANALYSIS: 'Analyse CV',
    CV_SCORED: 'CV Noté',
    INTERVIEW_SCHEDULED: 'Interview Planifiée',
    INTERVIEW_IN_PROGRESS: 'Interview en cours',
    INTERVIEW_COMPLETED: 'AI Interview terminée',
    INTERVIEW_ABANDONED: 'AI Interview abandonnée',
    HR_INTERVIEW: 'Entretien RH',
    RETAINED: 'Recruté',
    REJECTED: 'Refusé',
};

export const STATUS_VARIANTS: Record<string, 'default' | 'success' | 'warning' | 'danger' | 'info'> = {
    NEW: 'info',
    CV_ANALYSIS: 'warning',
    CV_SCORED: 'success',
    INTERVIEW_SCHEDULED: 'info',
    INTERVIEW_IN_PROGRESS: 'warning',
    INTERVIEW_COMPLETED: 'success',
    INTERVIEW_ABANDONED: 'danger',
    HR_INTERVIEW: 'info',
    RETAINED: 'success',
    REJECTED: 'danger',
};

const recruitmentService = {
    // ===== JOBS =====
    // Public endpoint — no auth, returns all jobs
    getJobs: async (params?: { status?: string; type?: string; department?: string }): Promise<{ success: boolean; data: Job[]; count: number }> => {
        const response = await coreApiClient.get('/jobs/public', { params });
        return response.data;
    },

    createJob: async (data: CreateJobData): Promise<{ success: boolean; data: Job }> => {
        const response = await coreApiClient.post('/jobs', data);
        return response.data;
    },

    changeJobStatus: async (id: string, status: 'OPEN' | 'CLOSED' | 'DRAFT'): Promise<{ success: boolean; data: Job }> => {
        const response = await coreApiClient.patch(`/jobs/${id}/status`, { status });
        return response.data;
    },

    updateJob: async (id: string, data: Partial<CreateJobData>): Promise<{ success: boolean; data: Job }> => {
        const response = await coreApiClient.patch(`/jobs/${id}`, data);
        return response.data;
    },

    deleteJob: async (id: string): Promise<{ success: boolean }> => {
        const response = await coreApiClient.delete(`/jobs/${id}`);
        return response.data;
    },


    // ===== CANDIDATES =====
    getCandidates: async (params?: {
        page?: number;
        limit?: number;
        jobId?: string;
        status?: string;
        minScore?: number;
    }): Promise<{ success: boolean; data: Candidate[]; pagination: { total: number; page: number; totalPages: number } }> => {
        const response = await coreApiClient.get('/recruitment/candidates', { params });
        return response.data;
    },

    getCandidateById: async (id: string): Promise<{ success: boolean; data: Candidate }> => {
        const response = await coreApiClient.get(`/recruitment/candidates/${id}`);
        return response.data;
    },

    // Soumettre une candidature avec CV (public)
    submitApplication: async (formData: FormData): Promise<{ success: boolean; message: string; data: { candidateId: string; status: string } }> => {
        const CORE_URL = process.env.NEXT_PUBLIC_CORE_API_URL || 'http://localhost/api/v1';
        const token = tokenStorage.getToken();
        const response = await axios.post(`${CORE_URL}/recruitment/apply`, formData, {
            headers: {
                'Content-Type': 'multipart/form-data',
                ...(token ? { Authorization: `Bearer ${token}` } : {}),
            },
        });
        return response.data;
    },

    changeCandidateStatus: async (id: string, status: string, note?: string): Promise<{ success: boolean; data: Candidate }> => {
        const response = await coreApiClient.patch(`/recruitment/candidates/${id}/status`, { status, note });
        return response.data;
    },

    scheduleInterview: async (id: string, payload: ScheduleInterviewPayload): Promise<ScheduleInterviewResponse> => {
        const response = await coreApiClient.post(`/recruitment/candidates/${id}/schedule-interview`, payload);
        return response.data;
    },

    addNote: async (id: string, content: string): Promise<{ success: boolean; data: Candidate }> => {
        const response = await coreApiClient.post(`/recruitment/candidates/${id}/notes`, { content });
        return response.data;
    },

    updateCandidate: async (id: string, data: Partial<Candidate>): Promise<{ success: boolean; data: Candidate }> => {
        const response = await coreApiClient.patch(`/recruitment/candidates/${id}`, data);
        return response.data;
    },

    deleteCandidate: async (id: string): Promise<{ success: boolean }> => {
        const response = await coreApiClient.delete(`/recruitment/candidates/${id}`);
        return response.data;
    },

    // Pipeline Kanban
    getPipeline: async (jobId?: string): Promise<{ success: boolean; data: Record<string, Candidate[]> }> => {
        const response = await coreApiClient.get('/recruitment/pipeline', { params: { jobId } });
        return response.data;
    },

    getStats: async (): Promise<{ success: boolean; data: { totalCandidates: number; openJobs: number; byStatus: Record<string, number>; averageScore: number } }> => {
        const response = await coreApiClient.get('/recruitment/stats');
        return response.data;
    },
};

export default recruitmentService;

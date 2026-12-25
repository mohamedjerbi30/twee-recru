// services/internshipService.ts
import coreApiClient from '@/lib/coreApi';
import { tokenStorage } from '@/utils/tokenStorage';
import { AiReport } from './recruitmentService';

export interface InternshipOffer {
    _id: string;
    title: string;
    department: string;
    description?: string;
    requiredSkills: string[];
    location?: string;
    internshipType: 'stage pfe' | "stage d'ete" | 'stage ouvrier' | 'stage ingenieur';
    status: 'DRAFT' | 'OPEN' | 'CLOSED';
    createdAt: string;
}

export interface InternshipApplication {
    _id: string;
    jobId: InternshipOffer | string;
    firstName: string;
    lastName: string;
    email: string;
    phone?: string;
    motivation?: string;
    cvUrl?: string;
    status: 'NEW' | 'CV_ANALYSIS' | 'REVIEWING' | 'INTERVIEW' | 'RETAINED' | 'REJECTED' | 'INTERVIEW_COMPLETED' | 'INTERVIEW_ABANDONED' | 'HR_INTERVIEW' | 'ACCEPTED';
    interviewToken?: string;
    interviewTokenExpiry?: string;
    interviewScheduledAt?: string;
    interviewCompletedAt?: string;
    interviewMode?: 'TEXT' | 'VOICE';
    interviewLanguage?: 'fr' | 'en';
    interviewReport?: {
        score?: number;
        summary?: string;
        strengths?: string[];
        weaknesses?: string[];
        recommendation?: string;
        justification?: string;
        history?: { role: string; content: string }[];
    };
    totalScore?: number;
    appliedAt: string;
    internshipDetails?: {
        startDate?: string;
        endDate?: string;
        subject?: string;
        university?: string;
        level?: string;
        specialty?: string;
    };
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
}

export interface InternshipScheduleInterviewPayload {
    scheduledAt: string;
    mode?: 'TEXT' | 'VOICE';
    language?: 'fr' | 'en';
    cvFocus?: 'SKILLS_FIRST' | 'EXPERIENCE_FIRST' | 'EDUCATION_FIRST';
    jobDescriptionOverride?: string;
    interviewerBrief?: string;
}

export interface InternshipScheduleInterviewResponse {
    success: boolean;
    data: {
        interviewLink: string;
        scheduledAt?: string;
        expiresAt?: string;
        mode?: 'TEXT' | 'VOICE';
        language?: 'fr' | 'en';
    };
}

export const INTERNSHIP_STATUS_LABELS: Record<string, string> = {
    NEW: 'Nouveau',
    CV_ANALYSIS: 'Analyse CV',
    REVIEWING: 'En révision',
    INTERVIEW: 'Interview planifiée',
    INTERVIEW_COMPLETED: 'AI Interview terminée',
    INTERVIEW_ABANDONED: 'AI Interview abandonnée',
    HR_INTERVIEW: 'Entretien RH',
    ACCEPTED: 'Stagiaire Actif',
    RETAINED: 'Retenu',
    REJECTED: 'Refusé',
};

const internshipService = {
    // Public — no auth required
    getPublicOffers: async (params?: { department?: string; search?: string }) => {
        const response = await coreApiClient.get('/internships/public', { params });
        return response.data as { success: boolean; data: InternshipOffer[]; count: number };
    },

    // Submit application (public, requires FormData for file uploads)
    applyForInternship: async (offerId: string, formData: FormData) => {
        const CORE_URL = process.env.NEXT_PUBLIC_CORE_API_URL || 'http://localhost/api/v1';
        const axios = (await import('axios')).default;
        const token = tokenStorage.getToken();
        const response = await axios.post(`${CORE_URL}/internships/${offerId}/apply`, formData, {
            headers: {
                'Content-Type': 'multipart/form-data',
                ...(token ? { Authorization: `Bearer ${token}` } : {}),
            },
        });
        return response.data as { success: boolean; message: string; data: InternshipApplication };
    },

    // HR — get all offers (including DRAFT)
    getOffers: async (params?: { status?: string; department?: string; search?: string }) => {
        const response = await coreApiClient.get('/internships', { params });
        return response.data as { success: boolean; data: InternshipOffer[]; count: number };
    },

    createOffer: async (data: {
        title: string; department: string; description?: string;
        requiredSkills?: string[]; location?: string;
    }) => {
        const response = await coreApiClient.post('/internships', data);
        return response.data as { success: boolean; data: InternshipOffer };
    },

    changeStatus: async (id: string, status: 'OPEN' | 'CLOSED' | 'DRAFT') => {
        const response = await coreApiClient.patch(`/internships/${id}/status`, { status });
        return response.data as { success: boolean; data: InternshipOffer };
    },

    updateOffer: async (id: string, data: Partial<InternshipOffer>) => {
        const response = await coreApiClient.patch(`/internships/${id}`, data);
        return response.data as { success: boolean; data: InternshipOffer };
    },

    deleteOffer: async (id: string) => {
        const response = await coreApiClient.delete(`/internships/${id}`);
        return response.data as { success: boolean };
    },

    getApplications: async (offerId: string) => {
        const response = await coreApiClient.get(`/internships/${offerId}/applications`);
        return response.data as { success: boolean; data: InternshipApplication[]; count: number };
    },

    getAllApplications: async (params?: { status?: string; search?: string }) => {
        const response = await coreApiClient.get('/internships/applications/all', { params });
        return response.data as { success: boolean; data: InternshipApplication[]; count: number };
    },

    changeApplicationStatus: async (id: string, status: string) => {
        const response = await coreApiClient.patch(`/internships/applications/${id}/status`, { status });
        return response.data as { success: boolean; data: InternshipApplication };
    },

    scheduleInterview: async (id: string, payload: InternshipScheduleInterviewPayload) => {
        const response = await coreApiClient.post(`/internships/applications/${id}/schedule-interview`, payload);
        return response.data as InternshipScheduleInterviewResponse;
    },

    updateApplication: async (id: string, data: Partial<InternshipApplication>) => {
        const response = await coreApiClient.patch(`/internships/applications/${id}`, data);
        return response.data as { success: boolean; data: InternshipApplication };
    },

    deleteApplication: async (id: string) => {
        const response = await coreApiClient.delete(`/internships/applications/${id}`);
        return response.data as { success: boolean };
    },

    getStats: async () => {
        const response = await coreApiClient.get('/internships/stats/summary');
        return response.data as { success: boolean; data: { totalOffers: number; openOffers: number; totalApps: number; retained: number; avgScore: number } };
    },
};

export default internshipService;

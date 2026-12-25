// services/trainingService.ts
import coreApiClient from '@/lib/coreApi';

export interface Training {
    _id: string;
    title: string;
    description?: string;
    trainer?: string;
    location?: string;
    startDate?: string;
    endDate?: string;
    maxParticipants: number;
    sessionsCount?: number;
    status: 'UPCOMING' | 'OPEN' | 'CLOSED' | 'COMPLETED';
    participants: { employeeId: { _id: string; employeeId: string; personalInfo?: { firstName: string; lastName: string } } | string; enrolledAt: string }[];
    participantCount: number;
    createdAt: string;
}

export interface TrainingStats {
    total: number;
    open: number;
    upcoming: number;
    completed: number;
    totalEnrolled: number;
}

export const TRAINING_STATUS_LABELS: Record<string, string> = {
    UPCOMING: 'À venir',
    OPEN: 'Inscriptions ouvertes',
    CLOSED: 'Inscriptions fermées',
    COMPLETED: 'Terminée',
};

const trainingService = {
    getTrainings: async (params?: { status?: string; search?: string }) => {
        const response = await coreApiClient.get('/trainings', { params });
        return response.data as { success: boolean; data: Training[]; count: number };
    },

    getStats: async () => {
        const response = await coreApiClient.get('/trainings/stats');
        return response.data as { success: boolean; data: TrainingStats };
    },

    getTraining: async (id: string) => {
        const response = await coreApiClient.get(`/trainings/${id}`);
        return response.data as { success: boolean; data: Training };
    },

    createTraining: async (data: {
        title: string; description?: string; trainer?: string;
        location?: string; startDate?: string; endDate?: string; maxParticipants?: number; sessionsCount?: number;
    }) => {
        const response = await coreApiClient.post('/trainings', data);
        return response.data as { success: boolean; data: Training };
    },

    updateTraining: async (id: string, data: Partial<{
        title: string; description?: string; trainer?: string;
        location?: string; startDate?: string; endDate?: string; maxParticipants?: number; sessionsCount?: number;
    }>) => {
        const response = await coreApiClient.patch(`/trainings/${id}`, data);
        return response.data as { success: boolean; data: Training };
    },

    openTraining: async (id: string) => {
        const response = await coreApiClient.patch(`/trainings/${id}/open`);
        return response.data as { success: boolean; data: Training };
    },

    closeTraining: async (id: string) => {
        const response = await coreApiClient.patch(`/trainings/${id}/close`);
        return response.data as { success: boolean; data: Training };
    },

    enrollEmployee: async (id: string, employeeId: string) => {
        const response = await coreApiClient.post(`/trainings/${id}/enroll`, { employeeId });
        return response.data as { success: boolean; data: Training };
    },

    removeEmployee: async (id: string, employeeId: string) => {
        const response = await coreApiClient.delete(`/trainings/${id}/enroll/${employeeId}`);
        return response.data as { success: boolean; data: Training };
    },

    getParticipants: async (id: string) => {
        const response = await coreApiClient.get(`/trainings/${id}/participants`);
        return response.data as { success: boolean; data: Training['participants']; count: number };
    },

    deleteTraining: async (id: string) => {
        const response = await coreApiClient.delete(`/trainings/${id}`);
        return response.data as { success: boolean };
    },
};

export default trainingService;

// services/teambuildingService.ts
import coreApiClient from '@/lib/coreApi';

export interface TeamBuildingEvent {
    _id: string;
    title: string;
    description?: string;
    type: 'TEAMBUILDING' | 'INTEGRATION';
    location?: string;
    date?: string;
    maxParticipants: number;
    status: 'UPCOMING' | 'OPEN' | 'CLOSED' | 'COMPLETED';
    participants: { 
        employeeId: { 
            _id: string; 
            employeeId: string; 
            personalInfo?: { firstName: string; lastName: string };
            professionalInfo?: { department: string }
        } | string; 
        enrolledAt: string 
    }[];
    participantCount: number;
    createdAt: string;
}

export interface TeamBuildingStats {
    total: number;
    teambuilding: number;
    integration: number;
    open: number;
    totalEnrolled: number;
}

export const TEAM_STATUS_LABELS: Record<string, string> = {
    UPCOMING: 'À venir',
    OPEN: 'Ouvert',
    CLOSED: 'Fermé',
    COMPLETED: 'Terminé',
};

export const TEAM_TYPE_LABELS: Record<string, string> = {
    TEAMBUILDING: 'Team Building',
    INTEGRATION: 'Intégration',
};

const teambuildingService = {
    getEvents: async (params?: { status?: string; type?: string; search?: string }) => {
        const response = await coreApiClient.get('/teambuilding', { params });
        return response.data as { success: boolean; data: TeamBuildingEvent[]; count: number };
    },

    getStats: async () => {
        const response = await coreApiClient.get('/teambuilding/stats');
        return response.data as { success: boolean; data: TeamBuildingStats };
    },

    createEvent: async (data: Partial<TeamBuildingEvent>) => {
        const response = await coreApiClient.post('/teambuilding', data);
        return response.data as { success: boolean; data: TeamBuildingEvent };
    },

    updateEvent: async (id: string, data: Partial<TeamBuildingEvent>) => {
        const response = await coreApiClient.patch(`/teambuilding/${id}`, data);
        return response.data as { success: boolean; data: TeamBuildingEvent };
    },

    openInscriptions: async (id: string) => {
        const response = await coreApiClient.patch(`/teambuilding/${id}/open`);
        return response.data as { success: boolean; data: TeamBuildingEvent };
    },

    closeInscriptions: async (id: string) => {
        const response = await coreApiClient.patch(`/teambuilding/${id}/close`);
        return response.data as { success: boolean; data: TeamBuildingEvent };
    },

    enrollEmployee: async (id: string, employeeId: string) => {
        const response = await coreApiClient.post(`/teambuilding/${id}/enroll`, { employeeId });
        return response.data as { success: boolean; data: TeamBuildingEvent };
    },

    deleteEvent: async (id: string) => {
        const response = await coreApiClient.delete(`/teambuilding/${id}`);
        return response.data as { success: boolean };
    },
};

export default teambuildingService;

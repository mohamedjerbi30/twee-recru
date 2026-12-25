// services/employeeService.ts
import coreApiClient from '@/lib/coreApi';

// Flattened type for use in UI
export interface Employee {
    _id: string;
    employeeId: string;
    firstName: string;
    lastName: string;
    fullName?: string;
    email: string;
    phone?: string;
    position: string;
    department: string;
    hireDate: string;
    status: 'ACTIVE' | 'ON_LEAVE' | 'INACTIVE' | 'RESIGNED' | 'TERMINATED';
    skills?: {
        technical: { name: string; level: number; lastUpdated: string }[];
        softSkills: { name: string; level: number; lastUpdated: string }[];
        languages: { language: string; level: string; lastUpdated: string }[];
    };
    contractHistory?: {
        type: string;
        effectiveDate: string;
        description?: string;
    }[];
}

export interface EmployeeStats {
    total: number;
    byStatus: Record<string, number>;
    byDepartment: Record<string, number>;
    averageTenure?: number;
}

export interface CreateEmployeeData {
    firstName: string;
    lastName: string;
    email: string;
    phone?: string;
    position: string;
    department: string;
    hireDate: string;
    contractType?: string;
    status?: string;
    salary?: number;
    dateOfBirth?: string;
    address?: string;
}

export interface EmployeesResponse {
    success: boolean;
    data: Employee[];
    pagination: {
        page: number;
        limit: number;
        total: number;
        totalPages: number;
    };
}

/**
 * The backend returns employees with nested structure:
 *   { personalInfo: { firstName, lastName, email, ... }, professionalInfo: { position, department, startDate, ... }, ... }
 * This function flattens it for easy use in UI components.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function flattenEmployee(raw: any): Employee {
    return {
        _id: raw._id,
        employeeId: raw.employeeId || '',
        firstName: raw.personalInfo?.firstName || raw.firstName || '',
        lastName: raw.personalInfo?.lastName || raw.lastName || '',
        fullName: raw.fullName || `${raw.personalInfo?.firstName || ''} ${raw.personalInfo?.lastName || ''}`.trim(),
        email: raw.personalInfo?.email || raw.email || '',
        phone: raw.personalInfo?.phone || raw.phone || '',
        position: raw.professionalInfo?.position || raw.position || '',
        department: raw.professionalInfo?.department || raw.department || '',
        hireDate: raw.professionalInfo?.startDate || raw.hireDate || '',
        status: raw.professionalInfo?.status || raw.status || 'ACTIVE',
        skills: raw.skills,
        contractHistory: raw.contractHistory,
    };
}

const employeeService = {
    getEmployees: async (params?: {
        page?: number;
        limit?: number;
        department?: string;
        position?: string;
        status?: string;
        search?: string;
    }): Promise<EmployeesResponse> => {
        const response = await coreApiClient.get('/employees', { params });
        const raw = response.data;
        return {
            ...raw,
            data: (raw.data || []).map(flattenEmployee),
        };
    },

    getEmployeeById: async (id: string): Promise<{ success: boolean; data: Employee }> => {
        const response = await coreApiClient.get(`/employees/${id}`);
        return { success: true, data: flattenEmployee(response.data.data) };
    },

    // Sends FLAT structure — backend service.normalizeFlatToNested() handles conversion
    createEmployee: async (data: CreateEmployeeData): Promise<{ success: boolean; data: Employee }> => {
        const payload = {
            ...data,
            contractType: data.contractType || 'CDI',
            status: data.status || 'ACTIVE',
        };
        const response = await coreApiClient.post('/employees', payload);
        return { success: true, data: flattenEmployee(response.data.data) };
    },

    updateEmployee: async (id: string, data: Partial<CreateEmployeeData>): Promise<{ success: boolean; data: Employee }> => {
        const response = await coreApiClient.patch(`/employees/${id}`, data);
        return { success: true, data: flattenEmployee(response.data.data) };
    },

    deleteEmployee: async (id: string): Promise<{ success: boolean }> => {
        const response = await coreApiClient.delete(`/employees/${id}`);
        return { success: response.data.success };
    },

    getStats: async (): Promise<{ success: boolean; data: EmployeeStats }> => {
        const response = await coreApiClient.get('/employees/stats');
        return response.data;
    },

    searchBySkill: async (skill: string, department?: string): Promise<{ success: boolean; data: Employee[]; count: number }> => {
        const response = await coreApiClient.get('/employees/search', { params: { skill, department } });
        const raw = response.data;
        return { ...raw, data: (raw.data || []).map(flattenEmployee) };
    },
};

export default employeeService;

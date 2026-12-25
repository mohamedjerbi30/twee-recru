// services/documentService.ts
import coreApiClient from '@/lib/coreApi';
import axios from 'axios';
import { tokenStorage } from '@/utils/tokenStorage';

export interface Document {
    _id: string;
    name: string;
    type: 'PDF' | 'EXCEL' | 'WORD' | 'PPT' | 'IMAGE' | 'OTHER';
    storageType: 'LINK' | 'UPLOAD';
    url?: string;
    filePath?: string;
    fileSize?: number;
    description?: string;
    createdAt: string;
}

export const DOC_TYPE_LABELS: Record<string, string> = {
    PDF: 'PDF',
    EXCEL: 'Excel',
    WORD: 'Word',
    PPT: 'PowerPoint',
    IMAGE: 'Image',
    OTHER: 'Autre',
};

export const DOC_TYPE_ICONS: Record<string, string> = {
    PDF: '📄',
    EXCEL: '📊',
    WORD: '📝',
    PPT: '📊',
    IMAGE: '🖼️',
    OTHER: '📎',
};

const CORE_URL = process.env.NEXT_PUBLIC_CORE_API_URL || 'http://localhost/api/v1';

const documentService = {
    getDocuments: async (params?: { type?: string; storageType?: string; search?: string }) => {
        const response = await coreApiClient.get('/documents', { params });
        return response.data as { success: boolean; data: Document[]; count: number };
    },

    addByLink: async (data: { name: string; url: string; type?: string; description?: string }) => {
        const response = await coreApiClient.post('/documents/link', data);
        return response.data as { success: boolean; data: Document };
    },

    uploadFile: async (file: File, name?: string, description?: string) => {
        const token = tokenStorage.getToken();
        const form = new FormData();
        form.append('file', file);
        if (name) form.append('name', name);
        if (description) form.append('description', description);
        const response = await axios.post(`${CORE_URL}/documents/upload`, form, {
            headers: {
                'Content-Type': 'multipart/form-data',
                ...(token ? { Authorization: `Bearer ${token}` } : {}),
            },
        });
        return response.data as { success: boolean; data: Document };
    },

    getDownloadUrl: (id: string) => `${CORE_URL}/documents/${id}/download`,

    downloadFile: async (id: string, name: string) => {
        const token = tokenStorage.getToken();
        const response = await axios.get(`${CORE_URL}/documents/${id}/download`, {
            responseType: 'blob',
            headers: token ? { Authorization: `Bearer ${token}` } : {},
        });
        const url = window.URL.createObjectURL(new Blob([response.data]));
        const link = document.createElement('a');
        link.href = url;
        link.setAttribute('download', name);
        document.body.appendChild(link);
        link.click();
        link.remove();
        window.URL.revokeObjectURL(url);
    },

    updateDocument: async (id: string, data: Partial<{ name: string; description: string; type: string }>) => {
        const response = await coreApiClient.patch(`/documents/${id}`, data);
        return response.data as { success: boolean; data: Document };
    },

    deleteDocument: async (id: string) => {
        const response = await coreApiClient.delete(`/documents/${id}`);
        return response.data as { success: boolean };
    },
};

export default documentService;

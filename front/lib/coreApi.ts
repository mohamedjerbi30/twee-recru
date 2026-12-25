// Client Axios pour le Core Service (via Gateway port 80)
import axios from 'axios';
import { tokenStorage } from '@/utils/tokenStorage';

const CORE_API_URL = process.env.NEXT_PUBLIC_CORE_API_URL || 'http://localhost/api/v1';

const coreApiClient = axios.create({
    baseURL: CORE_API_URL,
    headers: { 'Content-Type': 'application/json' },
    timeout: 15000,
});

// Ajouter le token JWT automatiquement
coreApiClient.interceptors.request.use(
    (config) => {
        const token = tokenStorage.getToken();
        if (token) {
            config.headers.Authorization = `Bearer ${token}`;
        }
        return config;
    },
    (error) => Promise.reject(error)
);

// Gérer les erreurs globalement
coreApiClient.interceptors.response.use(
    (response) => response,
    (error) => {
        if (error.response?.status === 401) {
            tokenStorage.removeToken();
            if (typeof window !== 'undefined' && !window.location.pathname.includes('/connexion')) {
                window.location.href = '/connexion';
            }
        }
        const message = error.response?.data?.message || error.message || 'Erreur serveur';
        return Promise.reject(new Error(message));
    }
);

export default coreApiClient;

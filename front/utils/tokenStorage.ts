// Utilitaires pour la gestion du token JWT dans localStorage

export const tokenStorage = {
    // Sauvegarder le token
    saveToken: (token: string): void => {
        if (typeof window !== 'undefined') {
            try {
                localStorage.setItem('auth_token', token);

                // Vérification immédiate
                const saved = localStorage.getItem('auth_token');
                if (saved === token) {
   
                } else {

                }
            } catch (error) {

            }
        } else {

        }
    },

    // Récupérer le token
    getToken: (): string | null => {
        if (typeof window !== 'undefined') {
            try {
                const token = localStorage.getItem('auth_token');
                if (token) {

                } else {

                }
                return token;
            } catch (error) {
                return null;
            }
        }
        return null;
    },

    // Supprimer le token
    removeToken: (): void => {
        if (typeof window !== 'undefined') {
            try {
                localStorage.removeItem('auth_token');
            } catch (error) {
            }
        } else {
        }
    },

    // Vérifier si un token existe
    hasToken: (): boolean => {
        const token = tokenStorage.getToken();
        const exists = token !== null;
        return exists;
    }
};
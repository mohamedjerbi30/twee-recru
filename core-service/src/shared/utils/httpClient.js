const axios = require('axios');
const logger = require('./logger');

/**
 * HTTP Client for inter-service communication
 */
class HttpClient {
    constructor(baseURL, serviceName = 'unknown', extraHeaders = {}) {
        this.client = axios.create({
            baseURL,
            timeout: parseInt(process.env.HTTP_CLIENT_TIMEOUT_MS, 10) || 90000, // must cover Dapr retries when enabled
            headers: {
                'Content-Type': 'application/json',
                ...extraHeaders,
            },
        });

        this.serviceName = serviceName;

        // Request interceptor for logging
        this.client.interceptors.request.use(
            (config) => {
                logger.debug(`[${this.serviceName}] Request: ${config.method?.toUpperCase()} ${config.url}`);
                return config;
            },
            (error) => {
                logger.error(`[${this.serviceName}] Request error:`, error);
                return Promise.reject(error);
            }
        );

        // Response interceptor for logging
        this.client.interceptors.response.use(
            (response) => {
                logger.debug(`[${this.serviceName}] Response: ${response.status} from ${response.config.url}`);
                return response;
            },
            (error) => {
                if (error.response) {
                    logger.error(`[${this.serviceName}] Response error: ${error.response.status} from ${error.config?.url}`, {
                        data: error.response.data,
                    });
                } else if (error.request) {
                    logger.error(`[${this.serviceName}] No response received from ${error.config?.url}`);
                } else {
                    logger.error(`[${this.serviceName}] Request setup error:`, error.message);
                }
                return Promise.reject(error);
            }
        );
    }

    async get(url, config = {}) {
        return this.client.get(url, config);
    }

    async post(url, data = {}, config = {}) {
        return this.client.post(url, data, config);
    }

    async put(url, data = {}, config = {}) {
        return this.client.put(url, data, config);
    }

    async patch(url, data = {}, config = {}) {
        return this.client.patch(url, data, config);
    }

    async delete(url, config = {}) {
        return this.client.delete(url, config);
    }
}

// Export pre-configured clients for each service
const aiAgentClient = new HttpClient(
    process.env.AI_AGENT_SERVICE_URL || 'http://pfa2-ai-agent-service:3004',
    'AI-Agent',
    // Service-to-service authentication: the AI service only accepts CV analysis from Core.
    process.env.INTERNAL_WEBHOOK_TOKEN ? { 'x-internal-token': process.env.INTERNAL_WEBHOOK_TOKEN } : {}
);

const authServiceClient = new HttpClient(
    process.env.AUTH_SERVICE_URL || 'http://pfa2-auth-service:5000',
    'Auth'
);

module.exports = {
    HttpClient,
    aiAgentClient,
    authServiceClient,
};

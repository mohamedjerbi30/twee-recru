export type InterviewSocketEvent =
    | {
        type: 'session_settings';
        mode: 'TEXT' | 'VOICE';
        language: 'fr' | 'en';
        settings: Record<string, unknown>;
        voiceAvailable: boolean;
        context?: {
            candidateName?: string;
            jobTitle?: string;
            jobDepartment?: string;
            jobDescription?: string;
            topSkill?: string;
            requiredSkills?: string[];
            preferredSkills?: string[];
            cvHighlights?: string[];
        };
    }
    | {
        type: 'question';
        questionNumber: number;
        question: string;
        totalQuestions: number;
    }
    | {
        type: 'completed';
        message: string;
        report?: Record<string, unknown>;
        synthesis?: {
            summary: string;
            strengths: string[];
            weaknesses: string[];
            recommendation: string;
        };
    }
    | {
        type: 'error';
        message: string;
    }
    | {
        type: 'pong';
    }
    | {
        type: 'transcript_ack';
        transcript: string;
    }
    | {
        type: 'no_speech';
        message: string;
    };

const getWsBaseUrl = () => {
    if (process.env.NEXT_PUBLIC_AI_WS_URL) {
        return process.env.NEXT_PUBLIC_AI_WS_URL;
    }

    if (process.env.NEXT_PUBLIC_API_URL) {
        try {
            const apiUrl = new URL(process.env.NEXT_PUBLIC_API_URL);
            const wsProtocol = apiUrl.protocol === 'https:' ? 'wss:' : 'ws:';
            return `${wsProtocol}//${apiUrl.host}`;
        } catch {
            // Ignore invalid URL and continue with fallback strategy.
        }
    }

    if (typeof window !== 'undefined') {
        const protocol = window.location.protocol === 'https:' ? 'wss' : 'ws';

        // In local dev, frontend often runs on :3000/:3100 while gateway is on :9080.
        if (window.location.hostname === 'localhost' && (window.location.port === '3000' || window.location.port === '3100')) {
            return `${protocol}://localhost:9080`;
        }

        return `${protocol}://${window.location.host}`;
    }

    return 'ws://localhost';
};

export const createInterviewWebSocket = (token: string): WebSocket => {
    const base = getWsBaseUrl().replace(/\/$/, '');
    return new WebSocket(`${base}/ai/interview/${token}`);
};

export const sendInterviewAnswer = (socket: WebSocket, answer: string) => {
    socket.send(JSON.stringify({ answer }));
};

export const sendInterviewTranscript = (socket: WebSocket, transcript: string) => {
    socket.send(JSON.stringify({ transcript }));
};

export const sendInterviewPing = (socket: WebSocket) => {
    socket.send(JSON.stringify({ type: 'ping' }));
};

export const sendInterviewAudio = (socket: WebSocket, audioBase64: string, mimeType = 'audio/webm') => {
    socket.send(JSON.stringify({
        type: 'audio_utterance',
        audioBase64,
        mimeType,
    }));
};

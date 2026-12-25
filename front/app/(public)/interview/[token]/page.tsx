'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useParams } from 'next/navigation';
import { Badge, Button, Card } from '@/components/UI';
import {
    createInterviewWebSocket,
    sendInterviewAudio,
    sendInterviewTranscript,
    sendInterviewPing,
    type InterviewSocketEvent,
} from '@/services/interviewService';
import { AlertCircle, Bot, BriefcaseBusiness, Headphones, LogOut, Mic, MicOff, Sparkles, UserRound, Volume2, Wifi, WifiOff, Zap } from 'lucide-react';

type InterviewStatus = 'idle' | 'connecting' | 'connected' | 'completed' | 'error';
type ChatMessage = { role: 'assistant' | 'candidate'; content: string };
type SpeechRecognitionLike = {
    lang: string;
    interimResults: boolean;
    continuous: boolean;
    maxAlternatives: number;
    onstart: (() => void) | null;
    onresult: ((event: SpeechRecognitionResultEventLike) => void) | null;
    onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
    onend: (() => void) | null;
    start: () => void;
    stop: () => void;
};
type SpeechRecognitionConstructor = new () => SpeechRecognitionLike;
type SpeechRecognitionResultEventLike = Event & {
    results?: ArrayLike<ArrayLike<{ transcript?: string }>>;
};
type SpeechRecognitionErrorEventLike = Event & { error?: string };
type BrowserSpeechSynthesisErrorEvent = Event & {
    error?: string;
};
type InterviewContext = {
    candidateName: string;
    jobTitle: string;
    jobDepartment: string;
    jobDescription: string;
    topSkill: string;
    requiredSkills: string[];
    preferredSkills: string[];
    cvHighlights: string[];
};

declare global {
    interface Window {
        SpeechRecognition?: SpeechRecognitionConstructor;
        webkitSpeechRecognition?: SpeechRecognitionConstructor;
        webkitAudioContext?: typeof AudioContext;
    }
}

export default function InterviewTokenPage() {
    const params = useParams<{ token: string }>();
    const token = params?.token;

    const socketRef = useRef<WebSocket | null>(null);
    const pingIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
    const connectTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    const [status, setStatus] = useState<InterviewStatus>('idle');
    const [error, setError] = useState('');
    const [question, setQuestion] = useState('Connexion en cours...');
    const [questionNumber, setQuestionNumber] = useState(0);
    const [totalQuestions, setTotalQuestions] = useState(0);
    const [messages, setMessages] = useState<ChatMessage[]>([]);
    const [isSending, setIsSending] = useState(false);
    const [report, setReport] = useState<Record<string, unknown> | null>(null);

    const [mode, setMode] = useState<'TEXT' | 'VOICE'>('TEXT');
    const [language, setLanguage] = useState<'fr' | 'en'>('fr');
    const [voiceAvailable, setVoiceAvailable] = useState(false);
    const [isRecording, setIsRecording] = useState(false);
    const [realtimeVoice, setRealtimeVoice] = useState(true);
    const [isSpeaking, setIsSpeaking] = useState(false);
    const [listenProvider, setListenProvider] = useState<'deepgram' | 'browser'>('browser');
    const [isMuted, setIsMuted] = useState(false);
    const [voiceHint, setVoiceHint] = useState('');
    const [interviewContext, setInterviewContext] = useState<InterviewContext>({
        candidateName: 'Candidat',
        jobTitle: 'Poste en cours',
        jobDepartment: '',
        jobDescription: '',
        topSkill: 'compétences clés',
        requiredSkills: [],
        preferredSkills: [],
        cvHighlights: [],
    });
    const [waveLevels, setWaveLevels] = useState<number[]>(() => Array.from({ length: 20 }, () => 14));
    const [showPreparation, setShowPreparation] = useState(true);
    const [liveTranscript, setLiveTranscript] = useState('');
    const [feedbackSynthesis, setFeedbackSynthesis] = useState<{
        summary: string;
        strengths: string[];
        weaknesses: string[];
        recommendation: string;
    } | null>(null);

    const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
    const mediaRecorderRef = useRef<MediaRecorder | null>(null);
    const mediaStreamRef = useRef<MediaStream | null>(null);
    const deepgramStopTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const deepgramResponseTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const deepgramVadIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
    const deepgramAudioContextRef = useRef<AudioContext | null>(null);
    const deepgramAnalyserRef = useRef<AnalyserNode | null>(null);
    const deepgramVadBufferRef = useRef<Uint8Array<ArrayBuffer> | null>(null);
    const deepgramSpeechDetectedRef = useRef(false);
    const deepgramCaptureStartedAtRef = useRef(0);
    const deepgramFirstVoiceActivityAtRef = useRef(0);
    const deepgramLastVoiceActivityAtRef = useRef(0);
    const deepgramBlobTypeRef = useRef('audio/webm');
    const hasPendingDeepgramUtteranceRef = useRef(false);
    const speechTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
    const hasUnlockedSpeechRef = useRef(false);
    const lastSpokenQuestionRef = useRef('');
    const modeRef = useRef<'TEXT' | 'VOICE'>('TEXT');
    const languageRef = useRef<'fr' | 'en'>('fr');
    const realtimeVoiceRef = useRef(true);
    const statusRef = useRef<InterviewStatus>('idle');

    const progress = useMemo(() => {
        if (!totalQuestions) return 0;
        return Math.min(100, Math.round((questionNumber / totalQuestions) * 100));
    }, [questionNumber, totalQuestions]);

    useEffect(() => {
        modeRef.current = mode;
    }, [mode]);

    useEffect(() => {
        languageRef.current = language;
    }, [language]);

    useEffect(() => {
        realtimeVoiceRef.current = realtimeVoice;
    }, [realtimeVoice]);

    useEffect(() => {
        statusRef.current = status;
    }, [status]);

    const canUseDeepgramVoice = useMemo(() => {
        return mode === 'VOICE' && voiceAvailable && listenProvider === 'deepgram';
    }, [mode, voiceAvailable, listenProvider]);

    const jobSummaryBullets = useMemo(() => {
        const text = interviewContext.jobDescription.trim();
        if (!text) return [];

        const chunks = text
            .split(/\.|\n|;/g)
            .map((segment) => segment.trim())
            .filter(Boolean);

        return chunks.slice(0, 4);
    }, [interviewContext.jobDescription]);

    useEffect(() => {
        if (status !== 'connected' || (!isRecording && !isSpeaking)) {
            setWaveLevels(Array.from({ length: 20 }, (_, index) => 10 + (index % 3) * 2));
            return;
        }

        const timer = setInterval(() => {
            setWaveLevels((prev) => prev.map((_, index) => {
                const phase = isSpeaking ? 14 : 8;
                const variance = Math.round(Math.random() * 22);
                const pulse = (index % 4) * 3;
                return phase + pulse + variance;
            }));
        }, 150);

        return () => clearInterval(timer);
    }, [status, isRecording, isSpeaking]);

    if (!token) {
        return (
            <div className="min-h-screen grid place-items-center px-4 bg-linear-to-br from-primary/5 via-white to-secondary/10">
                <Card className="p-6 border border-red-200 bg-red-50 text-red-700 max-w-xl w-full">
                    <p className="font-bold">Token d&apos;interview manquant ou invalide.</p>
                </Card>
            </div>
        );
    }

    useEffect(() => {
        if (token === 'test-token') {
            setStatus('error');
            setError('Token de test invalide. Générez un vrai lien depuis Recrutement > Interview IA.');
            setQuestion('Ce lien de test ne contient pas de profil candidat. Utilisez un lien d\'interview généré après analyse du CV.');
            return;
        }

        setStatus('connecting');
        const socket = createInterviewWebSocket(token);
        socketRef.current = socket;

        connectTimeoutRef.current = setTimeout(() => {
            if (socketRef.current?.readyState !== WebSocket.OPEN) {
                setStatus('error');
                setError('Connexion au serveur IA impossible. Vérifiez que le gateway (9080) et le service IA sont démarrés.');
                try {
                    socketRef.current?.close();
                } catch {
                    // Best-effort close.
                }
            }
        }, 10000);

        socket.onopen = () => {
            setStatus('connected');
            setError('');
            if (connectTimeoutRef.current) {
                clearTimeout(connectTimeoutRef.current);
                connectTimeoutRef.current = null;
            }

            pingIntervalRef.current = setInterval(() => {
                if (socketRef.current?.readyState === WebSocket.OPEN) {
                    sendInterviewPing(socketRef.current);
                }
            }, 30000);
        };

        socket.onmessage = (event) => {
            try {
                const payload = JSON.parse(event.data) as InterviewSocketEvent;

                if (payload.type === 'session_settings') {
                    setMode(payload.mode || 'TEXT');
                    setLanguage(payload.language || 'fr');
                    setVoiceAvailable(Boolean(payload.voiceAvailable));

                    if (payload.context) {
                        setInterviewContext((prev) => ({
                            candidateName: payload.context?.candidateName || prev.candidateName,
                            jobTitle: payload.context?.jobTitle || prev.jobTitle,
                            jobDepartment: payload.context?.jobDepartment || prev.jobDepartment,
                            jobDescription: payload.context?.jobDescription || prev.jobDescription,
                            topSkill: payload.context?.topSkill || prev.topSkill,
                            requiredSkills: payload.context?.requiredSkills || prev.requiredSkills,
                            preferredSkills: payload.context?.preferredSkills || prev.preferredSkills,
                            cvHighlights: payload.context?.cvHighlights || prev.cvHighlights,
                        }));
                    }

                    const runtimeSettings = payload.settings as {
                        agent?: {
                            listen?: {
                                provider?: {
                                    type?: string;
                                };
                            };
                        };
                    };
                    const providerType = runtimeSettings?.agent?.listen?.provider?.type;
                    setListenProvider(providerType === 'deepgram' ? 'deepgram' : 'browser');

                    // Enable realtime flow by default only for voice interviews.
                    setRealtimeVoice((payload.mode || 'TEXT') === 'VOICE');
                    return;
                }

                if (payload.type === 'question') {
                    setQuestion(payload.question);
                    setQuestionNumber(payload.questionNumber);
                    setTotalQuestions(payload.totalQuestions);
                    setMessages((prev) => [...prev, { role: 'assistant', content: payload.question }]);
                    return;
                }

                if (payload.type === 'transcript_ack') {
                    const { transcript } = payload;
                    if (transcript) {
                        setLiveTranscript(transcript);
                        setMessages((prev) => [...prev, { role: 'candidate', content: transcript }]);
                        // Clear live transcript after it's added to history
                        setTimeout(() => setLiveTranscript(''), 2000);
                    }
                    hasPendingDeepgramUtteranceRef.current = false;
                    if (deepgramResponseTimeoutRef.current) {
                        clearTimeout(deepgramResponseTimeoutRef.current);
                        deepgramResponseTimeoutRef.current = null;
                    }
                    setVoiceHint('Transcription reçue, génération de la réponse...');
                    return;
                }

                if (payload.type === 'no_speech') {
                    hasPendingDeepgramUtteranceRef.current = false;
                    if (deepgramResponseTimeoutRef.current) {
                        clearTimeout(deepgramResponseTimeoutRef.current);
                        deepgramResponseTimeoutRef.current = null;
                    }
                    setError('');
                    setVoiceHint(payload.message || 'Aucune voix détectée, on continue l’écoute.');

                    if (statusRef.current === 'connected' && modeRef.current === 'VOICE' && realtimeVoiceRef.current && !isMuted) {
                        setTimeout(() => {
                            void startDeepgramCapture('auto');
                        }, 350);
                    }
                    return;
                }

                if (payload.type === 'completed') {
                    setStatus('completed');
                    setReport(payload.report || null);
                    if (payload.synthesis) {
                        setFeedbackSynthesis(payload.synthesis);
                    }
                    setMessages((prev) => [...prev, { role: 'assistant', content: payload.message }]);
                    return;
                }

                if (payload.type === 'error') {
                    const message = payload.message || 'Une erreur est survenue pendant l\'interview.';
                    const recoverableVoiceMiss = /réponse vide|transcription vide|aucune transcription/i.test(message.toLowerCase());

                    if (!recoverableVoiceMiss) {
                        setStatus('error');
                    }
                    setError(message);
                    if (!recoverableVoiceMiss) {
                        setQuestion(message);
                    }
                    hasPendingDeepgramUtteranceRef.current = false;
                    if (deepgramResponseTimeoutRef.current) {
                        clearTimeout(deepgramResponseTimeoutRef.current);
                        deepgramResponseTimeoutRef.current = null;
                    }
                    if (recoverableVoiceMiss) {
                        setVoiceHint('Silence détecté, réessayez en parlant un peu plus près du micro.');
                    }
                }
            } catch {
                setStatus('error');
                setError('Réponse invalide reçue du serveur.');
            }
        };

        socket.onerror = () => {
            setStatus('error');
            setError('Connexion websocket interrompue.');
            setQuestion('Connexion échouée. Vérifiez le lien d\'interview et réessayez.');
        };

        socket.onclose = () => {
            if (connectTimeoutRef.current) {
                clearTimeout(connectTimeoutRef.current);
                connectTimeoutRef.current = null;
            }
            if (deepgramStopTimeoutRef.current) {
                clearTimeout(deepgramStopTimeoutRef.current);
                deepgramStopTimeoutRef.current = null;
            }
            if (deepgramResponseTimeoutRef.current) {
                clearTimeout(deepgramResponseTimeoutRef.current);
                deepgramResponseTimeoutRef.current = null;
            }
            if (deepgramVadIntervalRef.current) {
                clearInterval(deepgramVadIntervalRef.current);
                deepgramVadIntervalRef.current = null;
            }
            if (deepgramAudioContextRef.current) {
                void deepgramAudioContextRef.current.close();
                deepgramAudioContextRef.current = null;
            }
            setStatus((prev) => {
                if (prev === 'completed') return prev;
                if (prev === 'error') return prev;
                setError('La connexion a été fermée. Le lien est peut-être expiré ou invalide.');
                return 'error';
            });
            hasPendingDeepgramUtteranceRef.current = false;
            if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
                mediaRecorderRef.current.stop();
            }
            if (mediaStreamRef.current) {
                mediaStreamRef.current.getTracks().forEach((track) => track.stop());
                mediaStreamRef.current = null;
            }
        };

        return () => {
            if (connectTimeoutRef.current) {
                clearTimeout(connectTimeoutRef.current);
            }
            if (deepgramStopTimeoutRef.current) {
                clearTimeout(deepgramStopTimeoutRef.current);
            }
            if (deepgramResponseTimeoutRef.current) {
                clearTimeout(deepgramResponseTimeoutRef.current);
            }
            if (deepgramVadIntervalRef.current) {
                clearInterval(deepgramVadIntervalRef.current);
            }
            if (deepgramAudioContextRef.current) {
                void deepgramAudioContextRef.current.close();
            }
            if (speechTimeoutRef.current) {
                clearTimeout(speechTimeoutRef.current);
            }
            if (pingIntervalRef.current) {
                clearInterval(pingIntervalRef.current);
            }
            if (recognitionRef.current) {
                recognitionRef.current.stop();
            }
            if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
                mediaRecorderRef.current.stop();
            }
            if (mediaStreamRef.current) {
                mediaStreamRef.current.getTracks().forEach((track) => track.stop());
                mediaStreamRef.current = null;
            }
            hasPendingDeepgramUtteranceRef.current = false;
            if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
                window.speechSynthesis.cancel();
            }
            if (socketRef.current) {
                socketRef.current.close();
            }
        };
    }, [token]);

    const sendTranscriptRealtime = (transcript: string) => {
        if (!transcript.trim() || !socketRef.current || socketRef.current.readyState !== WebSocket.OPEN) return;

        setIsSending(true);
        sendInterviewTranscript(socketRef.current, transcript.trim());
        setMessages((prev) => [...prev, { role: 'candidate', content: transcript.trim() }]);

        setTimeout(() => setIsSending(false), 200);
    };

    const getPreferredSpeechVoice = () => {
        if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
            return null;
        }

        const voices = window.speechSynthesis.getVoices();
        if (!voices.length) {
            return null;
        }

        const targetLang = languageRef.current === 'fr' ? 'fr' : 'en';
        const exactLang = languageRef.current === 'fr' ? 'fr-fr' : 'en-us';

        const exactMatch = voices.find((voice) => voice.lang.toLowerCase() === exactLang);
        if (exactMatch) return exactMatch;

        const primaryMatch = voices.find((voice) => voice.lang.toLowerCase().startsWith(targetLang));
        if (primaryMatch) return primaryMatch;

        const defaultVoice = voices.find((voice) => voice.default);
        return defaultVoice || voices[0] || null;
    };

    const unlockSpeechSynthesis = () => {
        if (typeof window === 'undefined' || !('speechSynthesis' in window) || hasUnlockedSpeechRef.current) {
            return;
        }

        const synth = window.speechSynthesis;
        try {
            const probe = new SpeechSynthesisUtterance(' ');
            probe.volume = 0;
            probe.rate = 1;
            probe.pitch = 1;
            synth.speak(probe);
            synth.cancel();
            hasUnlockedSpeechRef.current = true;
        } catch {
            // Keep silent: we retry on next interaction.
        }
    };

    const arrayBufferToBase64 = (buffer: ArrayBuffer) => {
        let binary = '';
        const bytes = new Uint8Array(buffer);
        const chunkSize = 0x8000;
        for (let i = 0; i < bytes.length; i += chunkSize) {
            binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
        }
        return btoa(binary);
    };

    const stopDeepgramCapture = () => {
        if (deepgramVadIntervalRef.current) {
            clearInterval(deepgramVadIntervalRef.current);
            deepgramVadIntervalRef.current = null;
        }

        if (deepgramAudioContextRef.current) {
            void deepgramAudioContextRef.current.close();
            deepgramAudioContextRef.current = null;
        }

        deepgramAnalyserRef.current = null;
        deepgramVadBufferRef.current = null;

        if (deepgramStopTimeoutRef.current) {
            clearTimeout(deepgramStopTimeoutRef.current);
            deepgramStopTimeoutRef.current = null;
        }

        const recorder = mediaRecorderRef.current;
        if (recorder && recorder.state !== 'inactive') {
            recorder.stop();
        }
    };

    const startDeepgramCapture = async (source: 'auto' | 'manual' = 'manual') => {
        if (typeof window === 'undefined') {
            setError('La capture vocale n\'est pas disponible dans cet environnement.');
            return;
        }

        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
            setError('Le navigateur ne permet pas l\'accès au microphone.');
            return;
        }

        if (isRecording || hasPendingDeepgramUtteranceRef.current) {
            return;
        }

        if (isMuted) {
            setError('Le micro est coupé. Réactivez le micro pour parler.');
            return;
        }

        try {
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            mediaStreamRef.current = stream;
            stream.getAudioTracks().forEach((track) => {
                track.enabled = !isMuted;
            });

            const mimeCandidates = ['audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus'];
            const mimeType = mimeCandidates.find((candidate) => {
                return typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(candidate);
            }) || '';

            const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
            deepgramBlobTypeRef.current = mimeType || 'audio/webm';
            mediaRecorderRef.current = recorder;

            const chunks: BlobPart[] = [];

            recorder.onstart = () => {
                setIsRecording(true);
                setError('');
                setVoiceHint('Je vous écoute...');
            };

            recorder.ondataavailable = (event) => {
                if (event.data && event.data.size > 0) {
                    chunks.push(event.data);
                }
            };

            recorder.onstop = async () => {
                setIsRecording(false);

                if (mediaStreamRef.current) {
                    mediaStreamRef.current.getTracks().forEach((track) => track.stop());
                    mediaStreamRef.current = null;
                }

                const audioBlob = new Blob(chunks, { type: deepgramBlobTypeRef.current });
                if (audioBlob.size < 400 || !deepgramSpeechDetectedRef.current) {
                    hasPendingDeepgramUtteranceRef.current = false;
                    if (source === 'manual') {
                        setVoiceHint('Aucune voix détectée. Parlez plus près du micro puis réessayez.');
                    }
                    return;
                }

                const arrayBuffer = await audioBlob.arrayBuffer();
                const audioBase64 = arrayBufferToBase64(arrayBuffer);

                if (!socketRef.current || socketRef.current.readyState !== WebSocket.OPEN) {
                    hasPendingDeepgramUtteranceRef.current = false;
                    return;
                }

                setIsSending(true);
                setVoiceHint('Envoi audio vers Deepgram...');
                sendInterviewAudio(socketRef.current, audioBase64, audioBlob.type || deepgramBlobTypeRef.current);
                setTimeout(() => setIsSending(false), 200);

                if (deepgramResponseTimeoutRef.current) {
                    clearTimeout(deepgramResponseTimeoutRef.current);
                }

                deepgramResponseTimeoutRef.current = setTimeout(() => {
                    if (!hasPendingDeepgramUtteranceRef.current) {
                        return;
                    }

                    hasPendingDeepgramUtteranceRef.current = false;
                    setVoiceHint('Réponse lente, reprise de l\'écoute...');

                    if (statusRef.current === 'connected' && modeRef.current === 'VOICE' && realtimeVoiceRef.current && !isMuted) {
                        void startDeepgramCapture('auto');
                    }
                }, 9000);
            };

            recorder.onerror = () => {
                setIsRecording(false);
                hasPendingDeepgramUtteranceRef.current = false;
                setError('La capture audio Deepgram a échoué. Utilisez le mode texte ou réessayez.');
            };

            hasPendingDeepgramUtteranceRef.current = true;
            recorder.start();

            deepgramSpeechDetectedRef.current = false;
            deepgramCaptureStartedAtRef.current = Date.now();
            deepgramFirstVoiceActivityAtRef.current = 0;
            deepgramLastVoiceActivityAtRef.current = deepgramCaptureStartedAtRef.current;

            const AudioContextCtor = window.AudioContext || window.webkitAudioContext;
            if (AudioContextCtor) {
                const audioContext = new AudioContextCtor();
                deepgramAudioContextRef.current = audioContext;

                const analyser = audioContext.createAnalyser();
                analyser.fftSize = 1024;
                analyser.smoothingTimeConstant = 0.2;
                deepgramAnalyserRef.current = analyser;

                const sourceNode = audioContext.createMediaStreamSource(stream);
                sourceNode.connect(analyser);

                const buffer = new Uint8Array(new ArrayBuffer(analyser.fftSize));
                deepgramVadBufferRef.current = buffer;

                const silenceStopMs = source === 'auto' ? 2200 : 2600;
                const maxCaptureMs = source === 'auto' ? 18000 : 22000;
                const noSpeechTimeoutMs = 7000;
                const minSpeechWindowMs = source === 'auto' ? 2400 : 3000;

                deepgramVadIntervalRef.current = setInterval(() => {
                    if (!deepgramAnalyserRef.current || !deepgramVadBufferRef.current) {
                        return;
                    }

                    if (!mediaRecorderRef.current || mediaRecorderRef.current.state === 'inactive') {
                        return;
                    }

                    deepgramAnalyserRef.current.getByteTimeDomainData(deepgramVadBufferRef.current);

                    let sumSquares = 0;
                    for (let i = 0; i < deepgramVadBufferRef.current.length; i += 1) {
                        const sample = (deepgramVadBufferRef.current[i] - 128) / 128;
                        sumSquares += sample * sample;
                    }

                    const rms = Math.sqrt(sumSquares / deepgramVadBufferRef.current.length);
                    const now = Date.now();

                    if (rms > 0.015) {
                        if (!deepgramSpeechDetectedRef.current) {
                            deepgramFirstVoiceActivityAtRef.current = now;
                        }
                        deepgramSpeechDetectedRef.current = true;
                        deepgramLastVoiceActivityAtRef.current = now;
                    }

                    if (!deepgramSpeechDetectedRef.current && now - deepgramCaptureStartedAtRef.current > noSpeechTimeoutMs) {
                        stopDeepgramCapture();
                        return;
                    }

                    if (
                        deepgramSpeechDetectedRef.current
                        && deepgramFirstVoiceActivityAtRef.current > 0
                        && now - deepgramFirstVoiceActivityAtRef.current > minSpeechWindowMs
                        && now - deepgramLastVoiceActivityAtRef.current > silenceStopMs
                    ) {
                        stopDeepgramCapture();
                        return;
                    }

                    if (now - deepgramCaptureStartedAtRef.current > maxCaptureMs) {
                        stopDeepgramCapture();
                    }
                }, 120);
            }

            if (source === 'auto') {
                deepgramStopTimeoutRef.current = setTimeout(() => {
                    stopDeepgramCapture();
                }, 18000);
            }
        } catch {
            if (mediaStreamRef.current) {
                mediaStreamRef.current.getTracks().forEach((track) => track.stop());
                mediaStreamRef.current = null;
            }
            hasPendingDeepgramUtteranceRef.current = false;
            setIsRecording(false);
            setError('Accès au micro refusé. Autorisez le microphone dans le navigateur, puis réessayez.');
        }
    };

    const startVoiceCapture = async (source: 'auto' | 'manual' = 'manual') => {
        if (typeof window === 'undefined') {
            setError('La capture vocale n\'est pas disponible dans cet environnement.');
            return;
        }

        if (!window.isSecureContext) {
            setError('Le micro nécessite un contexte sécurisé (localhost ou HTTPS).');
            return;
        }

        if (isRecording) {
            return;
        }

        if (isMuted) {
            setError('Le micro est coupé. Réactivez le micro pour parler.');
            return;
        }

        const SpeechRecognitionCtor: SpeechRecognitionConstructor | undefined = typeof window !== 'undefined'
            ? window.SpeechRecognition || window.webkitSpeechRecognition
            : undefined;

        if (!SpeechRecognitionCtor) {
            setError('La reconnaissance vocale du navigateur n\'est pas disponible.');
            return;
        }

        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
            setError('Le navigateur ne permet pas l\'accès au microphone.');
            return;
        }

        try {
            const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
            stream.getTracks().forEach((track) => track.stop());
        } catch {
            setIsRecording(false);
            setError('Accès au micro refusé. Autorisez le microphone dans le navigateur, puis réessayez.');
            return;
        }

        const recognition = new SpeechRecognitionCtor();
        recognition.lang = languageRef.current === 'fr' ? 'fr-FR' : 'en-US';
        recognition.interimResults = false;
        recognition.continuous = false;
        recognition.maxAlternatives = 1;

        recognition.onstart = () => {
            setIsRecording(true);
            setError('');
        };

        recognition.onresult = (event: SpeechRecognitionResultEventLike) => {
            const transcript = event.results?.[0]?.[0]?.transcript || '';
            sendTranscriptRealtime(transcript);
        };

        recognition.onerror = (event: SpeechRecognitionErrorEventLike) => {
            const reason = event.error;

            if (reason === 'aborted') {
                setIsRecording(false);
                return;
            }

            if (reason === 'not-allowed' || reason === 'service-not-allowed') {
                setError('Le micro est bloqué. Autorisez le microphone dans le navigateur puis cliquez sur "Dicter au micro".');
            } else if (reason === 'audio-capture') {
                setError('Aucun micro détecté. Vérifiez votre périphérique audio.');
            } else if (reason === 'no-speech') {
                setError(source === 'manual' ? 'Aucune voix détectée. Réessayez ou répondez par texte.' : '');
            } else {
                setError('La capture vocale a échoué. Vous pouvez répondre par texte.');
            }

            setIsRecording(false);
        };

        recognition.onend = () => {
            setIsRecording(false);
        };

        recognitionRef.current = recognition;

        try {
            recognition.start();
        } catch {
            setIsRecording(false);
            setError('Impossible de démarrer le micro. Réessayez ou répondez par texte.');
        }
    };

    const speakAssistantQuestion = (text: string) => {
        if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
            setVoiceHint('Synthèse vocale indisponible dans ce navigateur.');
            return;
        }

        const synth = window.speechSynthesis;
        const preferredVoice = getPreferredSpeechVoice();

        synth.cancel();
        if (synth.paused) {
            synth.resume();
        }

        const utterance = new SpeechSynthesisUtterance(text);
        utterance.lang = languageRef.current === 'fr' ? 'fr-FR' : 'en-US';
        utterance.rate = 1;
        utterance.pitch = 1;
        utterance.volume = 1;
        if (preferredVoice) {
            utterance.voice = preferredVoice;
        }

        utterance.onstart = () => {
            setIsSpeaking(true);
            lastSpokenQuestionRef.current = text;
        };
        utterance.onend = () => {
            setIsSpeaking(false);

            if (statusRef.current === 'connected' && modeRef.current === 'VOICE' && realtimeVoiceRef.current) {
                if (speechTimeoutRef.current) {
                    clearTimeout(speechTimeoutRef.current);
                }

                // Small delay to avoid clipping first spoken word.
                speechTimeoutRef.current = setTimeout(() => {
                    if (canUseDeepgramVoice) {
                        void startDeepgramCapture('auto');
                    } else {
                        void startVoiceCapture('auto');
                    }
                }, 250);
            }
        };

        utterance.onerror = (event: BrowserSpeechSynthesisErrorEvent) => {
            setIsSpeaking(false);
            lastSpokenQuestionRef.current = '';
            const reason = event.error || 'unknown';
            setVoiceHint(`Lecture vocale impossible (${reason}). Vérifiez le son de l'onglet.`);

            // Keep conversation alive even if TTS fails.
            if (statusRef.current === 'connected' && modeRef.current === 'VOICE' && realtimeVoiceRef.current) {
                if (speechTimeoutRef.current) {
                    clearTimeout(speechTimeoutRef.current);
                }
                speechTimeoutRef.current = setTimeout(() => {
                    if (canUseDeepgramVoice) {
                        void startDeepgramCapture('auto');
                    } else {
                        void startVoiceCapture('auto');
                    }
                }, 250);
            }
        };

        // Let speechSynthesis settle after cancel() before speaking again.
        setTimeout(() => {
            try {
                synth.speak(utterance);
            } catch {
                setIsSpeaking(false);
                setVoiceHint('Impossible de lancer la voix IA. Vérifiez les permissions audio du navigateur.');
            }
        }, 40);
    };

    const toggleVoiceInput = () => {
        unlockSpeechSynthesis();

        if (canUseDeepgramVoice) {
            if (isRecording) {
                stopDeepgramCapture();
                return;
            }

            void startDeepgramCapture('manual');
            return;
        }

        if (isRecording && recognitionRef.current) {
            recognitionRef.current.stop();
            setIsRecording(false);
            return;
        }

        void startVoiceCapture('manual');
    };

    const toggleMicMute = () => {
        unlockSpeechSynthesis();

        setIsMuted((prev) => {
            const next = !prev;
            if (mediaStreamRef.current) {
                mediaStreamRef.current.getAudioTracks().forEach((track) => {
                    track.enabled = !next;
                });
            }
            if (!next) {
                setVoiceHint('Micro actif. Vous pouvez parler.');
            }
            return next;
        });
    };

    useEffect(() => {
        if (!voiceHint) return;
        const timer = setTimeout(() => setVoiceHint(''), 2600);
        return () => clearTimeout(timer);
    }, [voiceHint]);

    useEffect(() => {
        if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;

        const synth = window.speechSynthesis;
        const loadVoices = () => {
            // Trigger voice list initialization on some browsers.
            synth.getVoices();
        };

        loadVoices();
        synth.addEventListener('voiceschanged', loadVoices);

        return () => {
            synth.removeEventListener('voiceschanged', loadVoices);
        };
    }, []);

    useEffect(() => {
        if (typeof window === 'undefined') return;

        const onFirstGesture = () => {
            unlockSpeechSynthesis();

            if (
                question
                && statusRef.current === 'connected'
                && modeRef.current === 'VOICE'
                && realtimeVoiceRef.current
                && question !== lastSpokenQuestionRef.current
            ) {
                speakAssistantQuestion(question);
            }
        };

        window.addEventListener('pointerdown', onFirstGesture, { passive: true });
        window.addEventListener('keydown', onFirstGesture);

        return () => {
            window.removeEventListener('pointerdown', onFirstGesture);
            window.removeEventListener('keydown', onFirstGesture);
        };
    }, [question]);

    useEffect(() => {
        if (!question) return;
        if (status !== 'connected' || mode !== 'VOICE' || !realtimeVoice) return;
        if (question === lastSpokenQuestionRef.current) return;

        speakAssistantQuestion(question);
    }, [question, status, mode, realtimeVoice]);

    useEffect(() => {
        if (status !== 'connected' || mode !== 'VOICE') return;

        if (!realtimeVoice) {
            stopDeepgramCapture();
            if (recognitionRef.current) {
                recognitionRef.current.stop();
            }
            setVoiceHint('Voix désactivée. Réactivez pour reprendre en temps réel.');
            return;
        }

        if (isMuted || isRecording || isSpeaking || hasPendingDeepgramUtteranceRef.current) return;

        setVoiceHint('Voix active. Je vous écoute...');
        if (canUseDeepgramVoice) {
            void startDeepgramCapture('auto');
        } else {
            void startVoiceCapture('auto');
        }
    }, [status, mode, realtimeVoice, isMuted, isRecording, isSpeaking, canUseDeepgramVoice]);

    const endInterview = () => {
        setError('');
        setStatus('completed');
        setQuestion('Entretien terminé par l\'utilisateur. Merci pour votre temps.');
        setMessages((prev) => [...prev, {
            role: 'assistant',
            content: 'Session clôturée. Vous pouvez fermer cette page.',
        }]);

        if (recognitionRef.current) {
            recognitionRef.current.stop();
        }

        stopDeepgramCapture();

        if (mediaStreamRef.current) {
            mediaStreamRef.current.getTracks().forEach((track) => track.stop());
            mediaStreamRef.current = null;
        }

        if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
            window.speechSynthesis.cancel();
        }

        if (socketRef.current && socketRef.current.readyState === WebSocket.OPEN) {
            socketRef.current.close(1000, 'interview_ended_by_user');
        }
    };

    return (
        <div className="min-h-screen relative overflow-hidden bg-linear-to-br from-primary/10 via-white to-secondary/10 py-6 md:py-8 px-4 md:px-6 animate-fade-in pb-36">
            <audio className="hidden" aria-hidden="true" />

            {showPreparation && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-white/80 backdrop-blur-md animate-fade-in">
                    <Card className="max-w-xl w-full p-8 border-none shadow-brand-xl text-center space-y-6">
                        <div className="w-20 h-20 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-4 animate-bounce-slow">
                            <Headphones className="w-10 h-10 text-primary" />
                        </div>
                        <h2 className="text-3xl font-extrabold text-gray-900">Préparation de l&apos;entretien</h2>
                        <div className="space-y-4 text-gray-600 text-[15px]">
                            <p className="flex items-center justify-center gap-3">
                                <Zap className="w-5 h-5 text-secondary flex-shrink-0" />
                                Utilisez un <strong>casque ou un kit mains-libres</strong> pour une meilleure clarté.
                            </p>
                            <p className="flex items-center justify-center gap-3">
                                <Mic className="w-5 h-5 text-secondary flex-shrink-0" />
                                Placez-vous dans un endroit <strong>calme</strong> sans bruit ambiant.
                            </p>
                            <p className="flex items-center justify-center gap-3">
                                <Bot className="w-5 h-5 text-secondary flex-shrink-0" />
                                L&apos;IA écoute et transcrit vos paroles en temps réel sur l&apos;écran.
                            </p>
                        </div>
                        <Button
                            size="lg"
                            className="w-full h-14 text-lg font-bold shadow-brand"
                            onClick={() => setShowPreparation(false)}
                        >
                            Je suis prêt, commencer
                        </Button>
                    </Card>
                </div>
            )}

            <div className="pointer-events-none absolute inset-0">
                <div
                    className={`absolute -top-28 -left-20 h-72 w-72 rounded-full bg-primary/20 blur-3xl transition-all duration-500 ${isSpeaking ? 'opacity-70 scale-125 animate-pulse' : isRecording ? 'opacity-55 scale-110' : 'opacity-30 scale-100'}`}
                />
                <div
                    className={`absolute -bottom-24 -right-16 h-80 w-80 rounded-full bg-secondary/20 blur-3xl transition-all duration-500 ${isSpeaking ? 'opacity-75 scale-125 animate-pulse' : isRecording ? 'opacity-60 scale-110' : 'opacity-30 scale-100'}`}
                />
                <div
                    className={`absolute top-1/3 left-1/2 h-56 w-56 -translate-x-1/2 rounded-full bg-cyan-300/20 blur-3xl transition-all duration-500 ${isSpeaking || isRecording ? 'opacity-60 scale-110' : 'opacity-20 scale-100'}`}
                />
            </div>

            <div className="relative max-w-6xl mx-auto grid gap-6 lg:grid-cols-[1.3fr_0.7fr]">
                <div className="space-y-6">
                    <Card className="p-5 md:p-6 border border-primary/10 shadow-brand-lg">
                        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
                            <div>
                                <p className="text-xs font-semibold tracking-wider uppercase text-primary">Entretien vocal IA</p>
                                <h1 className="text-2xl md:text-3xl font-extrabold text-gray-900">Session en direct</h1>
                                <p className="text-sm text-gray-600 mt-1">Une question à la fois, interaction fluide</p>
                            </div>

                            <div className="text-right">
                                <p className="text-xs uppercase tracking-wider text-gray-500">Candidat</p>
                                <p className="font-extrabold text-gray-900 text-lg">{interviewContext.candidateName}</p>
                                <p className="text-sm font-semibold text-primary">{interviewContext.jobTitle}</p>
                            </div>
                        </div>

                        <div className="mt-4 flex flex-wrap items-center gap-2">
                            <Badge variant={status === 'connected' ? 'success' : status === 'completed' ? 'info' : 'warning'}>
                                {status === 'connected' ? 'Connecté' : status === 'completed' ? 'Terminé' : status === 'error' ? 'Erreur' : 'Connexion'}
                            </Badge>
                            <Badge variant="info">Mode: {mode}</Badge>
                            <Badge variant="default">Langue: {language.toUpperCase()}</Badge>
                            <Badge variant={voiceAvailable ? 'success' : 'warning'}>
                                {voiceAvailable ? 'Voix disponible' : 'Voix non configurée'}
                            </Badge>
                            <Badge variant={listenProvider === 'deepgram' ? 'success' : 'warning'}>
                                {listenProvider === 'deepgram' ? 'Deepgram' : 'Speech browser'}
                            </Badge>
                            {isSpeaking && <Badge variant="info">IA parle...</Badge>}
                            {status === 'connected' ? <Wifi className="w-4 h-4 text-green-600" /> : <WifiOff className="w-4 h-4 text-amber-600" />}
                        </div>

                        <div className="mt-4">
                            <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
                                <div className="h-full bg-gradient-primary transition-all" style={{ width: `${progress}%` }} />
                            </div>
                            <p className="text-xs text-gray-500 mt-2">Progression: {questionNumber}/{totalQuestions || '?'}</p>
                        </div>
                    </Card>

                    {error && (
                        <Card className="p-4 border border-red-200 bg-red-50 text-red-700 flex items-start gap-3">
                            <AlertCircle className="w-5 h-5 mt-0.5" />
                            <p className="font-semibold">{error}</p>
                        </Card>
                    )}

                    <Card className="p-6 border border-gray-100 shadow-brand">
                        <div className="flex items-center gap-3 mb-3">
                            <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
                                <Bot className="w-5 h-5 text-primary" />
                            </div>
                            <div>
                                <p className="font-bold text-gray-900">Question en cours</p>
                                <p className="text-xs text-gray-500">Contextualisée CV + poste</p>
                            </div>
                        </div>
                        <p className="text-gray-800 leading-relaxed text-[15px]">{question}</p>
                        
                        {liveTranscript && (
                            <div className="mt-4 p-4 rounded-xl border border-secondary/20 bg-secondary/5 animate-pulse">
                                <p className="text-[11px] font-bold text-secondary uppercase mb-1 flex items-center gap-2">
                                    <Mic className="w-3 h-3" /> Ce que je comprends...
                                </p>
                                <p className="text-gray-700 italic text-sm">{liveTranscript}</p>
                            </div>
                        )}
                    </Card>

                    <Card className="p-6 border border-gray-100 shadow-brand-lg">
                        <div className="flex items-center justify-between mb-5">
                            <div>
                                <p className="font-extrabold text-gray-900">Visualiseur vocal</p>
                                <p className="text-xs text-gray-500">Réagit quand vous parlez ou quand l&apos;IA répond</p>
                            </div>
                            <Volume2 className={`w-5 h-5 ${isSpeaking || isRecording ? 'text-primary' : 'text-gray-300'}`} />
                        </div>

                        <div className="h-36 rounded-2xl border border-primary/10 bg-linear-to-r from-primary/5 via-white to-secondary/5 px-4 py-5 flex items-end justify-center gap-1 overflow-hidden">
                            {waveLevels.map((level, index) => (
                                <span
                                    key={`wave-${index}`}
                                    className={`w-1.5 rounded-full transition-all duration-150 ${isSpeaking ? 'bg-primary' : isRecording ? 'bg-secondary' : 'bg-gray-300'}`}
                                    style={{
                                        height: `${Math.max(8, Math.min(70, level))}%`,
                                        opacity: isSpeaking || isRecording ? 1 : 0.6,
                                    }}
                                />
                            ))}
                        </div>
                    </Card>

                    <Card className="p-5 border border-gray-100 shadow-brand">
                        <p className="text-sm font-semibold text-gray-700">Mode conversation vocale</p>
                        <p className="text-xs text-gray-500 mt-1">
                            Parlez naturellement après la question. Deepgram capture votre voix et l&apos;IA répond en continu.
                        </p>
                        {voiceHint && (
                            <p className="text-xs text-primary mt-2 font-semibold">{voiceHint}</p>
                        )}
                    </Card>

                    <Card className="p-6 border border-gray-100 shadow-brand">
                        <h2 className="font-bold text-gray-900 mb-4">Historique court</h2>
                        <div className="space-y-3 max-h-80 overflow-y-auto pr-2">
                            {messages.length === 0 && (
                                <p className="text-sm text-gray-500">Les échanges s&apos;affichent ici pendant l&apos;entretien.</p>
                            )}

                            {messages.map((message, index) => (
                                <div
                                    key={`${message.role}-${index}`}
                                    className={`rounded-xl px-4 py-3 ${
                                        message.role === 'assistant'
                                            ? 'bg-primary/5 border border-primary/15'
                                            : 'bg-secondary/5 border border-secondary/15'
                                    }`}
                                >
                                    <p className="text-xs font-bold mb-1 text-gray-500">
                                        {message.role === 'assistant' ? 'Intervieweur IA' : 'Candidat'}
                                    </p>
                                    <p className="text-sm text-gray-800 whitespace-pre-wrap">{message.content}</p>
                                </div>
                            ))}
                        </div>
                    </Card>

                    {status === 'completed' && (
                        <Card className="p-8 border border-green-200 bg-linear-to-br from-green-50 to-emerald-50/20 shadow-brand-xl animate-scale-in">
                            <div className="flex items-center gap-4 mb-6">
                                <div className="p-3 bg-green-500 text-white rounded-2xl shadow-lg animate-pulse">
                                    <Sparkles className="w-8 h-8" />
                                </div>
                                <div>
                                    <h2 className="text-2xl font-black text-green-900 leading-tight">Entretien terminé</h2>
                                    <p className="text-green-700 font-semibold italic text-sm mt-1">Vous recevrez bientôt un retour officiel du recruteur.</p>
                                </div>
                            </div>

                            {feedbackSynthesis && (
                                <div className="space-y-6">
                                    <div className="p-5 bg-white/80 border border-green-100 rounded-2xl shadow-sm">
                                        <h3 className="font-bold text-gray-900 mb-2 flex items-center gap-2">
                                            <Bot className="w-4 h-4 text-primary" /> Résumé de la session
                                        </h3>
                                        <p className="text-gray-700 text-sm leading-relaxed">{feedbackSynthesis.summary}</p>
                                    </div>

                                    <div className="grid md:grid-cols-2 gap-4">
                                        <div className="p-5 bg-white/80 border border-green-100 rounded-2xl shadow-sm">
                                            <h3 className="font-bold text-gray-900 mb-3 flex items-center gap-2 text-sm uppercase tracking-wider">
                                                <div className="w-2 h-2 rounded-full bg-green-500" /> Vos Points Forts
                                            </h3>
                                            <ul className="space-y-2">
                                                {feedbackSynthesis.strengths.slice(0, 4).map((s, i) => (
                                                    <li key={i} className="text-gray-700 text-sm flex items-start gap-2">
                                                        <span className="text-green-500 mt-0.5 font-bold">✓</span> {s}
                                                    </li>
                                                ))}
                                            </ul>
                                        </div>
                                        <div className="p-5 bg-white/80 border border-amber-100 rounded-2xl shadow-sm">
                                            <h3 className="font-bold text-gray-900 mb-3 flex items-center gap-2 text-sm uppercase tracking-wider">
                                                <div className="w-2 h-2 rounded-full bg-amber-500" /> Axes d&apos;amélioration
                                            </h3>
                                            <ul className="space-y-2">
                                                {feedbackSynthesis.weaknesses.slice(0, 4).map((w, i) => (
                                                    <li key={i} className="text-gray-700 text-sm flex items-start gap-2">
                                                        <span className="text-amber-500 mt-0.5 font-bold">!</span> {w}
                                                    </li>
                                                ))}
                                            </ul>
                                        </div>
                                    </div>

                                    <div className="bg-primary/5 border border-primary/10 rounded-2xl p-4 text-center">
                                        <p className="text-xs font-bold text-primary uppercase tracking-widest mb-1">Recommandation IA initiale</p>
                                        <p className="font-black text-primary text-lg">{feedbackSynthesis.recommendation}</p>
                                    </div>

                                    <Button 
                                        variant="outline" 
                                        className="w-full h-12 rounded-xl border-gray-200 font-bold"
                                        onClick={() => {
                                            if (typeof window !== 'undefined') {
                                                window.close();
                                                setTimeout(() => {
                                                    alert("Veuillez fermer manuellement cet onglet pour quitter l'entretien.");
                                                }, 500);
                                            }
                                        }}
                                    >
                                        Quitter l'entretien
                                    </Button>
                                </div>
                            )}

                            {report && !feedbackSynthesis && (
                                <pre className="text-xs text-green-900 bg-white/80 border border-green-100 rounded-lg p-3 overflow-x-auto mt-4">
                                    {JSON.stringify(report, null, 2)}
                                </pre>
                            )}
                        </Card>
                    )}
                </div>

                <div className="space-y-6">
                    <Card className="p-5 border border-gray-100 shadow-brand sticky top-6">
                        <div className="flex items-center gap-2 mb-3">
                            <BriefcaseBusiness className="w-5 h-5 text-primary" />
                            <h2 className="font-extrabold text-gray-900">Contexte du poste</h2>
                        </div>

                        <div className="space-y-3">
                            <div className="rounded-xl bg-primary/5 border border-primary/10 p-3">
                                <p className="text-xs text-gray-500 uppercase tracking-wide">Poste</p>
                                <p className="font-bold text-gray-900">{interviewContext.jobTitle}</p>
                                {interviewContext.jobDepartment && (
                                    <p className="text-xs text-primary mt-1">{interviewContext.jobDepartment}</p>
                                )}
                            </div>

                            <div className="rounded-xl bg-gray-50 border border-gray-100 p-3">
                                <p className="text-xs text-gray-500 uppercase tracking-wide mb-2">Focus CV</p>
                                <p className="text-sm font-semibold text-gray-800">Compétence repère: {interviewContext.topSkill}</p>
                                <div className="mt-2 flex flex-wrap gap-2">
                                    {interviewContext.cvHighlights.slice(0, 5).map((skill) => (
                                        <span key={`cv-${skill}`} className="px-2 py-1 rounded-full bg-white border border-gray-200 text-xs font-medium text-gray-700">
                                            {skill}
                                        </span>
                                    ))}
                                </div>
                            </div>

                            {jobSummaryBullets.length > 0 && (
                                <div className="rounded-xl bg-secondary/5 border border-secondary/10 p-3">
                                    <p className="text-xs text-gray-500 uppercase tracking-wide mb-2">Résumé du poste</p>
                                    <ul className="space-y-2 text-sm text-gray-700 list-disc pl-4">
                                        {jobSummaryBullets.map((item, index) => (
                                            <li key={`job-${index}`}>{item}</li>
                                        ))}
                                    </ul>
                                </div>
                            )}

                            {interviewContext.requiredSkills.length > 0 && (
                                <div>
                                    <p className="text-xs text-gray-500 uppercase tracking-wide mb-2">Compétences requises</p>
                                    <div className="flex flex-wrap gap-2">
                                        {interviewContext.requiredSkills.slice(0, 6).map((skill) => (
                                            <span key={`required-${skill}`} className="px-2 py-1 rounded-full bg-primary/10 text-primary text-xs font-semibold">
                                                {skill}
                                            </span>
                                        ))}
                                    </div>
                                </div>
                            )}

                            <div className="rounded-xl border border-gray-200 p-3">
                                <div className="flex items-center gap-2 text-sm text-gray-700 font-semibold">
                                    <UserRound className="w-4 h-4 text-primary" />
                                    {interviewContext.candidateName}
                                </div>
                            </div>
                        </div>
                    </Card>
                </div>
            </div>

            <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 w-[calc(100%-2rem)] max-w-3xl">
                <div className="rounded-2xl border border-gray-200 bg-white/95 backdrop-blur shadow-brand-xl p-3 md:p-4 flex flex-wrap items-center justify-center gap-2 md:gap-3">
                    <Button
                        onClick={toggleMicMute}
                        variant={isMuted ? 'danger' : 'success'}
                        disabled={status !== 'connected'}
                        className="inline-flex items-center gap-2"
                    >
                        {isMuted ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                        {isMuted ? 'Micro coupé' : 'Micro actif'}
                    </Button>

                    {mode === 'VOICE' && (
                        <Button
                            type="button"
                            variant={realtimeVoice ? 'success' : 'outline'}
                            onClick={() => setRealtimeVoice((prev) => !prev)}
                            disabled={status !== 'connected'}
                        >
                            {realtimeVoice ? 'Voix active' : 'Voix désactivée'}
                        </Button>
                    )}

                    {mode === 'VOICE' && (
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => {
                                unlockSpeechSynthesis();
                                if (question) {
                                    speakAssistantQuestion(question);
                                }
                            }}
                            disabled={status !== 'connected' || !question}
                            className="inline-flex items-center gap-2"
                        >
                            <Volume2 className="w-4 h-4" />
                            Répéter
                        </Button>
                    )}

                    <Button
                        onClick={endInterview}
                        variant="danger"
                        className="inline-flex items-center gap-2"
                    >
                        <LogOut className="w-4 h-4" />
                        Quitter
                    </Button>
                </div>
            </div>
        </div>
    );
}

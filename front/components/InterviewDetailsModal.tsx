// components/InterviewDetailsModal.tsx
import React from 'react';
import { Modal, Badge } from './UI';
import { 
    MessageSquare, CheckCircle2, XCircle, 
    Zap, Bot, User, Clock, 
    BarChart3, Sparkles, MessageCircle
} from 'lucide-react';

type InterviewHistoryItem = {
    role: 'assistant' | 'user' | string;
    content: string;
};

type InterviewCandidate = {
    firstName?: string;
    lastName?: string;
    interviewMode?: string;
    interviewLanguage?: string;
    totalScore?: number;
    interviewReport?: {
        score?: number;
        summary?: string;
        recommendation?: string;
        strengths?: string[];
        weaknesses?: string[];
        history?: InterviewHistoryItem[];
    };
};

export default function InterviewDetailsModal({
    isOpen,
    onClose,
    candidate
}: {
    isOpen: boolean;
    onClose: () => void;
    candidate: InterviewCandidate | null;
}) {
    if (!isOpen || !candidate || !candidate.interviewReport) return null;

    const { interviewReport } = candidate;
    const score = interviewReport.score || 0;
    const history = interviewReport.history || [];

    const getProgressColor = (s: number) => {
        if (s >= 80) return 'bg-green-500';
        if (s >= 60) return 'bg-amber-500';
        return 'bg-red-500';
    };

    return (
        <Modal isOpen={isOpen} onClose={onClose} title="Rapport d'Entretien IA">
            <div className="space-y-6 animate-fade-in pb-4">
                
                {/* Header Score */}
                <div className="flex flex-col md:flex-row items-center gap-6 bg-gradient-to-br from-secondary/5 to-secondary/10 p-6 rounded-2xl border border-secondary/10">
                    <div className={`flex flex-col items-center justify-center min-w-[140px] h-32 rounded-2xl shadow-inner border-2 ${score >= 80 ? 'bg-green-50 border-green-200' : score >= 60 ? 'bg-amber-50 border-amber-200' : 'bg-red-50 border-red-200'}`}>
                        <span className={`text-4xl font-black ${score >= 80 ? 'text-green-600' : score >= 60 ? 'text-amber-600' : 'text-red-600'}`}>
                            {score}%
                        </span>
                        <span className="text-xs font-bold text-gray-500 uppercase tracking-widest mt-2">Score Interview</span>
                    </div>

                    <div className="flex-1 space-y-4">
                        <div>
                            <h3 className="text-xl font-bold text-gray-900 mb-1">
                                {candidate.firstName} {candidate.lastName}
                            </h3>
                            <p className="text-sm font-semibold text-secondary flex items-center gap-2">
                                <Zap className="w-4 h-4" /> Entretien {candidate.interviewMode || 'VOICE'}
                            </p>
                        </div>

                        <div className="flex flex-wrap gap-2">
                           <Badge variant={score >= 80 ? 'success' : score >= 60 ? 'info' : 'danger'}>
                              {interviewReport.recommendation || 'Analyse en cours'}
                           </Badge>
                           <span className="inline-flex items-center gap-1 px-3 py-1 bg-white rounded-full text-xs font-bold text-gray-600 shadow-sm border border-gray-100">
                               <Clock className="w-3.5 h-3.5" />
                               Lingué: {candidate.interviewLanguage?.toUpperCase() || 'FR'}
                           </span>
                        </div>
                    </div>
                </div>

                {/* Summary */}
                <div className="bg-white p-5 rounded-2xl border border-gray-200 shadow-sm">
                    <h4 className="text-sm font-black text-gray-400 uppercase tracking-widest mb-3 flex items-center gap-2">
                        <BarChart3 className="w-4 h-4" /> Résumé de la Performance
                    </h4>
                    <p className="text-sm text-gray-700 leading-relaxed">
                        {interviewReport.summary || "Aucun résumé disponible pour cet entretien."}
                    </p>
                </div>

                {/* Strengths & Weaknesses */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="bg-green-50/50 p-5 rounded-2xl border border-green-100/50">
                        <div className="flex items-center gap-2 mb-4 text-green-700 font-bold">
                            <CheckCircle2 className="w-5 h-5" />
                            Points Forts détectés
                        </div>
                        <ul className="space-y-2">
                            {interviewReport.strengths && interviewReport.strengths.length > 0 ? (
                                interviewReport.strengths.map((s, i) => (
                                    <li key={i} className="text-sm text-gray-700 flex items-start gap-2">
                                        <span className="text-green-500 font-bold">•</span> {s}
                                    </li>
                                ))
                            ) : (
                                <li className="text-sm text-gray-500 italic">Aucun point fort spécifique listé.</li>
                            )}
                        </ul>
                    </div>

                    <div className="bg-red-50/50 p-5 rounded-2xl border border-red-100/50">
                        <div className="flex items-center gap-2 mb-4 text-red-600 font-bold">
                            <XCircle className="w-5 h-5" />
                            Axes d'amélioration
                        </div>
                        <ul className="space-y-2">
                            {interviewReport.weaknesses && interviewReport.weaknesses.length > 0 ? (
                                interviewReport.weaknesses.map((w, i) => (
                                    <li key={i} className="text-sm text-gray-700 flex items-start gap-2">
                                        <span className="text-red-400 font-bold">•</span> {w}
                                    </li>
                                ))
                            ) : (
                                <li className="text-sm text-green-600 italic">Aucune faiblesse majeure identifiée.</li>
                            )}
                        </ul>
                    </div>
                </div>

                {/* Conversation History (Transcript) */}
                <div>
                    <h4 className="text-sm font-black text-gray-400 uppercase tracking-widest mb-4 flex items-center gap-2">
                        <MessageSquare className="w-4 h-4" /> Historique de l'Échange
                    </h4>
                    
                    <div className="space-y-4 max-h-[400px] overflow-y-auto pr-2 custom-scrollbar">
                        {history.length > 0 ? (
                            history.map((msg, i) => (
                                <div 
                                    key={i} 
                                    className={`flex gap-3 ${msg.role === 'assistant' ? 'flex-row' : 'flex-row-reverse'}`}
                                >
                                    <div className={`w-8 h-8 rounded-full flex items-center justify-center flex-shrink-0 ${msg.role === 'assistant' ? 'bg-primary/10 text-primary' : 'bg-secondary/10 text-secondary'}`}>
                                        {msg.role === 'assistant' ? <Bot className="w-4 h-4" /> : <User className="w-4 h-4" />}
                                    </div>
                                    <div className={`max-w-[85%] p-3 rounded-2xl text-sm shadow-sm ${
                                        msg.role === 'assistant' 
                                            ? 'bg-white border border-gray-100 rounded-tl-none' 
                                            : 'bg-secondary/5 border border-secondary/10 rounded-tr-none text-gray-800'
                                    }`}>
                                        <p className="leading-relaxed">{msg.content}</p>
                                    </div>
                                </div>
                            ))
                        ) : (
                            <div className="text-center py-8 bg-gray-50 rounded-2xl border border-dashed border-gray-200">
                                <MessageCircle className="w-12 h-12 text-gray-300 mx-auto mb-2 opacity-50" />
                                <p className="text-sm text-gray-500 font-medium">Le transcript n'est pas encore disponible pour cet entretien.</p>
                            </div>
                        )}
                    </div>
                </div>

                {/* Weighted Total Score Hint */}
                {candidate.totalScore !== undefined && (
                    <div className="bg-primary/5 border border-primary/10 rounded-2xl p-4 flex items-center justify-between shadow-sm">
                        <div className="flex items-center gap-3">
                            <Sparkles className="w-5 h-5 text-primary" />
                            <div>
                                <p className="text-xs font-bold text-primary uppercase tracking-widest">Score Total (IA)</p>
                                <p className="text-xs text-gray-500">Pondération: 20% CV + 80% Entretien</p>
                            </div>
                        </div>
                        <div className="text-2xl font-black text-primary">
                            {candidate.totalScore}%
                        </div>
                    </div>
                )}
            </div>
        </Modal>
    );
}

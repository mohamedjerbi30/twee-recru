// components/CVAnalysisModal.tsx
import React from 'react';
import { Modal, Badge } from './UI';
import { Candidate } from '@/services/recruitmentService';
import { InternshipApplication } from '@/services/internshipService';
import { 
    BrainCircuit, CheckCircle2, XCircle, 
    AlertCircle, Target, BookOpen, 
    Briefcase, GraduationCap, AlertTriangle,
    Lightbulb, Search, Sparkles
} from 'lucide-react';

export default function CVAnalysisModal({
    isOpen,
    onClose,
    candidate
}: {
    isOpen: boolean;
    onClose: () => void;
    candidate: Candidate | InternshipApplication | null;
}) {
    if (!isOpen || !candidate || !candidate.cvAnalysis) return null;

    const { cvAnalysis } = candidate;
    const aiReport = cvAnalysis.aiReport;
    
    const scores = aiReport?.scores;
    const details = aiReport?.details;
    const identite = aiReport?.analyse_identite;
    const recommandationOffre = aiReport?.recommandation_offre;

    // Fallbacks
    const matchingScore = cvAnalysis.matchingScore || 0;
    const experienceText = details?.annees_experience_calculees || "0 an";
    const education = details?.niveau_education_trouve || cvAnalysis.education || "Non spécifié";
    
    // Skill arrays
    const detectedSkills = details?.points_forts_detectes || cvAnalysis.detectedSkills || [];
    const softSkills = details?.points_soft_skills || cvAnalysis.softSkills || [];
    const missingSkills = details?.competences_manquantes || cvAnalysis.missingSkills || [];
    const justification = details?.justification_score || cvAnalysis.justification || "";

    const getProgressColor = (score: number) => {
        if (score >= 80) return 'bg-green-500';
        if (score >= 60) return 'bg-amber-500';
        return 'bg-red-500';
    };

    return (
        <Modal isOpen={isOpen} onClose={onClose} title="Rapport d'Analyse IA">
            <div className="space-y-6 animate-fade-in pb-4">
            
                {/* Alerte Identité */}
                {identite && identite.correspondance_nom === false && (
                    <div className="bg-red-50 border-l-4 border-red-500 p-4 rounded-r-xl flex items-start gap-4 shadow-sm">
                        <AlertTriangle className="w-5 h-5 text-red-500 flex-shrink-0 mt-0.5" />
                        <div>
                            <h4 className="text-red-800 font-bold mb-1">Alerte d'identité</h4>
                            <p className="text-sm text-red-700">Le nom détecté sur le CV ("<span className="font-bold">{identite.nom_cv}</span>") ne semble pas correspondre au nom renseigné par le candidat ("<span className="font-bold">{candidate.firstName} {candidate.lastName}</span>"). Veuillez vérifier manuellement cette candidature.</p>
                        </div>
                    </div>
                )}

                {/* Score Header */}
                <div className="flex flex-col md:flex-row items-center gap-6 bg-gradient-to-br from-primary/5 to-primary/10 p-6 rounded-2xl border border-primary/10">
                    <div className={`flex flex-col items-center justify-center min-w-[140px] h-32 rounded-2xl shadow-inner border-2 ${matchingScore >= 80 ? 'bg-green-50 border-green-200' : matchingScore >= 60 ? 'bg-amber-50 border-amber-200' : 'bg-red-50 border-red-200'}`}>
                        <span className={`text-4xl font-black ${matchingScore >= 80 ? 'text-green-600' : matchingScore >= 60 ? 'text-amber-600' : 'text-red-600'}`}>
                            {matchingScore}%
                        </span>
                        <span className="text-xs font-bold text-gray-500 uppercase tracking-widest mt-2">Score Final</span>
                    </div>

                    <div className="flex-1 space-y-4">
                        <div>
                            <h3 className="text-xl font-bold text-gray-900 mb-1">
                                {candidate.firstName} {candidate.lastName}
                            </h3>
                            <p className="text-sm font-semibold text-primary">
                                {typeof candidate.jobId === 'object' && candidate.jobId ? candidate.jobId.title : 'Poste Visé'}
                            </p>
                        </div>

                        <div className="flex flex-wrap gap-2">
                           <Badge variant={matchingScore >= 80 ? 'success' : matchingScore >= 60 ? 'warning' : 'danger'}>
                              {cvAnalysis.recommendation || 'Non disponible'}
                           </Badge>
                           <span className="inline-flex items-center gap-1 px-3 py-1 bg-white rounded-full text-xs font-bold text-gray-600 shadow-sm border border-gray-100">
                               <Briefcase className="w-3.5 h-3.5" />
                               {experienceText}
                           </span>
                           <span className="inline-flex items-center gap-1 px-3 py-1 bg-white rounded-full text-xs font-bold text-gray-600 shadow-sm border border-gray-100">
                               <GraduationCap className="w-3.5 h-3.5" />
                               {education}
                           </span>
                        </div>
                    </div>
                </div>

                {/* Détail du Score (Scores section) */}
                {scores && (
                    <div>
                        <h4 className="text-sm font-black text-gray-400 uppercase tracking-widest mb-4 flex items-center gap-2">
                            <Target className="w-4 h-4" /> Analyse Dynamique des Éléments
                        </h4>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            {[
                                { label: 'Hard Skills', score: scores.hard_skills_pourcentage ?? scores.competences_requises_pourcentage, icon: <CheckCircle2 className="w-4 h-4 text-primary" /> },
                                { label: 'Soft Skills', score: scores.soft_skills_pourcentage, icon: <Lightbulb className="w-4 h-4 text-purple-500" /> },
                                { label: 'Expérience', score: scores.experience_pourcentage, icon: <Briefcase className="w-4 h-4 text-blue-500" /> },
                                { label: 'Éducation', score: scores.education_pourcentage, icon: <GraduationCap className="w-4 h-4 text-amber-500" /> }
                            ].map((item, idx) => (
                                typeof item.score === 'number' && (
                                    <div key={idx} className="bg-white p-4 rounded-xl border border-gray-200 flex flex-col gap-3 shadow-sm relative overflow-hidden">
                                         <div className="absolute top-0 right-0 w-16 h-16 bg-gray-50 rounded-bl-full -z-10" />
                                         <div className="flex justify-between items-center z-10">
                                            <div className="flex items-center gap-2">
                                                {item.icon}
                                                <span className="text-sm font-bold text-gray-700">{item.label}</span>
                                            </div>
                                            <div className="text-right">
                                                <span className="text-lg font-black text-gray-900">{Math.round(item.score)}%</span>
                                            </div>
                                         </div>
                                         <div className="w-full bg-gray-100 rounded-full h-1.5 z-10">
                                            <div 
                                               className={`h-1.5 rounded-full ${getProgressColor(item.score)}`}
                                               style={{ width: `${Math.min(100, item.score)}%` }}
                                            />
                                         </div>
                                    </div>
                                )
                            ))}
                        </div>
                    </div>
                )}

                {/* Analyse des Compétences */}
                <div>
                     <h4 className="text-sm font-black text-gray-400 uppercase tracking-widest mb-4 flex items-center gap-2">
                         <BrainCircuit className="w-4 h-4" /> Évaluation des Compétences
                     </h4>
                     
                     <div className="grid grid-cols-1 gap-4">
                         {/* Detected Skills */}
                         <div className="bg-green-50/50 p-5 rounded-2xl border border-green-100/50">
                             <div className="flex items-center gap-2 mb-4 text-green-700 font-bold">
                                 <CheckCircle2 className="w-5 h-5" />
                                 Hard Skills Détectés
                             </div>
                             {detectedSkills.length > 0 ? (
                                 <div className="flex flex-wrap gap-2">
                                     {detectedSkills.map((s, i) => (
                                         <span key={i} className="px-3 py-1.5 bg-white text-green-700 rounded-lg text-xs font-bold border border-green-200 shadow-sm capitalize">
                                             {s}
                                         </span>
                                     ))}
                                 </div>
                             ) : (
                                 <p className="text-sm text-green-600/70 italic font-medium">Aucune compétence technique clé clairement détectée.</p>
                             )}
                         </div>

                         {/* Soft Skills */}
                         <div className="bg-purple-50/50 p-5 rounded-2xl border border-purple-100/50">
                             <div className="flex items-center gap-2 mb-4 text-purple-700 font-bold">
                                 <Lightbulb className="w-5 h-5" />
                                 Soft Skills & Qualités
                             </div>
                             {softSkills.length > 0 ? (
                                 <div className="flex flex-wrap gap-2">
                                     {softSkills.map((s: string, i: number) => (
                                         <span key={i} className="px-3 py-1.5 bg-white text-purple-700 rounded-lg text-xs font-bold border border-purple-200 shadow-sm capitalize">
                                             {s}
                                         </span>
                                     ))}
                                 </div>
                             ) : (
                                 <p className="text-sm text-purple-600/70 italic font-medium">Analyse comportementale indisponible.</p>
                             )}
                         </div>

                         {/* Missing Skills */}
                         <div className="bg-red-50/50 p-5 rounded-2xl border border-red-100/50">
                             <div className="flex items-center gap-2 mb-4 text-red-600 font-bold">
                                 <XCircle className="w-5 h-5" />
                                 Points Faibles / Manquants
                             </div>
                             {missingSkills.length > 0 ? (
                                 <div className="flex flex-wrap gap-2">
                                     {missingSkills.map((s, i) => (
                                         <span key={i} className="px-3 py-1.5 bg-white text-red-600 rounded-lg text-xs font-bold border border-red-200 shadow-sm line-through decoration-red-200 capitalize">
                                             {s}
                                         </span>
                                     ))}
                                 </div>
                             ) : (
                                 <p className="text-sm text-red-500/70 italic font-medium">✨ Aucune lacune majeure détectée sur les pré-requis !</p>
                             )}
                         </div>
                     </div>
                </div>

                {/* Justification / Raisonnement */}
                {justification && (
                    <div className="bg-gray-50 p-5 rounded-2xl border border-gray-200 shadow-inner">
                        <h4 className="text-sm font-black text-gray-500 uppercase tracking-widest mb-3 flex items-center gap-2">
                            <Search className="w-4 h-4" /> Raisonnement de l'IA
                        </h4>
                        <p className="text-sm text-gray-700 leading-relaxed italic">
                            "{justification}"
                        </p>
                    </div>
                )}

                {/* Recommandation de l'offre */}
                {recommandationOffre && (
                     <div className={`p-4 rounded-xl flex items-start gap-3 bg-blue-50 border border-blue-100 shadow-sm mt-4`}>
                         <BookOpen className="w-5 h-5 mt-0.5 flex-shrink-0 text-blue-500" />
                         <div>
                             <h5 className="text-sm font-bold text-blue-800 mb-1">
                                 Note pour le Recruteur
                             </h5>
                             <p className="text-xs text-blue-700 leading-relaxed font-medium">
                                 {recommandationOffre}
                             </p>
                         </div>
                     </div>
                )}
            </div>
        </Modal>
    );
}

'use client';

import { useState, useEffect, useCallback } from 'react';
import { 
  Users, 
  Briefcase, 
  Plus, 
  Search, 
  Calendar, 
  CheckCircle2, 
  Clock, 
  BarChart3,
  Edit,
  Trash2,
  ExternalLink,
  ChevronRight,
  Eye,
  FileText,
  RefreshCw,
  UserX,
  ArrowRight
} from 'lucide-react';
import recruitmentService, { Job, Candidate, STATUS_LABELS, STATUS_VARIANTS } from '@/services/recruitmentService';
import { Card, Badge, Button, Table, Input, Modal } from '@/components/UI';
import { ModuleHeader, ModuleStats, ModuleFilters, ModuleTabs } from '@/components/ModuleUI';
import ProtectedRoute from '@/components/ProtectedRoute';
import CVAnalysisModal from '@/components/CVAnalysisModal';
import InterviewDetailsModal from '@/components/InterviewDetailsModal';
import { BrainCircuit } from 'lucide-react';

export default function RecrutementPage() {
    const [jobs, setJobs] = useState<Job[]>([]);
    const [candidates, setCandidates] = useState<Candidate[]>([]);
    const [stats, setStats] = useState({ total: 0, scored: 0, interviews: 0, avgScore: 0 });
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [activeTab, setActiveTab] = useState<'candidats' | 'offres'>('candidats');
    const [showApplyForm, setShowApplyForm] = useState(false);
    const [showJobForm, setShowJobForm] = useState(false);
    const [showEditModal, setShowEditModal] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [applyForm, setApplyForm] = useState({ firstName: '', lastName: '', email: '', phone: '', jobId: '' });
    const [cvFile, setCvFile] = useState<File | null>(null);
    const [jobForm, setJobForm] = useState({ title: '', type: 'EMBAUCHE' as 'EMBAUCHE' | 'STAGE', department: 'Engineering', description: '', requiredSkills: '', requiredExperience: '0' });
    const [editCandidateForm, setEditCandidateForm] = useState({ firstName: '', lastName: '', email: '', phone: '' });
    const [filterStatus, setFilterStatus] = useState('');
    const [filterDepartment, setFilterDepartment] = useState('');
    const [search, setSearch] = useState('');
    const [editingJobId, setEditingJobId] = useState<string | null>(null);
    const [selectedAnalysisCandidate, setSelectedAnalysisCandidate] = useState<Candidate | null>(null);
        const [editingCandidateId, setEditingCandidateId] = useState<string | null>(null);
    const [showAnalysisModal, setShowAnalysisModal] = useState(false);
    const [selectedInterviewTranscript, setSelectedInterviewTranscript] = useState<Candidate | null>(null);
    const [showInterviewDetailsModal, setShowInterviewDetailsModal] = useState(false);
    const [showInterviewModal, setShowInterviewModal] = useState(false);
    const [scheduleCandidateId, setScheduleCandidateId] = useState<string | null>(null);
    const [scheduleMode, setScheduleMode] = useState<'VOICE' | 'TEXT'>('VOICE');
    const [scheduleLanguage, setScheduleLanguage] = useState<'fr' | 'en'>('fr');
    const [scheduleCvFocus, setScheduleCvFocus] = useState<'SKILLS_FIRST' | 'EXPERIENCE_FIRST' | 'EDUCATION_FIRST'>('SKILLS_FIRST');
    const [scheduleJobDescription, setScheduleJobDescription] = useState('');
    const [scheduleInterviewerBrief, setScheduleInterviewerBrief] = useState('');
    const [scheduledAt, setScheduledAt] = useState('');
    const [scheduledInterviewLink, setScheduledInterviewLink] = useState('');
    const [candidateInterviewLanguages, setCandidateInterviewLanguages] = useState<Record<string, 'fr' | 'en'>>({});

    const fetchData = useCallback(async () => {
        try {
            setLoading(true);
            setError(null);
            const [candidatesRes, jobsRes, statsRes] = await Promise.all([
                recruitmentService.getCandidates({ limit: 100, status: filterStatus || undefined }),
                recruitmentService.getJobs(),
                recruitmentService.getStats(),
            ]);
            setCandidates(candidatesRes.data);
            setJobs(jobsRes.data);
            const s = statsRes.data;
            setStats({
                total: s.totalCandidates || 0,
                scored: s.byStatus?.CV_SCORED || 0,
                interviews: (s.byStatus?.INTERVIEW_SCHEDULED || 0) + (s.byStatus?.INTERVIEW_COMPLETED || 0),
                avgScore: Math.round(s.averageScore || 0),
            });
        } catch (err: unknown) {
            setError((err as Error).message);
        } finally {
            setLoading(false);
        }
    }, [filterStatus]);

    useEffect(() => { 
        fetchData(); 
    }, [fetchData]);

    // Added 8s refresh for transitional statuses
    useEffect(() => {
        const hasTransitional = candidates.some(c => 
            c.status === 'CV_ANALYSIS' || 
            c.status === 'INTERVIEW_IN_PROGRESS' ||
            (c.cvAnalysis?.status === 'IN_PROGRESS')
        );

        if (hasTransitional) {
            const timer = setTimeout(() => {
                fetchData();
            }, 8000);
            return () => clearTimeout(timer);
        }
    }, [candidates, fetchData]);

    // Refresh when tab regains focus (e.g. after closing interview tab)
    useEffect(() => {
        const handleVisibilityChange = () => {
            if (document.visibilityState === 'visible') {
                fetchData();
            }
        };
        window.addEventListener('visibilitychange', handleVisibilityChange);
        return () => window.removeEventListener('visibilitychange', handleVisibilityChange);
    }, [fetchData]);

    const handleSubmitApplication = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!cvFile) { alert('Veuillez sélectionner un CV (PDF)'); return; }
        if (!applyForm.jobId) { alert('Veuillez sélectionner un poste'); return; }
        try {
            setSubmitting(true);
            const formData = new FormData();
            Object.entries(applyForm).forEach(([k, v]) => formData.append(k, v));
            formData.append('cv', cvFile);
            await recruitmentService.submitApplication(formData);
            alert('✅ Candidature soumise ! Analyse du CV en cours...');
            setShowApplyForm(false);
            setApplyForm({ firstName: '', lastName: '', email: '', phone: '', jobId: '' });
            setCvFile(null);
            
            // Refresh data once after 8 seconds (as requested by user)
            setTimeout(() => {
                fetchData();
            }, 8000);
            
            // Initial local refresh
            fetchData();
        } catch (err: unknown) {
            alert('Erreur : ' + (err as Error).message);
        } finally {
            setSubmitting(false);
        }
    };

    const handleCreateOrUpdateJob = async (e: React.FormEvent) => {
        e.preventDefault();
        try {
            setSubmitting(true);
            const payload = {
                ...jobForm,
                requiredExperience: parseInt(jobForm.requiredExperience) || 0,
                requiredSkills: jobForm.requiredSkills.split(',').map(s => s.trim()).filter(Boolean),
            };
            
            if (editingJobId) {
                await recruitmentService.updateJob(editingJobId, payload);
            } else {
                await recruitmentService.createJob(payload);
            }
            
            setShowJobForm(false);
            setEditingJobId(null);
            setJobForm({ title: '', type: 'EMBAUCHE', department: 'Engineering', description: '', requiredSkills: '', requiredExperience: '0' });
            fetchData();
        } catch (err: unknown) {
            alert('Erreur : ' + (err as Error).message);
        } finally {
            setSubmitting(false);
        }
    };

    const handleEditJob = (job: Job) => {
        setJobForm({
            title: job.title,
            type: job.type,
            department: job.department,
            description: job.description || '',
            requiredExperience: (job.requiredExperience || 0).toString(),
            requiredSkills: job.requiredSkills?.join(', ') || ''
        });
        setEditingJobId(job._id);
        setShowJobForm(true);
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    const handleDeleteJob = async (id: string) => {
        if (!confirm('Êtes-vous sûr de vouloir supprimer cette offre ?')) return;
        try {
            await recruitmentService.deleteJob(id);
            alert('✅ Offre supprimée avec succès !');
            fetchData();
        } catch (err: unknown) {
            alert('Erreur: ' + (err as Error).message);
        }
    };

    const openInterviewScheduler = (candidate: Candidate) => {
        const now = new Date();
        now.setMinutes(now.getMinutes() + 30);
        const isoLike = now.toISOString().slice(0, 16);
        const preferredLanguage = candidateInterviewLanguages[candidate._id] || 'fr';

        const candidateJobId = typeof candidate.jobId === 'object' && candidate.jobId ? candidate.jobId._id : candidate.jobId;
        const sourceJob = jobs.find((job) => job._id === candidateJobId);
        const fallbackJobDescription = typeof candidate.jobId === 'object' && candidate.jobId ? candidate.jobId.description || '' : '';

        setScheduleCandidateId(candidate._id);
        setScheduleMode('VOICE');
        setScheduleLanguage(preferredLanguage);
        setScheduleCvFocus('SKILLS_FIRST');
        setScheduleJobDescription((sourceJob?.description || fallbackJobDescription || '').trim());
        setScheduleInterviewerBrief('');
        setScheduledAt(isoLike);
        setScheduledInterviewLink('');
        setShowInterviewModal(true);
    };

    const toggleCandidateInterviewLanguage = async (candidate: Candidate) => {
        const current = candidateInterviewLanguages[candidate._id] || candidate.interviewLanguage || 'fr';
        const nextLanguage = current === 'fr' ? 'en' : 'fr';

        setCandidateInterviewLanguages((prev) => ({
            ...prev,
            [candidate._id]: nextLanguage,
        }));

        if (candidate.status !== 'INTERVIEW_SCHEDULED' || !candidate.interviewScheduledAt) {
            return;
        }

        try {
            await recruitmentService.scheduleInterview(candidate._id, {
                scheduledAt: candidate.interviewScheduledAt,
                mode: candidate.interviewMode || 'VOICE',
                language: nextLanguage,
                cvFocus: 'SKILLS_FIRST',
                jobDescriptionOverride: candidate.jobId && typeof candidate.jobId === 'object' ? candidate.jobId.description || '' : '',
                interviewerBrief: '',
            });
            await fetchData();
        } catch (error) {
            console.error('Failed to reschedule interview language:', error);
            setCandidateInterviewLanguages((prev) => ({
                ...prev,
                [candidate._id]: current,
            }));
            alert('Impossible de mettre à jour la langue de l\'entretien.');
        }
    };

    const handleScheduleInterview = async (e: React.FormEvent) => {
        e.preventDefault();

        if (!scheduleCandidateId) return;
        if (!scheduledAt) {
            alert('Veuillez choisir la date et l\'heure.');
            return;
        }

        try {
            setSubmitting(true);
            const res = await recruitmentService.scheduleInterview(scheduleCandidateId, {
                scheduledAt,
                mode: scheduleMode,
                language: scheduleLanguage,
                cvFocus: scheduleCvFocus,
                jobDescriptionOverride: scheduleJobDescription,
                interviewerBrief: scheduleInterviewerBrief,
            });
            setScheduledInterviewLink(res.data.interviewLink || '');
            fetchData();
        } catch (err: unknown) {
            alert('Erreur : ' + (err as Error).message);
        } finally {
            setSubmitting(false);
        }
    };

    const handleChangeStatus = async (id: string, newStatus: string) => {
        try {
            await recruitmentService.changeCandidateStatus(id, newStatus);
            fetchData();
        } catch (err: unknown) {
            alert('Erreur : ' + (err as Error).message);
        }
    };

    const handleEditCandidate = (candidate: Candidate) => {
        setEditingCandidateId(candidate._id);
        setEditCandidateForm({
            firstName: candidate.firstName,
            lastName: candidate.lastName,
            email: candidate.email,
            phone: candidate.phone || ''
        });
        setShowEditModal(true);
    };

    const handleViewAnalysis = (candidate: Candidate) => {
        setSelectedAnalysisCandidate(candidate);
        setShowAnalysisModal(true);
    };

    const handleUpdateStatus = async (id: string, newStatus: string) => {
        try {
            setSubmitting(true);
            await recruitmentService.updateCandidate(id, { status: newStatus as any });
            fetchData();
        } catch (err: unknown) {
            alert('Erreur: ' + (err as Error).message);
        } finally {
            setSubmitting(false);
        }
    };

    const handleUpdateCandidate = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!editingCandidateId) return;
        try {
            setSubmitting(true);
            await recruitmentService.updateCandidate(editingCandidateId, editCandidateForm);
            alert('✅ Candidat mis à jour !');
            setShowEditModal(false);
            setEditingCandidateId(null);
            fetchData();
        } catch (err: unknown) {
            alert('Erreur : ' + (err as Error).message);
        } finally {
            setSubmitting(false);
        }
    };

    const handleDeleteCandidate = async (id: string) => {
        if (!confirm('Êtes-vous sûr de vouloir supprimer cette candidature ?')) return;
        try {
            await recruitmentService.deleteCandidate(id);
            alert('✅ Candidature supprimée avec succès !');
            fetchData();
        } catch (err: unknown) {
            alert('Erreur: ' + (err as Error).message);
        }
    };

    const openJobs = jobs.filter(j => j.status === 'OPEN' && (filterDepartment ? j.department === filterDepartment : true));
    const filteredCandidates = candidates.filter(c => {
        const name = `${c.firstName} ${c.lastName}`.toLowerCase();
        const matchesName = name.includes(search.toLowerCase());
        const job = typeof c.jobId === 'object' ? c.jobId : null;
        const matchesDept = filterDepartment ? job?.department === filterDepartment : true;
        return matchesName && matchesDept;
    });
    
    const filteredJobs = jobs.filter(j => filterDepartment ? j.department === filterDepartment : true);
    const selectedInterviewCandidate = scheduleCandidateId
        ? candidates.find((candidate) => candidate._id === scheduleCandidateId) || null
        : null;

    const isInterviewTokenValid = (candidate: Candidate) => {
        if (!candidate.interviewToken) return false;
        if (!candidate.interviewTokenExpiry) return true;

        const expiryTime = new Date(candidate.interviewTokenExpiry).getTime();
        return Number.isFinite(expiryTime) && expiryTime > Date.now();
    };

    return (
        <ProtectedRoute>
            <div className="min-h-screen bg-gray-50/50">
                <ModuleHeader
                    title="Recrutement & Talents"
                    description="Gérez vos offres d'emploi et le cycle de vie des candidats"
                    icon={<Briefcase />}
                    actions={
                        <div className="flex gap-3">
                            <Button variant="outline" onClick={() => setShowApplyForm(!showApplyForm)} className="bg-white/10 text-white border-white/20 hover:bg-white/20">
                                {showApplyForm ? 'Annuler' : 'Nouvelle candidature'}
                            </Button>
                            <Button onClick={() => setShowJobForm(!showJobForm)} className="shadow-lg">
                                <Plus className="w-5 h-5 mr-2" />
                                {showJobForm ? 'Annuler' : 'Créer une offre'}
                            </Button>
                        </div>
                    }
                    stats={
                        <ModuleStats
                            loading={loading}
                            stats={[
                                { label: 'Candidatures', value: stats.total, icon: <Users /> },
                                { label: 'CV Scannés', value: stats.scored, icon: <CheckCircle2 />, trend: 'up', trendValue: 'Dernier mois' },
                                { label: 'Interviews', value: stats.interviews, icon: <Calendar /> },
                                { label: 'Score AI Moyen', value: `${stats.avgScore}%`, icon: <BarChart3 /> },
                            ]}
                        />
                    }
                />

                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
                    
                    {/* Formulaire candidature */}
                    {showApplyForm && (
                        <Card className="p-8 mb-8 border-2 border-primary/10 animate-fade-in bg-white shadow-xl">
                            <h2 className="text-2xl font-bold mb-6 flex items-center gap-3">
                                <span className="p-2 bg-primary/10 rounded-lg"><Plus className="text-primary w-6 h-6" /></span>
                                Déposer une Candidature
                            </h2>
                            <form onSubmit={handleSubmitApplication} className="space-y-6">
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                    <Input label="Prénom" value={applyForm.firstName} onChange={(e: any) => setApplyForm({ ...applyForm, firstName: e.target.value })} required />
                                    <Input label="Nom" value={applyForm.lastName} onChange={(e: any) => setApplyForm({ ...applyForm, lastName: e.target.value })} required />
                                    <Input label="Email" type="email" value={applyForm.email} onChange={(e: any) => setApplyForm({ ...applyForm, email: e.target.value })} required />
                                    <Input label="Téléphone" value={applyForm.phone} onChange={(e: any) => setApplyForm({ ...applyForm, phone: e.target.value })} />
                                </div>
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                    <div>
                                        <label className="block text-sm font-bold text-gray-700 mb-2">Poste visé *</label>
                                        <select className="w-full px-4 py-2 border border-gray-300 rounded-lg bg-white" value={applyForm.jobId} onChange={e => setApplyForm({ ...applyForm, jobId: e.target.value })} required>
                                            <option value="">Sélectionner une offre...</option>
                                            {openJobs.map(j => <option key={j._id} value={j._id}>{j.title} ({j.type})</option>)}
                                        </select>
                                        {openJobs.length === 0 && <p className="text-xs text-amber-600 mt-2 font-medium">⚠️ Aucune offre ouverte actuellement.</p>}
                                    </div>
                                    <div>
                                        <label className="block text-sm font-bold text-gray-700 mb-2">CV (Format PDF uniquement) *</label>
                                        <input type="file" accept=".pdf" className="w-full px-3 py-1.5 border border-gray-300 rounded-lg text-sm" onChange={e => setCvFile(e.target.files?.[0] || null)} required />
                                    </div>
                                </div>
                                <div className="flex gap-3 pt-4 border-t">
                                    <Button type="submit" disabled={submitting} size="lg">{submitting ? 'Envoi en cours…' : 'Soumettre la candidature'}</Button>
                                    <Button type="button" variant="outline" size="lg" onClick={() => setShowApplyForm(false)}>Annuler</Button>
                                </div>
                            </form>
                        </Card>
                    )}

                    {/* Formulaire Créer/Modifier Offre */}
                    {showJobForm && (
                        <Card className="p-8 mb-8 border-2 border-secondary/10 animate-fade-in bg-white shadow-xl">
                            <h2 className="text-2xl font-bold mb-6 flex items-center gap-3">
                                <span className="p-2 bg-secondary/10 rounded-lg"><Briefcase className="text-secondary w-6 h-6" /></span>
                                {editingJobId ? 'Modifier l\'Offre d\'Emploi' : 'Nouvelle Offre d\'Emploi'}
                            </h2>
                            <form onSubmit={handleCreateOrUpdateJob} className="space-y-6">
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                    <Input label="Titre du poste" value={jobForm.title} onChange={(e: any) => setJobForm({ ...jobForm, title: e.target.value })} required />
                                    <div>
                                        <label className="block text-sm font-bold text-gray-700 mb-2">Type de recrutement</label>
                                        <select className="w-full px-4 py-2 border border-gray-300 rounded-lg bg-white" value={jobForm.type} onChange={e => setJobForm({ ...jobForm, type: e.target.value as any })}>
                                            <option value="EMBAUCHE">Embauche (CDI/CDD)</option>
                                            <option value="STAGE">Stage de fin d'études / PFE</option>
                                        </select>
                                    </div>
                                    <div>
                                        <label className="block text-sm font-bold text-gray-700 mb-2">Département</label>
                                        <select className="w-full px-4 py-2 border border-gray-300 rounded-lg bg-white" value={jobForm.department} onChange={e => setJobForm({ ...jobForm, department: e.target.value })}>
                                            {['Engineering', 'Product', 'HR', 'Finance', 'Marketing', 'Sales', 'Operations'].map(d => <option key={d} value={d}>{d}</option>)}
                                        </select>
                                    </div>
                                    <Input label="Expérience requise (ans)" type="number" min="0" value={jobForm.requiredExperience} onChange={(e: any) => setJobForm({ ...jobForm, requiredExperience: e.target.value })} />
                                    <div className="md:col-span-2">
                                        <Input label="Compétences requises (séparées par des virgules)" value={jobForm.requiredSkills} onChange={(e: any) => setJobForm({ ...jobForm, requiredSkills: e.target.value })} placeholder="React, Node.js, SQL..." />
                                    </div>
                                </div>
                                <div>
                                    <label className="block text-sm font-bold text-gray-700 mb-2">Description du poste</label>
                                    <textarea className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-secondary/20 outline-none" rows={4} value={jobForm.description} onChange={e => setJobForm({ ...jobForm, description: e.target.value })} placeholder="Détaillez les missions et le profil recherché..." />
                                </div>
                                <div className="flex gap-3 pt-4 border-t">
                                    <Button type="submit" disabled={submitting} size="lg">{submitting ? 'Traitement…' : (editingJobId ? 'Enregistrer les modifications' : 'Créer l\'offre')}</Button>
                                    <Button type="button" variant="outline" size="lg" onClick={() => { setShowJobForm(false); setEditingJobId(null); }}>Annuler</Button>
                                </div>
                            </form>
                        </Card>
                    )}

                    <ModuleTabs
                        activeTab={activeTab}
                        onTabChange={(id) => setActiveTab(id as any)}
                        tabs={[
                            { id: 'candidats', label: 'Candidats', count: candidates.length },
                            { id: 'offres', label: 'Offres d\'emploi', count: jobs.length }
                        ]}
                    />

                    {/* Filters */}
                    <ModuleFilters
                        search={search}
                        onSearchChange={setSearch}
                        searchPlaceholder={activeTab === 'candidats' ? "Rechercher un candidat..." : "Rechercher une offre..."}
                        filters={[
                            {
                                label: "Département",
                                value: filterDepartment,
                                options: ['Engineering', 'Product', 'HR', 'Finance', 'Marketing', 'Sales', 'Operations'].map(d => ({ label: d, value: d })),
                                onChange: setFilterDepartment
                            },
                            ...(activeTab === 'candidats' ? [{
                                label: "Statut",
                                value: filterStatus,
                                options: Object.entries(STATUS_LABELS).map(([k, v]) => ({ label: v, value: k })),
                                onChange: setFilterStatus
                            }] : [])
                        ]}
                    />

                    {error && <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg text-red-700 font-bold">⚠️ {error}</div>}

                    {/* Tab Candidats */}
                    {activeTab === 'candidats' && (
                        <Card className="overflow-hidden border-none shadow-xl">
                            {loading ? (
                                <div className="p-20 text-center"><div className="animate-spin w-10 h-10 border-4 border-primary border-t-transparent rounded-full mx-auto" /></div>
                            ) : filteredCandidates.length === 0 ? (
                                <div className="p-20 text-center text-gray-400 font-bold">Aucun candidat ne correspond à vos critères.</div>
                            ) : (
                                <Table headers={['Candidat', 'Poste Visé', 'Date de Dépôt', 'Score CV', 'Score ITW', 'Score Total (IA)', 'Statut', 'Actions']}>
                                    {filteredCandidates.map(c => (
                                        <tr key={c._id} className="group hover:bg-gray-50/50 transition-colors">
                                            <td className="px-6 py-4">
                                                <div className="flex items-center">
                                                    <div className="w-10 h-10 bg-linear-to-br from-primary/10 to-primary/20 rounded-xl flex items-center justify-center mr-3">
                                                        <span className="text-primary font-bold">{c.firstName[0]}{c.lastName[0]}</span>
                                                    </div>
                                                    <div>
                                                        <div className="font-bold text-gray-900">{c.firstName} {c.lastName}</div>
                                                        <div className="text-xs text-gray-500">{c.email}</div>
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="px-6 py-4">
                                                <div className="text-sm font-bold text-gray-700">
                                                    {typeof c.jobId === 'object' && c.jobId ? c.jobId.title : '—'}
                                                </div>
                                            </td>
                                            <td className="px-6 py-4 text-gray-600 text-sm font-semibold">
                                                {new Date(c.appliedAt).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })}
                                            </td>
                                            <td className="px-6 py-4">
                                                {c.cvAnalysis?.matchingScore !== undefined ? (
                                                    <div className="flex items-center gap-2">
                                                        <Badge variant="info" className="bg-primary/5 text-primary border-primary/20">
                                                            {c.cvAnalysis.matchingScore}%
                                                        </Badge>
                                                        <button 
                                                            onClick={() => { setSelectedAnalysisCandidate(c); setShowAnalysisModal(true); }}
                                                            className="p-1 text-primary hover:bg-primary/10 rounded-lg transition-colors"
                                                            title="Détails de l'analyse"
                                                        >
                                                            <BrainCircuit className="w-3.5 h-3.5" />
                                                        </button>
                                                    </div>
                                                ) : (
                                                    <Badge variant="default" className="bg-gray-50 text-gray-400 border-none">
                                                        {c.cvAnalysis?.status === 'IN_PROGRESS' ? '⏳ Analyse...' : '—'}
                                                    </Badge>
                                                )}
                                            </td>
                                            <td className="px-6 py-4">
                                                {c.interviewReport?.score !== undefined ? (
                                                    <div className="flex items-center gap-2">
                                                        <Badge variant="info" className="bg-secondary/5 text-secondary border-secondary/20 font-black">
                                                            {c.interviewReport.score}%
                                                        </Badge>
                                                        <button 
                                                            onClick={() => { setSelectedInterviewTranscript(c); setShowInterviewDetailsModal(true); }}
                                                            className="p-1 text-secondary hover:bg-secondary/10 rounded-lg transition-colors"
                                                            title="Historique ITW"
                                                        >
                                                            <Eye className="w-3.5 h-3.5" />
                                                        </button>
                                                    </div>
                                                ) : (
                                                    <span className="text-gray-300 italic text-xs">-</span>
                                                )}
                                            </td>
                                            <td className="px-6 py-4">
                                                {c.totalScore !== undefined && c.totalScore > 0 ? (
                                                    <div className="flex items-center gap-3">
                                                        <div className="flex-1 min-w-[50px] bg-gray-100 rounded-full h-1.5 overflow-hidden">
                                                            <div className={`h-1.5 rounded-full ${c.totalScore >= 80 ? 'bg-green-500 shadow-[0_0_8px_rgba(34,197,94,0.3)]' : c.totalScore >= 60 ? 'bg-amber-500' : 'bg-red-500'}`}
                                                                style={{ width: `${c.totalScore}%` }} />
                                                        </div>
                                                        <span className="font-extrabold text-primary text-sm">{Math.round(c.totalScore)}%</span>
                                                    </div>
                                                ) : (
                                                    <span className="text-gray-300 italic text-[10px] uppercase font-bold tracking-tighter">Attente ITW</span>
                                                )}
                                            </td>
                                            <td className="px-6 py-4 items-center justify-center">
                                                <Badge variant={STATUS_VARIANTS[c.status] || 'default'}>
                                                    {STATUS_LABELS[c.status] || c.status}
                                                </Badge>
                                            </td>
                                            <td className="px-6 py-4">
                                                <div className="flex gap-2">
                                                    {c.status === 'CV_SCORED' && !c.interviewReport?.score && (
                                                        <Button size="sm" onClick={() => openInterviewScheduler(c)} className="px-2 py-1 flex items-center gap-1 min-w-0">
                                                            <BrainCircuit className="w-3.5 h-3.5" />
                                                            <span className="text-[10px] font-black uppercase">IA</span>
                                                        </Button>
                                                    )}
                                                    <button
                                                        type="button"
                                                        onClick={() => { void toggleCandidateInterviewLanguage(c); }}
                                                        className={`min-w-9 px-2 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all border ${
                                                            (candidateInterviewLanguages[c._id] || 'fr') === 'fr'
                                                                ? 'bg-primary/10 text-primary border-primary/20 hover:bg-primary/15'
                                                                : 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                                                        }`}
                                                        title="Choisir la langue de l'interview"
                                                    >
                                                        {(candidateInterviewLanguages[c._id] || 'fr').toUpperCase()}
                                                    </button>
                                                    {c.status === 'INTERVIEW_SCHEDULED' && c.interviewToken && isInterviewTokenValid(c) && (
                                                        <Button
                                                            size="sm"
                                                            variant="success"
                                                            onClick={() => window.open(`/interview/${c.interviewToken}`, '_blank')}
                                                        >
                                                            Lancer l'entretien
                                                        </Button>
                                                    )}
                                                    {c.status === 'INTERVIEW_SCHEDULED' && c.interviewToken && !isInterviewTokenValid(c) && (
                                                        <Button
                                                            size="sm"
                                                            variant="outline"
                                                            onClick={() => openInterviewScheduler(c)}
                                                            className="border-amber-200 text-amber-700 hover:bg-amber-50"
                                                        >
                                                            Réplanifier
                                                        </Button>
                                                    )}

                                                    {/* Actions Decision (Post-ITW) */}
                                                    {(c.status === 'INTERVIEW_COMPLETED' || c.status === 'INTERVIEW_ABANDONED' || (c.totalScore !== undefined && c.totalScore > 0)) && (
                                                        <div className="flex gap-1 border-l pl-2 ml-1 items-center">
                                                            <Button 
                                                                size="sm" 
                                                                variant="success" 
                                                                className="px-2 py-1.5 flex items-center justify-center min-w-0" 
                                                                onClick={() => handleUpdateStatus(c._id, 'HR_INTERVIEW')}
                                                            >
                                                                <ArrowRight className="w-4 h-4" />
                                                            </Button>
                                                            <Button 
                                                                size="sm" 
                                                                variant="danger" 
                                                                className="px-2 py-1.5 flex items-center justify-center min-w-0" 
                                                                onClick={() => handleUpdateStatus(c._id, 'REJECTED')}
                                                            >
                                                                <UserX className="w-4 h-4" />
                                                            </Button>
                                                        </div>
                                                    )}
                                                    <div className="flex items-center gap-1">
                                                        <a 
                                                            href={c.cvUrl} 
                                                            target="_blank" 
                                                            rel="noopener noreferrer"
                                                            className="p-1.5 text-gray-500 hover:bg-gray-50 rounded-lg transition-colors"
                                                            title="Voir CV"
                                                        >
                                                            <FileText className="w-4 h-4" />
                                                        </a>
                                                        <button onClick={() => handleEditCandidate(c)} className="p-1.5 text-blue-500 hover:bg-blue-50 rounded-lg">
                                                            <Edit className="w-4 h-4" />
                                                        </button>
                                                        <button onClick={() => handleDeleteCandidate(c._id)} className="p-1.5 text-red-500 hover:bg-red-50 rounded-lg">
                                                            <Trash2 className="w-4 h-4" />
                                                        </button>
                                                    </div>
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </Table>
                            )}
                        </Card>
                    )}

                    {/* Tab Offres */}
                    {activeTab === 'offres' && (
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                            {filteredJobs.length === 0 ? (
                                <div className="col-span-3 p-20 text-center text-gray-400 bg-white rounded-2xl border-none shadow-xl font-bold">
                                    Aucune offre disponible actuellement.
                                </div>
                            ) : filteredJobs.map(job => (
                                <Card key={job._id} className="p-6 relative group border-none shadow-lg hover:shadow-xl transition-all hover:-translate-y-1">
                                    <div className="absolute top-4 right-4 opacity-0 group-hover:opacity-100 transition-opacity flex gap-1">
                                        <button onClick={() => handleEditJob(job)} className="p-2 bg-white text-blue-600 rounded-lg shadow-sm hover:bg-blue-50">
                                            <Edit className="w-4 h-4" />
                                        </button>
                                        <button onClick={() => handleDeleteJob(job._id)} className="p-2 bg-white text-red-600 rounded-lg shadow-sm hover:bg-red-50">
                                            <Trash2 className="w-4 h-4" />
                                        </button>
                                    </div>
                                    
                                    <div className="flex items-center gap-2 mb-4">
                                        <Badge variant={job.status === 'OPEN' ? 'success' : job.status === 'CLOSED' ? 'danger' : 'default'} className="uppercase text-[10px] tracking-widest font-bold">
                                            {job.status === 'OPEN' ? 'Active' : job.status === 'CLOSED' ? 'Closed' : 'Draft'}
                                        </Badge>
                                        <span className="text-[10px] font-extrabold text-gray-400 uppercase tracking-widest bg-gray-50 px-2 py-0.5 rounded">
                                            {job.type}
                                        </span>
                                    </div>

                                    <h3 className="font-extrabold text-gray-900 text-lg mb-1 leading-tight group-hover:text-primary transition-colors">{job.title}</h3>
                                    <p className="text-sm font-bold text-primary/70 mb-4">{job.department}</p>
                                    
                                    {job.requiredSkills?.length > 0 && (
                                        <div className="flex flex-wrap gap-1.5 mb-6">
                                            {job.requiredSkills.slice(0, 3).map((s, i) => (
                                                <span key={i} className="px-2 py-1 bg-gray-50 text-gray-500 rounded text-[10px] font-bold border border-gray-100 italic">#{s}</span>
                                            ))}
                                            {job.requiredSkills.length > 3 && <span className="text-[10px] font-bold text-gray-300">+{job.requiredSkills.length - 3}</span>}
                                        </div>
                                    )}

                                    <div className="pt-4 border-t flex justify-between items-center">
                                        <div className="flex gap-2">
                                            {job.status === 'DRAFT' && (
                                                <Button size="sm" onClick={() => recruitmentService.changeJobStatus(job._id, 'OPEN').then(fetchData)}>Publier</Button>
                                            )}
                                            {job.status === 'OPEN' && (
                                                <Button size="sm" variant="outline" onClick={() => recruitmentService.changeJobStatus(job._id, 'CLOSED').then(fetchData)}>Clôturer</Button>
                                            )}
                                        </div>
                                        <ChevronRight className="w-5 h-5 text-gray-300 group-hover:text-primary group-hover:translate-x-1 transition-all" />
                                    </div>
                                </Card>
                            ))}
                        </div>
                    )}
                </div>

                {/* Modal Modification Candidat */}
                <Modal isOpen={showEditModal} onClose={() => setShowEditModal(false)} title="Édition Candidat">
                    <form onSubmit={handleUpdateCandidate} className="p-1 space-y-6">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <Input label="Prénom" value={editCandidateForm.firstName} onChange={(e: any) => setEditCandidateForm({ ...editCandidateForm, firstName: e.target.value })} required />
                            <Input label="Nom" value={editCandidateForm.lastName} onChange={(e: any) => setEditCandidateForm({ ...editCandidateForm, lastName: e.target.value })} required />
                            <Input label="Email" type="email" value={editCandidateForm.email} onChange={(e: any) => setEditCandidateForm({ ...editCandidateForm, email: e.target.value })} required />
                            <Input label="Téléphone" value={editCandidateForm.phone} onChange={(e: any) => setEditCandidateForm({ ...editCandidateForm, phone: e.target.value })} />
                        </div>
                        <div className="flex justify-end gap-3 pt-6 border-t font-bold">
                            <Button type="button" variant="outline" onClick={() => setShowEditModal(false)}>Annuler</Button>
                            <Button type="submit" disabled={submitting}>{submitting ? 'Mise à jour…' : 'Enregistrer'}</Button>
                        </div>
                    </form>
                </Modal>

                {/* Modal Analyse CV */}
                <CVAnalysisModal 
                    isOpen={showAnalysisModal}
                    onClose={() => {
                        setShowAnalysisModal(false);
                        setTimeout(() => setSelectedAnalysisCandidate(null), 200); // clear after animation
                    }}
                    candidate={selectedAnalysisCandidate}
                />

                {/* Modal Planification Interview */}
                <Modal isOpen={showInterviewModal} onClose={() => setShowInterviewModal(false)} title="Planifier Interview IA">
                    <form onSubmit={handleScheduleInterview} className="space-y-5">
                        {selectedInterviewCandidate && (
                            <div className="rounded-xl border border-gray-200 bg-gray-50 px-4 py-3">
                                <p className="text-sm font-bold text-gray-700">
                                    Candidat: {selectedInterviewCandidate.firstName} {selectedInterviewCandidate.lastName}
                                </p>
                                <p className="text-xs text-gray-500 mt-1">
                                    Score CV: {selectedInterviewCandidate.cvAnalysis?.matchingScore ?? 'N/A'}%
                                </p>
                            </div>
                        )}

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                                <label className="block text-sm font-bold text-gray-700 mb-2">Date et heure</label>
                                <input
                                    type="datetime-local"
                                    value={scheduledAt}
                                    onChange={(e) => setScheduledAt(e.target.value)}
                                    className="w-full px-4 py-2 border border-gray-300 rounded-lg bg-white"
                                    required
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-bold text-gray-700 mb-2">Mode</label>
                                <select
                                    value={scheduleMode}
                                    onChange={(e) => setScheduleMode(e.target.value as 'VOICE' | 'TEXT')}
                                    className="w-full px-4 py-2 border border-gray-300 rounded-lg bg-white"
                                >
                                    <option value="VOICE">Voice-to-Voice (profil Deepgram)</option>
                                    <option value="TEXT">Text</option>
                                </select>
                            </div>
                            <div>
                                <label className="block text-sm font-bold text-gray-700 mb-2">Langue</label>
                                <select
                                    value={scheduleLanguage}
                                    onChange={(e) => setScheduleLanguage(e.target.value as 'fr' | 'en')}
                                    className="w-full px-4 py-2 border border-gray-300 rounded-lg bg-white"
                                >
                                    <option value="fr">Français</option>
                                    <option value="en">English</option>
                                </select>
                            </div>
                            <div className="md:col-span-2">
                                <label className="block text-sm font-bold text-gray-700 mb-2">Priorité CV pour l'IA</label>
                                <select
                                    value={scheduleCvFocus}
                                    onChange={(e) => setScheduleCvFocus(e.target.value as 'SKILLS_FIRST' | 'EXPERIENCE_FIRST' | 'EDUCATION_FIRST')}
                                    className="w-full px-4 py-2 border border-gray-300 rounded-lg bg-white"
                                >
                                    <option value="SKILLS_FIRST">Compétences d'abord</option>
                                    <option value="EXPERIENCE_FIRST">Expérience d'abord</option>
                                    <option value="EDUCATION_FIRST">Formation d'abord</option>
                                </select>
                            </div>
                        </div>

                        <div>
                            <label className="block text-sm font-bold text-gray-700 mb-2">Description du poste utilisée pour l'interview</label>
                            <textarea
                                rows={4}
                                value={scheduleJobDescription}
                                onChange={(e) => setScheduleJobDescription(e.target.value)}
                                placeholder="Décrivez le poste, les missions et le profil attendu..."
                                className="w-full px-4 py-2 border border-gray-300 rounded-lg bg-white"
                            />
                        </div>

                        <div>
                            <label className="block text-sm font-bold text-gray-700 mb-2">Brief recruteur (optionnel)</label>
                            <textarea
                                rows={3}
                                value={scheduleInterviewerBrief}
                                onChange={(e) => setScheduleInterviewerBrief(e.target.value)}
                                placeholder="Ex: insister sur la communication en anglais et la résolution de problèmes backend"
                                className="w-full px-4 py-2 border border-gray-300 rounded-lg bg-white"
                            />
                            <p className="mt-2 text-xs text-gray-500">Ce brief est injecté au prompt système avant le lancement en temps réel.</p>
                        </div>

                        {scheduledInterviewLink && (
                            <div className="rounded-xl border border-primary/20 bg-primary/5 p-4">
                                <p className="text-sm font-bold text-primary mb-2">Interview prête</p>
                                <p className="text-xs text-gray-700">Le candidat verra uniquement un bouton de lancement, sans URL affichée.</p>
                                <div className="flex flex-wrap gap-2 mt-3">
                                    <Button
                                        type="button"
                                        size="sm"
                                        onClick={() => window.open(scheduledInterviewLink, '_blank')}
                                        className="inline-flex items-center gap-2"
                                    >
                                        <ExternalLink className="w-4 h-4" />
                                        Lancer l'entretien
                                    </Button>
                                </div>
                            </div>
                        )}

                        <div className="flex justify-end gap-3 pt-4 border-t">
                            <Button type="button" variant="outline" onClick={() => setShowInterviewModal(false)}>Fermer</Button>
                            <Button type="submit" disabled={submitting}>
                                {submitting ? 'Planification...' : 'Planifier'}
                            </Button>
                        </div>
                    </form>
                </Modal>
                    <CVAnalysisModal 
                        isOpen={showAnalysisModal} 
                        onClose={() => setShowAnalysisModal(false)} 
                        candidate={selectedAnalysisCandidate} 
                    />
                    <InterviewDetailsModal 
                        isOpen={showInterviewDetailsModal} 
                        onClose={() => setShowInterviewDetailsModal(false)} 
                        candidate={selectedInterviewTranscript} 
                    />
                </div>
            </ProtectedRoute>
        );
    }

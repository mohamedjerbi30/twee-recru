'use client';
import { useState, useEffect, useCallback } from 'react';
import { 
  GraduationCap, 
  Users, 
  Plus, 
  CheckCircle2, 
  Clock, 
  Calendar,
  Building2,
  FileText,
  Briefcase,
  Search,
  MapPin,
  Trash2,
  Edit,
  ChevronRight,
  ExternalLink,
  Mail,
  Phone,
  BrainCircuit,
  Eye,
  RefreshCw,
  UserCheck,
  UserX,
  ArrowRight,
  BookOpen,
  School,
  GraduationCap as GradIcon,
  BarChart3
} from 'lucide-react';
import InterviewDetailsModal from '@/components/InterviewDetailsModal';
import AcceptInternModal from '@/components/AcceptInternModal';
import internshipService, { 
  InternshipOffer, 
  InternshipApplication, 
  INTERNSHIP_STATUS_LABELS 
} from '@/services/internshipService';
import { Card, Badge, Button, Input, Modal, Table } from '@/components/UI';
import { ModuleHeader, ModuleStats, ModuleFilters, ModuleTabs } from '@/components/ModuleUI';
import ProtectedRoute from '@/components/ProtectedRoute';
import CVAnalysisModal from '@/components/CVAnalysisModal';

const APP_STATUS_COLORS: Record<string, 'default' | 'success' | 'warning' | 'danger' | 'info'> = {
  NEW: 'info',
  CV_ANALYSIS: 'warning',
  REVIEWING: 'warning',
  INTERVIEW: 'info',
  INTERVIEW_COMPLETED: 'success',
  INTERVIEW_ABANDONED: 'danger',
  RETAINED: 'success',
  HR_INTERVIEW: 'info',
  ACCEPTED: 'success',
  REJECTED: 'danger',
};

const OFFER_STATUS_COLORS: Record<string, 'success' | 'danger' | 'default'> = {
  OPEN: 'success',
  CLOSED: 'danger',
  DRAFT: 'default',
};

const INTERNSHIP_TYPES = [
  { label: 'Stage PFE', value: 'stage pfe' },
  { label: "Stage d'été", value: "stage d'ete" },
  { label: 'Stage Ouvrier', value: 'stage ouvrier' },
  { label: 'Stage Ingénieur', value: 'stage ingenieur' },
];

type InternshipDetails = {
  subject?: string;
  university?: string;
  level?: string;
  specialty?: string;
  startDate?: string;
  endDate?: string;
};

type InternshipApplicationView = Omit<InternshipApplication, 'status'> & {
  status: string;
  totalScore?: number;
  internshipDetails?: InternshipDetails;
};

export default function StagesPage() {
  type CandidateFormState = {
    firstName: string;
    lastName: string;
    email: string;
    phone: string;
    status: string;
  };

  const [activeTab, setActiveTab] = useState<'candidatures' | 'stagiaires' | 'offres'>('candidatures');
  const [applications, setApplications] = useState<InternshipApplicationView[]>([]);
  const [offers, setOffers] = useState<InternshipOffer[]>([]);
  const [stats, setStats] = useState({ totalOffers: 0, openOffers: 0, totalApps: 0, retained: 0, avgScore: 0 });
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [search, setSearch] = useState('');
  
  // Offer UI States
  const [showOfferModal, setShowOfferModal] = useState(false);
  const [editingOfferId, setEditingOfferId] = useState<string | null>(null);
  const [offerForm, setOfferForm] = useState({
    title: '', department: 'Engineering', internshipType: 'stage pfe', description: '', requiredSkills: '', location: 'Sousse, Tunisie'
  });

  // Candidate UI States (Edit)
  const [showCandidateModal, setShowCandidateModal] = useState(false);
  const [editingCandidateId, setEditingCandidateId] = useState<string | null>(null);
  const [candidateForm, setCandidateForm] = useState<CandidateFormState>({
    firstName: '', lastName: '', email: '', phone: '', status: 'NEW'
  });

  const [selectedAnalysisCandidate, setSelectedAnalysisCandidate] = useState<any | null>(null);
  const [showAnalysisModal, setShowAnalysisModal] = useState(false);
  const [selectedInterviewForDetails, setSelectedInterviewForDetails] = useState<InternshipApplicationView | null>(null);
  const [showInterviewDetailsModal, setShowInterviewDetailsModal] = useState(false);

  // AI Interview scheduling UI
  const [showInterviewModal, setShowInterviewModal] = useState(false);
  const [scheduleApplicationId, setScheduleApplicationId] = useState<string | null>(null);
  const [scheduleMode, setScheduleMode] = useState<'VOICE' | 'TEXT'>('VOICE');
  const [scheduleLanguage, setScheduleLanguage] = useState<'fr' | 'en'>('fr');
  const [scheduleCvFocus, setScheduleCvFocus] = useState<'SKILLS_FIRST' | 'EXPERIENCE_FIRST' | 'EDUCATION_FIRST'>('SKILLS_FIRST');
  const [scheduleJobDescription, setScheduleJobDescription] = useState('');
  const [scheduleInterviewerBrief, setScheduleInterviewerBrief] = useState('');
  const [scheduledAt, setScheduledAt] = useState('');
  const [scheduledInterviewLink, setScheduledInterviewLink] = useState('');
  const [applicationInterviewLanguages, setApplicationInterviewLanguages] = useState<Record<string, 'fr' | 'en'>>({});

  // Accept Intern UI States
  const [showAcceptModal, setShowAcceptModal] = useState(false);
  const [acceptCandidateId, setAcceptCandidateId] = useState<string | null>(null);
  const [acceptCandidateName, setAcceptCandidateName] = useState('');
  const [acceptInitialData, setAcceptInitialData] = useState<any>({ subject: '', university: '', level: '', specialty: '' });

  // Manual Application State
  const [showApplyForm, setShowApplyForm] = useState(false);
  const [applyForm, setApplyForm] = useState({
    firstName: '', lastName: '', email: '', phone: '', jobId: '', motivation: ''
  });
  const [cvFile, setCvFile] = useState<File | null>(null);

  const fetchData = useCallback(async () => {
    try {
      setLoading(true);
      const [appsRes, offersRes, statsRes] = await Promise.all([
        internshipService.getAllApplications({}),
        internshipService.getOffers({}),
        internshipService.getStats(),
      ]);
      setApplications(appsRes.data as InternshipApplicationView[]);
      setOffers(offersRes.data || []);
      setStats(statsRes.data);
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { fetchData(); }, [fetchData]);

  // Added 8s refresh for transitional statuses
  useEffect(() => {
    const hasTransitional = applications.some(a => 
      a.status === 'CV_ANALYSIS' || 
      a.status === 'INTERVIEW' ||
      (a.cvAnalysis?.status === 'IN_PROGRESS')
    );

    if (hasTransitional) {
      const timer = setTimeout(() => {
        fetchData();
      }, 8000);
      return () => clearTimeout(timer);
    }
  }, [applications, fetchData]);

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

  // Offer Handlers
  const handleCreateOrUpdateOffer = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSubmitting(true);
      const payload: any = {
        ...offerForm,
        requiredSkills: offerForm.requiredSkills.split(',').map(s => s.trim()).filter(Boolean)
      };

      if (editingOfferId) {
        await internshipService.updateOffer(editingOfferId, payload);
      } else {
        await internshipService.createOffer(payload);
      }
      
      setShowOfferModal(false);
      setEditingOfferId(null);
      setOfferForm({ title: '', department: 'Engineering', internshipType: 'stage pfe', description: '', requiredSkills: '', location: 'Sousse, Tunisie' });
      fetchData();
    } catch (err: unknown) { alert('Erreur : ' + (err as Error).message); }
    finally { setSubmitting(false); }
  };

  const handleEditOffer = (offer: InternshipOffer) => {
    setOfferForm({
      title: offer.title,
      department: offer.department,
      internshipType: offer.internshipType || 'stage pfe',
      description: offer.description || '',
      requiredSkills: (offer.requiredSkills || []).join(', '),
      location: offer.location || 'Sousse, Tunisie'
    });
    setEditingOfferId(offer._id);
    setShowOfferModal(true);
  };

  const toggleOfferStatus = async (id: string, currentStatus: string) => {
    try {
      const newStatus = currentStatus === 'OPEN' ? 'CLOSED' : 'OPEN';
      await internshipService.changeStatus(id, newStatus);
      fetchData();
    } catch (err: unknown) { alert('Erreur : ' + (err as Error).message); }
  };

  const handleDeleteOffer = async (id: string) => {
    if (!confirm('Vouloir supprimer cette offre de stage ?')) return;
    try {
      await internshipService.deleteOffer(id);
      fetchData();
    } catch (err: unknown) { alert('Erreur : ' + (err as Error).message); }
  };

  // Candidate Handlers
  const handleEditCandidate = (app: InternshipApplicationView) => {
    setCandidateForm({
      firstName: app.firstName,
      lastName: app.lastName,
      email: app.email,
      phone: app.phone || '',
      status: app.status
    });
    setEditingCandidateId(app._id);
    setShowCandidateModal(true);
  };

  const handleUpdateCandidate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCandidateId) return;
    try {
      setSubmitting(true);
      await internshipService.updateApplication(editingCandidateId, candidateForm as any);
      setShowCandidateModal(false);
      setEditingCandidateId(null);
      fetchData();
    } catch (err: unknown) { alert('Erreur : ' + (err as Error).message); }
    finally { setSubmitting(false); }
  };

  const handleDeleteCandidate = async (id: string) => {
    if (!confirm('Supprimer cette candidature ?')) return;
    try {
      await internshipService.deleteApplication(id);
      fetchData();
    } catch (err: unknown) { alert('Erreur : ' + (err as Error).message); }
  };

  const handleViewAnalysis = (app: InternshipApplicationView) => {
    setSelectedAnalysisCandidate(app);
    setShowAnalysisModal(true);
  };

  const handleUpdateStatus = async (id: string, newStatus: string, extraData: any = {}) => {
    try {
      setSubmitting(true);
      await internshipService.updateApplication(id, { status: newStatus, ...extraData });
      fetchData();
    } catch (err: unknown) { alert('Erreur : ' + (err as Error).message); }
    finally { setSubmitting(false); }
  };

  const openAcceptModal = (app: InternshipApplicationView) => {
    setAcceptCandidateId(app._id);
    setAcceptCandidateName(`${app.firstName} ${app.lastName}`);
    setAcceptInitialData({
      subject: typeof app.jobId === 'object' ? app.jobId.title : '',
      university: app.cvAnalysis?.education || '', // Fallback or extracted university
      level: '',
      specialty: ''
    });
    setShowAcceptModal(true);
  };

  const handleConfirmAccept = async (details: any) => {
    if (!acceptCandidateId) return;
    try {
      setSubmitting(true);
      await internshipService.updateApplication(acceptCandidateId, {
        status: 'ACCEPTED',
        internshipDetails: details
      } as any);
      setShowAcceptModal(false);
      setAcceptCandidateId(null);
      fetchData();
      setActiveTab('stagiaires');
    } catch (err: unknown) { alert('Erreur : ' + (err as Error).message); }
    finally { setSubmitting(false); }
  };

  const openInterviewScheduler = (app: InternshipApplicationView) => {
    const now = new Date(Date.now() + 60 * 60 * 1000);
    const localIso = new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
    const internship = typeof app.jobId === 'object' ? app.jobId : null;
    const preferredLanguage = applicationInterviewLanguages[app._id] || 'fr';

    setScheduleApplicationId(app._id);
    setScheduleMode('VOICE');
    setScheduleLanguage(preferredLanguage);
    setScheduleCvFocus('SKILLS_FIRST');
    setScheduleJobDescription((internship?.description || '').trim());
    setScheduleInterviewerBrief('');
    setScheduledAt(localIso);
    setScheduledInterviewLink('');
    setShowInterviewModal(true);
  };

  const toggleApplicationInterviewLanguage = async (app: InternshipApplicationView) => {
    const current = applicationInterviewLanguages[app._id] || app.interviewLanguage || 'fr';
    const nextLanguage = current === 'fr' ? 'en' : 'fr';

    setApplicationInterviewLanguages((prev) => ({
      ...prev,
      [app._id]: nextLanguage,
    }));

    if (app.status !== 'INTERVIEW' || !app.interviewScheduledAt) {
      return;
    }

    try {
      await internshipService.scheduleInterview(app._id, {
        scheduledAt: app.interviewScheduledAt,
        mode: app.interviewMode || 'VOICE',
        language: nextLanguage,
        cvFocus: 'SKILLS_FIRST',
        jobDescriptionOverride: typeof app.jobId === 'object' && app.jobId ? app.jobId.description || '' : '',
        interviewerBrief: '',
      });
      await fetchData();
    } catch (error) {
      console.error('Failed to reschedule interview language:', error);
      setApplicationInterviewLanguages((prev) => ({
        ...prev,
        [app._id]: current,
      }));
      alert('Impossible de mettre à jour la langue de l\'entretien.');
    }
  };

  const handleScheduleInterview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!scheduleApplicationId) return;
    if (!scheduledAt) {
      alert('Veuillez renseigner la date de planification');
      return;
    }

    try {
      setSubmitting(true);
      const res = await internshipService.scheduleInterview(scheduleApplicationId, {
        scheduledAt,
        mode: scheduleMode,
        language: scheduleLanguage,
        cvFocus: scheduleCvFocus,
        jobDescriptionOverride: scheduleJobDescription,
        interviewerBrief: scheduleInterviewerBrief,
      });

      setScheduledInterviewLink(res.data.interviewLink || '');
      await fetchData();
    } catch (err: unknown) {
      alert('Erreur planification interview IA: ' + (err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitApplication = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cvFile) { alert('Veuillez sélectionner un CV (PDF)'); return; }
    if (!applyForm.jobId) { alert('Veuillez sélectionner une offre'); return; }
    
    try {
      setSubmitting(true);
      const formData = new FormData();
      Object.entries(applyForm).forEach(([k, v]) => formData.append(k, v));
      formData.append('cv', cvFile);

      await internshipService.applyForInternship(applyForm.jobId, formData);
      
      alert('✅ Candidature ajoutée avec succès !');
      setShowApplyForm(false);
      setApplyForm({ firstName: '', lastName: '', email: '', phone: '', jobId: '', motivation: '' });
      setCvFile(null);
      fetchData();
    } catch (err: unknown) {
      alert('Erreur : ' + (err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  const filteredApps = applications.filter(item => {
    if (item.status === 'ACCEPTED') return false;
    const fullName = `${item.firstName} ${item.lastName}`.toLowerCase();
    return fullName.includes(search.toLowerCase());
  });

  const activeInterns = applications.filter(item => {
    if (item.status !== 'ACCEPTED') return false;
    const fullName = `${item.firstName} ${item.lastName}`.toLowerCase();
    return fullName.includes(search.toLowerCase());
  });

  const filteredOffers = offers.filter(o => {
    return o.title.toLowerCase().includes(search.toLowerCase());
  });

  const selectedInterviewApplication = scheduleApplicationId
    ? applications.find((app) => app._id === scheduleApplicationId) || null
    : null;

  const isInterviewTokenValid = (app: InternshipApplicationView) => {
    if (!app.interviewToken) return false;
    if (!app.interviewTokenExpiry) return true;

    const expiryTime = new Date(app.interviewTokenExpiry).getTime();
    return Number.isFinite(expiryTime) && expiryTime > Date.now();
  };

  return (
    <ProtectedRoute>
      <div className="min-h-screen bg-gray-50/50">
        <ModuleHeader
          title="Gestion des Stages"
          description="Gérez les offres de stages (PFE, Été, etc.) et les candidatures"
          icon={<Briefcase />}
          actions={
            <div className="flex gap-3">
               <Button variant="outline" onClick={() => setShowApplyForm(!showApplyForm)} className="bg-white/10 text-white border-white/20 hover:bg-white/20">
                  {showApplyForm ? 'Annuler' : 'Nouveau Candidat'}
               </Button>
               <Button onClick={() => {
                 setEditingOfferId(null);
                 setOfferForm({ title: '', department: 'Engineering', internshipType: 'stage pfe', description: '', requiredSkills: '', location: 'Sousse, Tunisie' });
                 setShowOfferModal(true);
               }} className="shadow-lg">
                 <Plus className="w-5 h-5 mr-2" /> Publier une offre
               </Button>
            </div>
          }
          stats={
            <ModuleStats
              loading={loading}
              stats={[
                { label: 'Offres de stages', value: stats.totalOffers, icon: <Briefcase /> },
                { label: 'Candidatures', value: stats.totalApps, icon: <GraduationCap /> },
                { label: 'Score AI Moyen', value: `${stats.avgScore}%`, icon: <BarChart3 /> },
                { label: 'Stagiaires Actifs', value: stats.retained, icon: <CheckCircle2 /> },
              ]}
            />
          }
        />

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          
          {/* Formulaire de candidature (Manuel) */}
          {showApplyForm && (
            <Card className="p-8 mb-8 border-2 border-primary/10 animate-fade-in bg-white shadow-xl">
              <h2 className="text-2xl font-bold mb-6 flex items-center gap-3">
                <span className="p-2 bg-primary/10 rounded-lg"><Plus className="text-primary w-6 h-6" /></span>
                Ajouter un Candidat Manuellement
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
                    <label className="block text-sm font-bold text-gray-700 mb-2">Offre de Stage *</label>
                    <select className="w-full px-4 py-2 border border-gray-300 rounded-lg bg-white" value={applyForm.jobId} onChange={e => setApplyForm({ ...applyForm, jobId: e.target.value })} required>
                      <option value="">Sélectionner une offre...</option>
                      {offers.filter(o => o.status === 'OPEN').map(o => (
                        <option key={o._id} value={o._id}>{o.title} ({o.internshipType})</option>
                      ))}
                    </select>
                    {offers.filter(o => o.status === 'OPEN').length === 0 && (
                      <p className="text-xs text-amber-600 mt-2 font-medium">⚠️ Aucune offre ouverte actuellement.</p>
                    )}
                  </div>
                  <div>
                    <label className="block text-sm font-bold text-gray-700 mb-2">CV (Format PDF uniquement) *</label>
                    <input type="file" accept=".pdf" className="w-full px-3 py-1.5 border border-gray-300 rounded-lg text-sm" onChange={e => setCvFile(e.target.files?.[0] || null)} required />
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-bold text-gray-700 mb-2">Motivation / Message (Optionnel)</label>
                  <textarea 
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary/20 outline-none" 
                    rows={3} 
                    value={applyForm.motivation} 
                    onChange={e => setApplyForm({ ...applyForm, motivation: e.target.value })} 
                    placeholder="Pourquoi ce candidat ? Compétences clés..."
                  />
                </div>
                <div className="flex gap-3 pt-4 border-t">
                  <Button type="submit" disabled={submitting} size="lg">{submitting ? 'Envoi en cours…' : 'Ajouter le candidat'}</Button>
                  <Button type="button" variant="outline" size="lg" onClick={() => setShowApplyForm(false)}>Annuler</Button>
                </div>
              </form>
            </Card>
          )}
          
          <ModuleTabs
            activeTab={activeTab}
            onTabChange={(id) => setActiveTab(id as any)}
            tabs={[
              { id: 'candidatures', label: 'Candidats', count: filteredApps.length },
              { id: 'stagiaires', label: 'Stagiaires', count: activeInterns.length },
              { id: 'offres', label: 'Offres de Stages', count: offers.length }
            ]}
          />

          <ModuleFilters
            search={search}
            onSearchChange={setSearch}
            searchPlaceholder={activeTab === 'offres' ? "Rechercher une offre..." : "Rechercher un candidat..."}
          />

          {loading ? (
            <div className="p-20 text-center"><div className="animate-spin w-10 h-10 border-4 border-primary border-t-transparent rounded-full mx-auto" /></div>
          ) : activeTab === 'candidatures' ? (
             <Card className="overflow-hidden border-none shadow-xl bg-white rounded-2xl">
                 {filteredApps.length === 0 ? (
                   <div className="p-20 text-center text-gray-400 font-bold italic">Aucune candidature trouvée.</div>
                 ) : (
                   <Table headers={['Candidat', 'Poste Visé', 'Date de Dépôt', 'Score CV', 'Score ITW', 'Score Total (IA)', 'Statut', 'Actions']}>
                     {filteredApps.map((item) => (
                       <tr key={item._id} className="group hover:bg-gray-50/50 transition-colors">
                         <td className="px-6 py-4">
                           <div className="flex items-center">
                             <div className="w-10 h-10 bg-linear-to-br from-primary/10 to-primary/20 rounded-xl flex items-center justify-center mr-3 font-bold text-primary">
                               {item.firstName[0]}{item.lastName[0]}
                             </div>
                             <div>
                               <div className="font-bold text-gray-900">{item.firstName} {item.lastName}</div>
                               <div className="text-xs text-gray-500">{item.email}</div>
                             </div>
                           </div>
                         </td>
                         <td className="px-6 py-4">
                            <div className="text-sm font-bold text-gray-700">
                              {typeof item.jobId === 'object' && item.jobId ? item.jobId.title : 'Stage'}
                            </div>
                            <div className="text-[10px] text-primary font-black uppercase tracking-widest bg-primary/5 px-2 py-0.5 rounded-md inline-block mt-1">
                              {typeof item.jobId === 'object' && item.jobId ? (item.jobId.internshipType || 'PFE') : 'PFE'}
                            </div>
                         </td>
                         <td className="px-6 py-4 text-sm font-semibold text-gray-600">
                            {new Date(item.appliedAt).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })}
                         </td>
                         <td className="px-6 py-4">
                            {item.cvAnalysis?.matchingScore !== undefined ? (
                              <div className="flex items-center gap-2">
                                <Badge variant="info" className="bg-primary/5 text-primary border-primary/20 font-bold">
                                  {item.cvAnalysis.matchingScore}%
                                </Badge>
                                <button 
                                  onClick={() => { setSelectedAnalysisCandidate(item); setShowAnalysisModal(true); }}
                                  className="p-1 text-primary hover:bg-primary/10 rounded-lg transition-colors"
                                  title="Détails CV"
                                >
                                  <BrainCircuit className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            ) : (
                              <Badge variant="default" className="bg-gray-50 text-gray-400 border-none text-[10px]">
                                {item.cvAnalysis?.status === 'IN_PROGRESS' ? '⏳ Analyse...' : '—'}
                              </Badge>
                            )}
                         </td>
                         <td className="px-6 py-4">
                            {item.interviewReport?.score !== undefined ? (
                              <div className="flex items-center gap-2">
                                <Badge variant="info" className="bg-secondary/5 text-secondary border-secondary/20 font-black">
                                  {item.interviewReport.score}%
                                </Badge>
                                <button 
                                  onClick={() => { setSelectedInterviewForDetails(item); setShowInterviewDetailsModal(true); }}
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
                         <td>
                            {item.totalScore !== undefined && item.totalScore > 0 ? (
                              <div className="flex items-center gap-3">
                                <div className="flex-1 min-w-[50px] bg-gray-100 rounded-full h-1.5 overflow-hidden">
                                  <div className={`h-1.5 rounded-full ${item.totalScore >= 80 ? 'bg-green-500 shadow-[0_0_8px_rgba(34,197,94,0.3)]' : item.totalScore >= 60 ? 'bg-amber-500' : 'bg-red-500'}`}
                                    style={{ width: `${item.totalScore}%` }} />
                                </div>
                                <span className="font-extrabold text-primary text-sm">{Math.round(item.totalScore)}%</span>
                              </div>
                            ) : (
                              <span className="text-gray-300 italic text-[10px] uppercase font-bold tracking-tighter">Attente ITW</span>
                            )}
                         </td>
                         <td className="px-6 py-4 items-center justify-center">
                           <Badge variant={APP_STATUS_COLORS[item.status] || 'default'}>
                             {INTERNSHIP_STATUS_LABELS[item.status] || item.status}
                           </Badge>
                         </td>
                         <td className="px-6 py-4">
                           <div className="flex gap-2">
                             {item.cvAnalysis?.status === 'COMPLETED' && item.status === 'REVIEWING' && !item.interviewReport?.score && (
                               <Button size="sm" onClick={() => openInterviewScheduler(item)} className="px-2 py-1 flex items-center gap-1 min-w-0">
                                  <BrainCircuit className="w-3.5 h-3.5" />
                                  <span className="text-[10px] font-black uppercase">IA</span>
                                </Button>
                             )}
                             
                             <button
                               type="button"
                               onClick={() => { void toggleApplicationInterviewLanguage(item); }}
                               className={`min-w-9 px-2 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all border ${
                                 (applicationInterviewLanguages[item._id] || 'fr') === 'fr'
                                   ? 'bg-primary/10 text-primary border-primary/20 hover:bg-primary/15'
                                   : 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                               }`}
                               title="Choisir la langue de l'interview"
                             >
                               {(applicationInterviewLanguages[item._id] || 'fr').toUpperCase()}
                             </button>

                             {item.status === 'INTERVIEW' && item.interviewToken && isInterviewTokenValid(item) && (
                               <Button
                                 size="sm"
                                 variant="success"
                                 onClick={() => window.open(`/interview/${item.interviewToken}`, '_blank')}
                               >
                                 Lancer
                               </Button>
                             )}

                             {/* Actions RH (Post-ITW) */}
                             {(item.status === 'INTERVIEW_COMPLETED' || item.status === 'INTERVIEW_ABANDONED' || (item.totalScore !== undefined && item.totalScore > 0)) && (
                               <div className="flex gap-1 border-l pl-2 ml-1 items-center">
                                 <Button 
                                   size="sm" 
                                   variant="success" 
                                   className="px-2 py-1.5 flex items-center justify-center min-w-0" 
                                   onClick={() => handleUpdateStatus(item._id, 'HR_INTERVIEW')}
                                 >
                                   <ArrowRight className="w-4 h-4" />
                                 </Button>
                                 <Button 
                                   size="sm" 
                                   className="px-2 py-1.5 flex items-center justify-center min-w-0 bg-emerald-600 hover:bg-emerald-700 font-bold text-white shadow-sm" 
                                   onClick={() => openAcceptModal(item)}
                                 >
                                   <UserCheck className="w-4 h-4 text-white" />
                                   <span className="text-[9px] ml-0.5">ACCEPT</span>
                                 </Button>
                                 <Button 
                                   size="sm" 
                                   variant="danger" 
                                   className="px-2 py-1.5 flex items-center justify-center min-w-0" 
                                   onClick={() => handleUpdateStatus(item._id, 'REJECTED')}
                                 >
                                   <UserX className="w-4 h-4" />
                                 </Button>
                               </div>
                             )}

                             <div className="flex items-center gap-1">
                               <a 
                                 href={item.cvUrl} 
                                 target="_blank" 
                                 rel="noopener noreferrer"
                                 className="p-1.5 text-gray-500 hover:bg-gray-50 rounded-lg transition-colors"
                                 title="Voir CV"
                               >
                                 <FileText className="w-4 h-4" />
                               </a>
                               <button onClick={() => handleEditCandidate(item)} className="p-1.5 text-blue-500 hover:bg-blue-50 rounded-lg">
                                 <Edit className="w-4 h-4" />
                               </button>
                               <button onClick={() => handleDeleteCandidate(item._id)} className="p-1.5 text-red-500 hover:bg-red-50 rounded-lg">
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
           ) : activeTab === 'stagiaires' ? (
              <Card className="overflow-hidden border-none shadow-xl bg-white rounded-2xl">
                {activeInterns.length === 0 ? (
                  <div className="p-20 text-center text-gray-400 font-bold italic">Aucun stagiaire actif pour le moment.</div>
                ) : (
                  <Table headers={['Stagiaire', 'Sujet du Stage', 'Période', 'Faculté / Ecole', 'Niveau / Spécialité', 'Actions']}>
                    {activeInterns.map((item) => (
                      <tr key={item._id} className="group hover:bg-gray-50/50 transition-colors">
                        <td className="px-6 py-4">
                          <div className="flex items-center">
                            <div className="w-10 h-10 bg-emerald-100 rounded-xl flex items-center justify-center mr-3 font-bold text-emerald-600">
                              {item.firstName[0]}{item.lastName[0]}
                            </div>
                            <div>
                              <div className="font-bold text-gray-900">{item.firstName} {item.lastName}</div>
                              <div className="text-xs text-gray-500">{item.email}</div>
                            </div>
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <div className="text-sm font-bold text-gray-700 max-w-[250px] truncate" title={item.internshipDetails?.subject}>
                            {item.internshipDetails?.subject || 'Sujet non défini'}
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <div className="flex flex-col gap-1">
                            <span className="text-[10px] font-black text-emerald-600 uppercase tracking-widest bg-emerald-50 px-2 py-0.5 rounded-md inline-block">
                              Du: {item.internshipDetails?.startDate ? new Date(item.internshipDetails.startDate).toLocaleDateString('fr-FR') : '—'}
                            </span>
                            <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest bg-gray-50 px-2 py-0.5 rounded-md inline-block">
                              Au: {item.internshipDetails?.endDate ? new Date(item.internshipDetails.endDate).toLocaleDateString('fr-FR') : '—'}
                            </span>
                          </div>
                        </td>
                        <td className="px-6 py-4">
                           <div className="flex items-center gap-2 text-sm font-bold text-gray-600">
                             <School className="w-4 h-4 text-gray-400" />
                             {item.internshipDetails?.university || '—'}
                           </div>
                        </td>
                        <td className="px-6 py-4 text-sm font-semibold text-gray-600">
                           <div className="flex flex-col">
                              <span>{item.internshipDetails?.level || '—'}</span>
                              <span className="text-xs text-primary font-bold">{item.internshipDetails?.specialty || '—'}</span>
                           </div>
                        </td>
                        <td className="px-6 py-4">
                           <div className="flex gap-2">
                             <a href={item.cvUrl} target="_blank" rel="noopener noreferrer" className="p-1.5 text-gray-500 hover:bg-gray-50 rounded-lg">
                               <FileText className="w-4 h-4" />
                             </a>
                             <button onClick={() => handleDeleteCandidate(item._id)} className="p-1.5 text-red-500 hover:bg-red-50 rounded-lg">
                               <Trash2 className="w-4 h-4" />
                             </button>
                           </div>
                        </td>
                      </tr>
                    ))}
                  </Table>
                )}
              </Card>
           ) : (
             // OFFRES GRID
             filteredOffers.length === 0 ? (
               <div className="p-20 text-center bg-white rounded-2xl border-none shadow-xl font-bold text-gray-400 italic">Aucune offre publiée.</div>
             ) : (
               <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                 {filteredOffers.map((offer) => (
                   <Card key={offer._id} className="p-6 relative group border-none shadow-lg hover:shadow-2xl transition-all bg-white hover:-translate-y-1">
                      <div className="absolute top-4 right-4 opacity-0 group-hover:opacity-100 transition-opacity flex gap-1 z-10">
                         <button onClick={() => handleEditOffer(offer)} className="p-2 bg-white text-blue-600 rounded-lg shadow-sm border border-blue-50 hover:bg-blue-50"><Edit className="w-4 h-4" /></button>
                         <button onClick={() => handleDeleteOffer(offer._id)} className="p-2 bg-white text-red-600 rounded-lg shadow-sm border border-red-50 hover:bg-red-50"><Trash2 className="w-4 h-4" /></button>
                      </div>

                      <div className="flex items-center gap-2 mb-4">
                         <Badge variant={OFFER_STATUS_COLORS[offer.status] || 'default'} className="uppercase text-[10px] tracking-widest font-black">
                            {offer.status === 'OPEN' ? 'Active' : offer.status === 'CLOSED' ? 'Clôturée' : 'Brouillon'}
                         </Badge>
                         <span className="text-[10px] font-black text-primary uppercase tracking-widest bg-primary/5 px-2 py-0.5 rounded">
                           {offer.internshipType || 'Stage PFE'}
                         </span>
                      </div>

                      <h3 className="font-black text-gray-900 text-xl mb-1 leading-tight group-hover:text-primary transition-colors">{offer.title}</h3>
                      <p className="text-sm font-bold text-gray-500 mb-4">{offer.department}</p>
                      
                      <div className="flex flex-wrap gap-1.5 mb-6">
                         {offer.requiredSkills?.map((s, i) => (
                           <span key={i} className="px-2 py-1 bg-gray-50 text-gray-400 rounded text-[10px] font-bold border border-gray-100 italic">#{s}</span>
                         ))}
                      </div>

                      <div className="pt-5 border-t border-gray-50 flex justify-between items-center">
                         <Button size="sm" variant={offer.status === 'OPEN' ? 'outline' : 'primary'} onClick={() => toggleOfferStatus(offer._id, offer.status)} className="font-black">
                           {offer.status === 'OPEN' ? 'Clôturer' : 'Ouvrir l\'offre'}
                         </Button>
                         <ChevronRight className="w-5 h-5 text-gray-200 group-hover:text-primary group-hover:translate-x-1 transition-all" />
                      </div>
                   </Card>
                 ))}
               </div>
             )
          )}
        </div>

        {/* Modal Créer/Modifier Offre */}
        <Modal isOpen={showOfferModal} onClose={() => setShowOfferModal(false)} title={editingOfferId ? "Modifier l'offre de stage" : "Nouvelle Offre de Stage"}>
           <form onSubmit={handleCreateOrUpdateOffer} className="space-y-6 pt-2">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                 <Input label="Titre du stage *" value={offerForm.title} onChange={(e: any) => setOfferForm({ ...offerForm, title: e.target.value })} required placeholder="ex: Développeur Fullstack React" />
                 <div>
                    <label className="block text-[10px] font-black text-gray-700 mb-2 uppercase tracking-widest">Type de Stage</label>
                    <select className="w-full px-4 py-2.5 border border-gray-300 rounded-xl outline-none font-bold bg-gray-50" value={offerForm.internshipType} onChange={e => setOfferForm({ ...offerForm, internshipType: e.target.value })}>
                       {INTERNSHIP_TYPES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
                    </select>
                 </div>
                 <div>
                    <label className="block text-[10px] font-black text-gray-700 mb-2 uppercase tracking-widest">Département</label>
                    <select className="w-full px-4 py-2.5 border border-gray-300 rounded-xl outline-none font-bold bg-gray-50" value={offerForm.department} onChange={e => setOfferForm({ ...offerForm, department: e.target.value })}>
                       {['Engineering', 'Product', 'HR', 'Finance', 'Marketing', 'Sales', 'Operations'].map(d => <option key={d} value={d}>{d}</option>)}
                    </select>
                 </div>
                 <Input label="Lieu" value={offerForm.location} onChange={(e: any) => setOfferForm({ ...offerForm, location: e.target.value })} />
                 <div className="md:col-span-2">
                    <Input label="Compétences (virgules)" value={offerForm.requiredSkills} onChange={(e: any) => setOfferForm({ ...offerForm, requiredSkills: e.target.value })} placeholder="React, Node.js..." />
                 </div>
              </div>
              <div>
                 <label className="block text-[10px] font-black text-gray-700 mb-2 uppercase tracking-widest">Description & Mission</label>
                 <textarea className="w-full px-4 py-3 border border-gray-300 rounded-xl outline-none focus:ring-2 focus:ring-primary/20 min-h-[120px] font-medium" value={offerForm.description} onChange={e => setOfferForm({ ...offerForm, description: e.target.value })} />
              </div>
              <div className="flex gap-4 pt-8 border-t">
                 <Button type="submit" disabled={submitting} className="flex-1">
                    {submitting ? 'Traitement...' : (editingOfferId ? 'Sauvegarder' : 'Publier le Stage')}
                 </Button>
                 <Button type="button" variant="outline" onClick={() => setShowOfferModal(false)} className="flex-1 bg-white">Annuler</Button>
              </div>
           </form>
        </Modal>

        {/* Modal Modifier Candidat */}
        <Modal isOpen={showCandidateModal} onClose={() => setShowCandidateModal(false)} title="Éditer Candidature">
           <form onSubmit={handleUpdateCandidate} className="space-y-6 pt-2">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                 <Input label="Prénom *" value={candidateForm.firstName} onChange={(e: any) => setCandidateForm({ ...candidateForm, firstName: e.target.value })} required />
                 <Input label="Nom *" value={candidateForm.lastName} onChange={(e: any) => setCandidateForm({ ...candidateForm, lastName: e.target.value })} required />
                 <Input label="Email *" type="email" value={candidateForm.email} onChange={(e: any) => setCandidateForm({ ...candidateForm, email: e.target.value })} required />
                 <Input label="Téléphone" value={candidateForm.phone} onChange={(e: any) => setCandidateForm({ ...candidateForm, phone: e.target.value })} />
                 <div className="md:col-span-2">
                    <label className="block text-[10px] font-black text-gray-700 mb-2 uppercase tracking-widest">Statut Candidature</label>
                    <select
                      className="w-full px-4 py-2.5 border border-gray-300 rounded-xl outline-none font-bold bg-gray-50"
                      value={candidateForm.status}
                      onChange={e => setCandidateForm({ ...candidateForm, status: e.target.value })}
                    >
                       {Object.entries(INTERNSHIP_STATUS_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                    </select>
                 </div>
              </div>
              <div className="flex gap-4 pt-8 border-t">
                 <Button type="submit" disabled={submitting} className="flex-1">
                    {submitting ? 'Mise à jour...' : 'Enregistrer les modifications'}
                 </Button>
                 <Button type="button" variant="outline" onClick={() => setShowCandidateModal(false)} className="flex-1 bg-white">Annuler</Button>
              </div>
           </form>
        </Modal>

        {/* Modal Planification Interview IA */}
        <Modal isOpen={showInterviewModal} onClose={() => setShowInterviewModal(false)} title="Planifier Interview IA (Stage)">
          <form onSubmit={handleScheduleInterview} className="space-y-5">
            {selectedInterviewApplication && (
              <div className="rounded-lg border border-primary/20 bg-primary/5 p-3 text-sm">
                <p className="font-semibold text-gray-800">
                  Candidat: {selectedInterviewApplication.firstName} {selectedInterviewApplication.lastName}
                </p>
                <p className="text-gray-700">
                  Score CV: {selectedInterviewApplication.cvAnalysis?.matchingScore ?? 'N/A'}%
                </p>
              </div>
            )}

            <div>
              <label className="block text-sm font-bold text-gray-700 mb-2">Date et heure</label>
              <input
                type="datetime-local"
                className="w-full px-4 py-2 border border-gray-300 rounded-lg"
                value={scheduledAt}
                onChange={(e) => setScheduledAt(e.target.value)}
                required
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-bold text-gray-700 mb-2">Mode</label>
                <select
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg"
                  value={scheduleMode}
                  onChange={(e) => setScheduleMode(e.target.value as 'VOICE' | 'TEXT')}
                >
                  <option value="VOICE">Voice to Voice</option>
                  <option value="TEXT">Texte</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-bold text-gray-700 mb-2">Langue</label>
                <select
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg"
                  value={scheduleLanguage}
                  onChange={(e) => setScheduleLanguage(e.target.value as 'fr' | 'en')}
                >
                  <option value="fr">Francais</option>
                  <option value="en">English</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-sm font-bold text-gray-700 mb-2">Priorite CV pour l'IA</label>
              <select
                className="w-full px-4 py-2 border border-gray-300 rounded-lg"
                value={scheduleCvFocus}
                onChange={(e) => setScheduleCvFocus(e.target.value as 'SKILLS_FIRST' | 'EXPERIENCE_FIRST' | 'EDUCATION_FIRST')}
              >
                <option value="SKILLS_FIRST">Skills First</option>
                <option value="EXPERIENCE_FIRST">Experience First</option>
                <option value="EDUCATION_FIRST">Education First</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-bold text-gray-700 mb-2">Description du stage pour l'interview</label>
              <textarea
                className="w-full px-4 py-2 border border-gray-300 rounded-lg"
                rows={3}
                value={scheduleJobDescription}
                onChange={(e) => setScheduleJobDescription(e.target.value)}
              />
            </div>

            <div>
              <label className="block text-sm font-bold text-gray-700 mb-2">Brief interviewer (optionnel)</label>
              <textarea
                className="w-full px-4 py-2 border border-gray-300 rounded-lg"
                rows={2}
                value={scheduleInterviewerBrief}
                onChange={(e) => setScheduleInterviewerBrief(e.target.value)}
                placeholder="Ex: Prioriser l'evaluation de la communication et des bases techniques"
              />
            </div>

            {scheduledInterviewLink && (
              <div className="rounded-lg border border-green-200 bg-green-50 p-3">
                <p className="text-sm font-bold text-green-700 mb-2">Interview prete</p>
                <div className="flex gap-2">
                  <Button type="button" size="sm" onClick={() => window.open(scheduledInterviewLink, '_blank')}>
                    Ouvrir
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(scheduledInterviewLink);
                        alert('Lien copie');
                      } catch {
                        alert('Impossible de copier automatiquement le lien');
                      }
                    }}
                  >
                    Copier le lien
                  </Button>
                </div>
              </div>
            )}

            <div className="flex gap-3 pt-4 border-t">
              <Button type="button" variant="outline" onClick={() => setShowInterviewModal(false)}>Fermer</Button>
              <Button type="submit" disabled={submitting}>{submitting ? 'Planification...' : 'Planifier'}</Button>
            </div>
          </form>
        </Modal>

        {/* CV Analysis Modal */}
        <CVAnalysisModal 
           isOpen={showAnalysisModal} 
           onClose={() => setShowAnalysisModal(false)} 
           candidate={selectedAnalysisCandidate} 
        />
        <InterviewDetailsModal 
          isOpen={showInterviewDetailsModal} 
          onClose={() => setShowInterviewDetailsModal(false)} 
          candidate={selectedInterviewForDetails} 
        />

        <AcceptInternModal
          isOpen={showAcceptModal}
          onClose={() => setShowAcceptModal(false)}
          onConfirm={handleConfirmAccept}
          candidateName={acceptCandidateName}
          initialData={acceptInitialData}
        />
      </div>
    </ProtectedRoute>
  );
}

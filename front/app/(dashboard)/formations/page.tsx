'use client';
import React, { useState, useEffect, useCallback } from 'react';
import { 
  Search, 
  Plus, 
  Users, 
  Calendar, 
  MapPin, 
  BookOpen, 
  ChevronDown, 
  ChevronUp, 
  UserPlus,
  Trash2,
  Edit,
  GraduationCap,
  PlayCircle,
  PauseCircle
} from 'lucide-react';
import ProtectedRoute from '@/components/ProtectedRoute';
import trainingService, { Training, TRAINING_STATUS_LABELS } from '@/services/trainingService';
import employeeService, { Employee } from '@/services/employeeService';
import { Card, Badge, Button, Input, Modal } from '@/components/UI';
import { ModuleHeader, ModuleStats, ModuleFilters } from '@/components/ModuleUI';

const STATUS_COLORS: Record<string, 'default' | 'success' | 'warning' | 'info'> = {
  UPCOMING: 'default',
  OPEN: 'success',
  CLOSED: 'warning',
  COMPLETED: 'info',
};

export default function FormationsPage() {
  const [trainings, setTrainings] = useState<Training[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [stats, setStats] = useState({ total: 0, open: 0, upcoming: 0, completed: 0, totalEnrolled: 0 });
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  
  // Modals
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [enrollModal, setEnrollModal] = useState<{ trainingId: string; title: string } | null>(null);
  const [selectedEmployee, setSelectedEmployee] = useState('');

  const [form, setForm] = useState({
    title: '', description: '', trainer: '', location: '', startDate: '', endDate: '', maxParticipants: '30', sessionsCount: '1'
  });

  const fetchData = useCallback(async () => {
    try {
      setLoading(true);
      const [trainRes, statsRes, empRes] = await Promise.all([
        trainingService.getTrainings({ status: filterStatus || undefined, search: search || undefined }),
        trainingService.getStats(),
        employeeService.getEmployees({ limit: 200 }),
      ]);
      setTrainings(trainRes.data);
      setStats(statsRes.data);
      setEmployees(empRes.data);
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  }, [filterStatus, search]);

  useEffect(() => { fetchData(); }, [fetchData]);

  const handleCreateOrUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSubmitting(true);
      const payload = {
        ...form,
        maxParticipants: parseInt(form.maxParticipants) || 30,
        sessionsCount: parseInt(form.sessionsCount) || 1,
      };

      if (editingId) {
        await trainingService.updateTraining(editingId, payload);
      } else {
        await trainingService.createTraining(payload);
      }
      setShowCreateModal(false);
      setEditingId(null);
      setForm({ title: '', description: '', trainer: '', location: '', startDate: '', endDate: '', maxParticipants: '30', sessionsCount: '1' });
      fetchData();
    } catch (err: unknown) { alert('Erreur : ' + (err as Error).message); }
    finally { setSubmitting(false); }
  };

  const toggleStatus = async (id: string, currentStatus: string) => {
    try {
      if (currentStatus === 'UPCOMING' || currentStatus === 'CLOSED') {
        await trainingService.openTraining(id);
      } else if (currentStatus === 'OPEN') {
        await trainingService.closeTraining(id);
      }
      fetchData();
    } catch (e) { alert('Erreur : ' + (e as Error).message); }
  };

  const handleEdit = (t: Training) => {
    setForm({
      title: t.title,
      description: t.description || '',
      trainer: t.trainer || '',
      location: t.location || '',
      startDate: t.startDate ? t.startDate.split('T')[0] : '',
      endDate: t.endDate ? t.endDate.split('T')[0] : '',
      maxParticipants: t.maxParticipants.toString(),
      sessionsCount: (t.sessionsCount || 1).toString()
    });
    setEditingId(t._id);
    setShowCreateModal(true);
  };

  const handleEnroll = async () => {
    if (!enrollModal || !selectedEmployee) return;
    try {
      setSubmitting(true);
      await trainingService.enrollEmployee(enrollModal.trainingId, selectedEmployee);
      setEnrollModal(null);
      setSelectedEmployee('');
      fetchData();
    } catch (err: unknown) { alert('Erreur : ' + (err as Error).message); }
    finally { setSubmitting(false); }
  };

  return (
    <ProtectedRoute>
      <div className="min-h-screen bg-gray-50/50">
        <ModuleHeader
          title="Plan de Formation"
          description="Gérez le développement des compétences de vos collaborateurs"
          icon={<BookOpen />}
          actions={
            <Button onClick={() => setShowCreateModal(true)} className="shadow-lg">
              <Plus className="w-5 h-5 mr-2" /> Nouvelle Formation
            </Button>
          }
          stats={
            <ModuleStats
              loading={loading}
              stats={[
                { label: 'Formations', value: stats.total, icon: <BookOpen /> },
                { label: 'Ouvertes', value: stats.open, icon: <Calendar /> },
                { label: 'Terminées', value: stats.completed, icon: <GraduationCap /> },
                { label: 'Total Inscrits', value: stats.totalEnrolled, icon: <Users /> },
              ]}
            />
          }
        />

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          
          <ModuleFilters
            search={search}
            onSearchChange={setSearch}
            searchPlaceholder="Rechercher une formation..."
            filters={[
              { label: "Tous les statuts", value: filterStatus, options: Object.entries(TRAINING_STATUS_LABELS).map(([k, v]) => ({ label: v, value: k })), onChange: setFilterStatus }
            ]}
          />

          <div className="space-y-6">
            {trainings.map(t => (
              <Card key={t._id} className="group hover:shadow-xl transition-all border-none bg-white overflow-hidden p-0">
                 <div className="flex flex-col md:flex-row">
                    <div className="p-8 flex-1">
                      <div className="flex items-center gap-3 mb-4">
                         <Badge variant={STATUS_COLORS[t.status] || 'default'}>
                           {TRAINING_STATUS_LABELS[t.status] || t.status}
                         </Badge>
                         <span className="text-[10px] font-extrabold text-gray-400 uppercase tracking-widest bg-gray-100 px-2 py-0.5 rounded">
                           {t.sessionsCount || 1} Séances
                         </span>
                      </div>
                      <h3 className="text-2xl font-black text-gray-900 mb-3 group-hover:text-primary transition-colors">{t.title}</h3>
                      <p className="text-gray-600 mb-6 font-medium text-sm line-clamp-2 max-w-2xl italic">"{t.description}"</p>
                      
                      <div className="grid grid-cols-2 lg:grid-cols-4 gap-8">
                         <div className="flex flex-col gap-1">
                           <span className="text-[10px] font-black text-gray-300 uppercase tracking-widest">Formateur</span>
                           <p className="font-bold text-gray-800 flex items-center gap-2"><Users className="w-4 h-4 text-primary" /> {t.trainer || 'TBD'}</p>
                         </div>
                         <div className="flex flex-col gap-1">
                           <span className="text-[10px] font-black text-gray-300 uppercase tracking-widest">Lieu</span>
                           <p className="font-bold text-gray-800 flex items-center gap-2"><MapPin className="w-4 h-4 text-primary" /> {t.location || 'Bureaux'}</p>
                         </div>
                         <div className="flex flex-col gap-1">
                           <span className="text-[10px] font-black text-gray-300 uppercase tracking-widest">Inscrits</span>
                           <p className="font-bold text-primary flex items-center gap-2">{t.participants?.length || 0} / {t.maxParticipants}</p>
                         </div>
                         <div className="flex flex-col gap-1">
                           <span className="text-[10px] font-black text-gray-300 uppercase tracking-widest">Date</span>
                           <p className="font-bold text-gray-800 flex items-center gap-2"><Calendar className="w-4 h-4 text-primary" /> {t.startDate ? new Date(t.startDate).toLocaleDateString() : 'À venir'}</p>
                         </div>
                      </div>
                    </div>
                    
                    <div className="bg-gray-50/50 p-6 md:w-72 flex flex-col justify-center gap-3 border-t md:border-t-0 md:border-l border-gray-100">
                      {(t.status === 'UPCOMING' || t.status === 'CLOSED') && (
                        <Button onClick={() => toggleStatus(t._id, t.status)} className="w-full">
                           <PlayCircle className="w-4 h-4 mr-2" /> Ouvrir Inscriptions
                        </Button>
                      )}
                      {t.status === 'OPEN' && (
                        <>
                          <Button onClick={() => setEnrollModal({ trainingId: t._id, title: t.title })} className="w-full">
                             <UserPlus className="w-4 h-4 mr-2" /> Inscrire un talent
                          </Button>
                          <Button variant="outline" onClick={() => toggleStatus(t._id, t.status)} className="w-full bg-white text-orange-600 border-orange-100 hover:bg-orange-50">
                             <PauseCircle className="w-4 h-4 mr-2" /> Clôturer
                          </Button>
                        </>
                      )}
                      <div className="flex gap-2">
                        <Button variant="outline" onClick={() => setExpandedId(expandedId === t._id ? null : t._id)} className="flex-1 bg-white">
                           {expandedId === t._id ? 'Masquer' : 'Participants'}
                        </Button>
                        <button onClick={() => handleEdit(t)} className="p-2 text-primary hover:bg-primary/5 rounded-xl transition-all border border-transparent hover:border-primary/10"><Edit className="w-5 h-5" /></button>
                      </div>
                    </div>
                 </div>
                 
                 {expandedId === t._id && (
                   <div className="p-8 border-t bg-gray-50/30 animate-in slide-in-from-top-2 duration-300">
                      <h4 className="font-black text-gray-900 mb-6 uppercase tracking-widest text-xs flex items-center gap-2">
                        <Users className="w-4 h-4 text-primary" /> Collaborateurs inscrits
                      </h4>
                      {t.participants?.length === 0 ? (
                        <p className="text-gray-400 font-bold italic py-4">Aucune inscription pour le moment.</p>
                      ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                           {t.participants.map((p, idx) => {
                             const emp = typeof p.employeeId === 'object' ? p.employeeId : null;
                             return (
                               <div key={idx} className="flex items-center gap-4 p-4 bg-white rounded-xl shadow-sm border border-gray-100 font-bold">
                                  <div className="w-8 h-8 rounded-lg bg-primary/5 text-primary flex items-center justify-center">{idx + 1}</div>
                                  <div>
                                     <p className="text-sm text-gray-900">{emp ? `${emp.personalInfo?.firstName || ''} ${emp.personalInfo?.lastName || ''}`.trim() || 'Anonyme' : 'Anonyme'}</p>
                                     <p className="text-[10px] text-gray-400 uppercase">Inscrit le {new Date(p.enrolledAt).toLocaleDateString()}</p>
                                  </div>
                               </div>
                             );
                           })}
                        </div>
                      )}
                   </div>
                 )}
              </Card>
            ))}
          </div>
        </div>

        {/* Modal Créer/Modifier */}
        <Modal isOpen={showCreateModal} onClose={() => setShowCreateModal(false)} title={editingId ? 'Modifier Formation' : 'Nouvelle session de formation'}>
           <form onSubmit={handleCreateOrUpdate} className="space-y-6 pt-2">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                 <Input label="Titre de la session *" value={form.title} onChange={(e: any) => setForm({ ...form, title: e.target.value })} required />
                 <Input label="Formateur / Consultant" value={form.trainer} onChange={(e: any) => setForm({ ...form, trainer: e.target.value })} />
                 <Input label="Capacité max" type="number" value={form.maxParticipants} onChange={(e: any) => setForm({ ...form, maxParticipants: e.target.value })} />
                 <Input label="Lieu" value={form.location} onChange={(e: any) => setForm({ ...form, location: e.target.value })} />
              </div>
              <div>
                 <label className="block text-[10px] font-black text-gray-700 mb-2 uppercase tracking-widest">Description</label>
                 <textarea className="w-full px-4 py-3 border border-gray-300 rounded-xl outline-none focus:ring-2 focus:ring-primary/20 min-h-[100px] font-medium italic" value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} />
              </div>
              <div className="flex gap-4 pt-8 border-t">
                 <Button type="submit" disabled={submitting} className="flex-1">{submitting ? 'Validation...' : 'Enregistrer la formation'}</Button>
                 <Button type="button" variant="outline" className="flex-1 bg-white" onClick={() => setShowCreateModal(false)}>Annuler</Button>
              </div>
           </form>
        </Modal>

        {/* Modal Inscription */}
        <Modal isOpen={!!enrollModal} onClose={() => setEnrollModal(null)} title="Inscrire un talent">
           <div className="space-y-6">
              <p className="text-sm font-bold text-gray-500">Sélectionnez le collaborateur pour <span className="text-primary">"{enrollModal?.title}"</span></p>
              <select className="w-full px-4 py-3 border border-gray-300 rounded-xl outline-none font-bold bg-gray-50" value={selectedEmployee} onChange={e => setSelectedEmployee(e.target.value)}>
                 <option value="">— Choisir un collaborateur —</option>
                 {employees.map(emp => (
                   <option key={emp._id} value={emp._id}>{emp.firstName} {emp.lastName} ({emp.department})</option>
                 ))}
              </select>
              <div className="flex gap-4 pt-6 border-t">
                 <Button className="flex-1" disabled={!selectedEmployee || submitting} onClick={handleEnroll}>{submitting ? 'Inscription...' : 'Valider Inscription'}</Button>
                 <Button variant="outline" className="flex-1 bg-white" onClick={() => setEnrollModal(null)}>Annuler</Button>
              </div>
           </div>
        </Modal>
      </div>
    </ProtectedRoute>
  );
}

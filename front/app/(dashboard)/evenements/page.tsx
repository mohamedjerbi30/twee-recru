'use client';
import { useState, useEffect, useCallback } from 'react';
import { 
  Users, 
  Plus, 
  Calendar, 
  MapPin, 
  Search, 
  Trash2, 
  Edit, 
  ChevronRight, 
  Activity, 
  Zap,
  Coffee,
  Heart,
  UserPlus,
  PlayCircle,
  PauseCircle
} from 'lucide-react';
import ProtectedRoute from '@/components/ProtectedRoute';
import teambuildingService, { TeamBuildingEvent, TEAM_STATUS_LABELS, TEAM_TYPE_LABELS } from '@/services/teambuildingService';
import employeeService, { Employee } from '@/services/employeeService';
import { Card, Badge, Button, Input, Modal } from '@/components/UI';
import { ModuleHeader, ModuleStats, ModuleFilters } from '@/components/ModuleUI';

type TeamEventForm = {
  title: string;
  description: string;
  type: TeamBuildingEvent['type'];
  location: string;
  date: string;
  maxParticipants: string;
};

const STATUS_COLORS: Record<string, 'default' | 'success' | 'warning' | 'info'> = {
  UPCOMING: 'default',
  OPEN: 'success',
  CLOSED: 'warning',
  COMPLETED: 'info',
};

const TYPE_ICONS: Record<string, React.ReactNode> = {
  TEAMBUILDING: <Heart className="w-4 h-4" />,
  INTEGRATION: <Zap className="w-4 h-4" />,
};

export default function TeamBuildingPage() {
  const [events, setEvents] = useState<TeamBuildingEvent[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [stats, setStats] = useState({ total: 0, teambuilding: 0, integration: 0, open: 0, totalEnrolled: 0 });
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [search, setSearch] = useState('');
  const [filterType, setFilterType] = useState('');
  
  // Modals
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [enrollModal, setEnrollModal] = useState<{ eventId: string; title: string } | null>(null);
  const [selectedEmployee, setSelectedEmployee] = useState('');

  const [form, setForm] = useState<TeamEventForm>({
    title: '', description: '', type: 'TEAMBUILDING', location: '', date: '', maxParticipants: '50'
  });

  const fetchData = useCallback(async () => {
    try {
      setLoading(true);
      const [eventsRes, statsRes, empRes] = await Promise.all([
        teambuildingService.getEvents({ type: filterType || undefined, search: search || undefined }),
        teambuildingService.getStats(),
        employeeService.getEmployees({ limit: 200 }),
      ]);
      setEvents(eventsRes.data);
      setStats(statsRes.data);
      setEmployees(empRes.data);
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  }, [filterType, search]);

  useEffect(() => { fetchData(); }, [fetchData]);

  const handleCreateOrUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSubmitting(true);
      const payload = {
        ...form,
        maxParticipants: parseInt(form.maxParticipants) || 50
      };

      if (editingId) {
        await teambuildingService.updateEvent(editingId, payload);
      } else {
        await teambuildingService.createEvent(payload);
      }
      setShowCreateModal(false);
      setEditingId(null);
      setForm({ title: '', description: '', type: 'TEAMBUILDING', location: '', date: '', maxParticipants: '50' });
      fetchData();
    } catch (err: unknown) { alert('Erreur : ' + (err as Error).message); }
    finally { setSubmitting(false); }
  };

  const toggleStatus = async (id: string, currentStatus: string) => {
    try {
      if (currentStatus === 'UPCOMING' || currentStatus === 'CLOSED') {
        await teambuildingService.openInscriptions(id);
      } else if (currentStatus === 'OPEN') {
        await teambuildingService.closeInscriptions(id);
      }
      fetchData();
    } catch (e) { alert('Erreur : ' + (e as Error).message); }
  };

  const handleEdit = (ev: TeamBuildingEvent) => {
    setForm({
      title: ev.title,
      description: ev.description || '',
      type: ev.type,
      location: ev.location || '',
      date: ev.date ? ev.date.split('T')[0] : '',
      maxParticipants: ev.maxParticipants.toString()
    });
    setEditingId(ev._id);
    setShowCreateModal(true);
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Supprimer cet événement ?')) return;
    try {
      await teambuildingService.deleteEvent(id);
      fetchData();
    } catch (e) { alert('Erreur : ' + (e as Error).message); }
  };

  const handleEnroll = async () => {
    if (!enrollModal || !selectedEmployee) return;
    try {
      setSubmitting(true);
      await teambuildingService.enrollEmployee(enrollModal.eventId, selectedEmployee);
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
          title="Evenements & Team Building"
          description="Renforcez la culture d'entreprise et facilitez l'accueil des nouveaux"
          icon={<Heart />}
          actions={
            <Button onClick={() => setShowCreateModal(true)} className="shadow-lg">
              <Plus className="w-5 h-5 mr-2" /> Créer un événement
            </Button>
          }
          stats={
            <ModuleStats
              loading={loading}
              stats={[
                { label: 'Total Événements', value: stats.total, icon: <Activity /> },
                { label: 'Team Building', value: stats.teambuilding, icon: <Heart /> },
                { label: 'Intégration', value: stats.integration, icon: <Zap /> },
                { label: 'Inscriptions Ouvertes', value: stats.open, icon: <Users /> },
              ]}
            />
          }
        />

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          
          <ModuleFilters
            search={search}
            onSearchChange={setSearch}
            searchPlaceholder="Rechercher par titre ou lieu..."
            filters={[
              { label: "Tous les types", value: filterType, options: Object.entries(TEAM_TYPE_LABELS).map(([k, v]) => ({ label: v, value: k })), onChange: setFilterType }
            ]}
          />

          <div className="space-y-6">
            {events.map(ev => (
              <Card key={ev._id} className="group hover:shadow-xl transition-all border-none bg-white overflow-hidden p-0 shadow-lg">
                 <div className="flex flex-col md:flex-row">
                    <div className="p-8 flex-1">
                      <div className="flex items-center gap-3 mb-4">
                         <Badge variant={STATUS_COLORS[ev.status] || 'default'}>
                           {TEAM_STATUS_LABELS[ev.status] || ev.status}
                         </Badge>
                         <span className="text-[10px] font-extrabold text-primary uppercase tracking-widest bg-primary/5 px-3 py-1 rounded-full flex items-center gap-1.5 border border-primary/10">
                           {TYPE_ICONS[ev.type]} {TEAM_TYPE_LABELS[ev.type]}
                         </span>
                      </div>
                      <h3 className="text-2xl font-black text-gray-900 mb-3 group-hover:text-primary transition-colors">{ev.title}</h3>
                      <p className="text-gray-600 mb-6 font-medium text-sm line-clamp-2 max-w-2xl italic">"{ev.description}"</p>
                      
                      <div className="grid grid-cols-2 lg:grid-cols-4 gap-8">
                         <div className="flex flex-col gap-1">
                           <span className="text-[10px] font-black text-gray-300 uppercase tracking-widest">Organisateur</span>
                           <p className="font-bold text-gray-800 flex items-center gap-2"><Users className="w-4 h-4 text-primary" /> Admin HR</p>
                         </div>
                         <div className="flex flex-col gap-1">
                           <span className="text-[10px] font-black text-gray-300 uppercase tracking-widest">Lieu</span>
                           <p className="font-bold text-gray-800 flex items-center gap-2"><MapPin className="w-4 h-4 text-primary" /> {ev.location || 'Sur site'}</p>
                         </div>
                         <div className="flex flex-col gap-1">
                           <span className="text-[10px] font-black text-gray-300 uppercase tracking-widest">Participants</span>
                           <p className="font-bold text-primary flex items-center gap-2">{ev.participants?.length || 0} / {ev.maxParticipants}</p>
                         </div>
                         <div className="flex flex-col gap-1">
                           <span className="text-[10px] font-black text-gray-300 uppercase tracking-widest">Date</span>
                           <p className="font-bold text-gray-800 flex items-center gap-2"><Calendar className="w-4 h-4 text-primary" /> {ev.date ? new Date(ev.date).toLocaleDateString() : 'TBD'}</p>
                         </div>
                      </div>
                    </div>
                    
                    <div className="bg-gray-50/50 p-6 md:w-72 flex flex-col justify-center gap-3 border-t md:border-t-0 md:border-l border-gray-100">
                      {(ev.status === 'UPCOMING' || ev.status === 'CLOSED') && (
                        <Button onClick={() => toggleStatus(ev._id, ev.status)} className="w-full shadow-md font-black">
                           <PlayCircle className="w-4 h-4 mr-2" /> Ouvrir Inscriptions
                        </Button>
                      )}
                      {ev.status === 'OPEN' && (
                        <>
                          <Button onClick={() => setEnrollModal({ eventId: ev._id, title: ev.title })} className="w-full shadow-md font-black">
                             <UserPlus className="w-4 h-4 mr-2" /> Inscrire Collaborateur
                          </Button>
                          <Button variant="outline" onClick={() => toggleStatus(ev._id, ev.status)} className="w-full bg-white text-orange-600 border-orange-100 hover:bg-orange-50 font-black">
                             <PauseCircle className="w-4 h-4 mr-2" /> Fermer
                          </Button>
                        </>
                      )}
                      <div className="flex gap-2">
                        <Button variant="outline" onClick={() => setExpandedId(expandedId === ev._id ? null : ev._id)} className="flex-1 bg-white font-bold">
                           {expandedId === ev._id ? 'Masquer' : 'Participants'}
                        </Button>
                        <button onClick={() => handleEdit(ev)} className="p-2 text-primary hover:bg-primary/5 rounded-xl transition-all border border-transparent hover:border-primary/10"><Edit className="w-5 h-5" /></button>
                        <button onClick={() => handleDelete(ev._id)} className="p-2 text-red-500 hover:bg-red-50 rounded-xl transition-all border border-transparent hover:border-red-100"><Trash2 className="w-5 h-5" /></button>
                      </div>
                    </div>
                 </div>
                 
                 {expandedId === ev._id && (
                   <div className="p-8 border-t bg-gray-50/20 animate-in slide-in-from-top-2 duration-300">
                      <h4 className="font-black text-gray-900 mb-6 uppercase tracking-widest text-[10px] flex items-center gap-2">
                        <Users className="w-4 h-4 text-primary" /> Liste des collaborateurs inscrits
                      </h4>
                      {ev.participants?.length === 0 ? (
                        <p className="text-gray-400 font-bold italic py-4">Aucun inscrit pour le moment.</p>
                      ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                           {ev.participants.map((p, idx) => {
                             const emp = typeof p.employeeId === 'object' ? p.employeeId : null;
                             return (
                               <div key={idx} className="flex items-center gap-3 p-3 bg-white rounded-xl shadow-sm border border-gray-100 font-bold hover:border-primary/20 transition-all">
                                  <div className="w-7 h-7 rounded-lg bg-primary text-white flex items-center justify-center text-[10px]">{idx + 1}</div>
                                  <div className="truncate">
                                     <p className="text-xs text-gray-900 truncate">{emp ? `${emp.personalInfo?.firstName} ${emp.personalInfo?.lastName}` : 'Inconnu'}</p>
                                     <p className="text-[9px] text-gray-400 uppercase truncate">{emp?.professionalInfo?.department || '—'}</p>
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
        <Modal isOpen={showCreateModal} onClose={() => setShowCreateModal(false)} title={editingId ? 'Modifier Événement' : 'Nouvel Événement Team Building'}>
           <form onSubmit={handleCreateOrUpdate} className="space-y-6 pt-2">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                 <Input label="Titre de l'événement *" value={form.title} onChange={(e: any) => setForm({ ...form, title: e.target.value })} required />
                 <div>
                    <label className="block text-[10px] font-black text-gray-700 mb-2 uppercase tracking-widest">Type d'activité</label>
                    <select
                      className="w-full px-4 py-2.5 border border-gray-300 rounded-xl outline-none font-bold bg-gray-50"
                      value={form.type}
                      onChange={e => setForm({ ...form, type: e.target.value as TeamBuildingEvent['type'] })}
                    >
                       {Object.entries(TEAM_TYPE_LABELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                    </select>
                 </div>
                 <Input label="Lieu / URL" value={form.location} onChange={(e: any) => setForm({ ...form, location: e.target.value })} />
                 <Input label="Date" type="date" value={form.date} onChange={(e: any) => setForm({ ...form, date: e.target.value })} />
                 <Input label="Capacité Maximale" type="number" value={form.maxParticipants} onChange={(e: any) => setForm({ ...form, maxParticipants: e.target.value })} />
              </div>
              <div>
                 <label className="block text-[10px] font-black text-gray-700 mb-2 uppercase tracking-widest">Description & Programme</label>
                 <textarea className="w-full px-4 py-3 border border-gray-300 rounded-xl outline-none focus:ring-2 focus:ring-primary/20 min-h-[100px] font-medium" value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} placeholder="Décrivez l'activité..." />
              </div>
              <div className="flex gap-4 pt-8 border-t font-black">
                 <Button type="submit" disabled={submitting} className="flex-1 shadow-md">{submitting ? 'Validation...' : 'Enregistrer'}</Button>
                 <Button type="button" variant="outline" className="flex-1 bg-white font-bold" onClick={() => setShowCreateModal(false)}>Annuler</Button>
              </div>
           </form>
        </Modal>

        {/* Modal Inscription */}
        <Modal isOpen={!!enrollModal} onClose={() => setEnrollModal(null)} title="Inscrire un collaborateur">
           <div className="space-y-6">
              <p className="text-sm font-bold text-gray-500 italic flex items-center gap-2">
                <Users className="w-4 h-4" /> Sélectionner l'employé pour <span className="text-primary not-italic">"{enrollModal?.title}"</span>
              </p>
              <select className="w-full px-4 py-3 border border-gray-300 rounded-xl outline-none font-black bg-gray-50 focus:ring-2 focus:ring-primary/10" value={selectedEmployee} onChange={e => setSelectedEmployee(e.target.value)}>
                 <option value="">— Choisir un collaborateur —</option>
                 {employees.map(emp => (
                   <option key={emp._id} value={emp._id}>{emp.firstName} {emp.lastName} ({emp.department})</option>
                 ))}
              </select>
              <div className="flex gap-4 pt-6 border-t font-black">
                 <Button className="flex-1 shadow-md" disabled={!selectedEmployee || submitting} onClick={handleEnroll}>{submitting ? 'Inscription...' : 'Valider Inscription'}</Button>
                 <Button variant="outline" className="flex-1 bg-white font-bold" onClick={() => setEnrollModal(null)}>Annuler</Button>
              </div>
           </div>
        </Modal>
      </div>
    </ProtectedRoute>
  );
}

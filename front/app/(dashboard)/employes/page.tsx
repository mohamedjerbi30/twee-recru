'use client';

import { useState, useEffect, useCallback } from 'react';
import { Search, Edit, Trash2, Plus, Users, UserCheck, UserMinus, Building2, Mail, Phone, Calendar, Briefcase } from 'lucide-react';
import employeeService, { Employee } from '@/services/employeeService';
import { Card, Badge, Button, Table, Modal, Input } from '@/components/UI';
import { ModuleHeader, ModuleStats, ModuleFilters } from '@/components/ModuleUI';
import ProtectedRoute from '@/components/ProtectedRoute';

type BadgeVariant = 'default' | 'success' | 'warning' | 'danger' | 'info';

const STATUS_MAP: Record<string, { label: string; variant: BadgeVariant }> = {
    ACTIVE:     { label: 'Actif',      variant: 'success' },
    ON_LEAVE:   { label: 'En congé',   variant: 'warning' },
    INACTIVE:   { label: 'Inactif',    variant: 'default' },
    RESIGNED:   { label: 'Démission',  variant: 'danger' },
    TERMINATED: { label: 'Licencié',   variant: 'danger' },
};

export default function EmployesPage() {
    const [employees, setEmployees] = useState<Employee[]>([]);
    const [stats, setStats] = useState({ total: 0, active: 0, onLeave: 0, departments: 0 });
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [search, setSearch] = useState('');
    const [filterDepartment, setFilterDepartment] = useState('');
    
    // UI States
    const [isEditModalOpen, setIsEditModalOpen] = useState(false);
    const [showAddForm, setShowAddForm] = useState(false);
    const [adding, setAdding] = useState(false);
    const [updating, setUpdating] = useState(false);
    
    const [addForm, setAddForm] = useState({ 
        firstName: '', lastName: '', email: '', position: '', department: '', hireDate: '',
        phone: '', contractType: 'CDI', technicalSkills: ''
    });
    
    const [editForm, setEditForm] = useState({ 
        _id: '', firstName: '', lastName: '', email: '', position: '', department: '', hireDate: '',
        phone: '', contractType: 'CDI', technicalSkills: '', status: 'ACTIVE'
    });

    const fetchEmployees = useCallback(async () => {
        try {
            setLoading(true);
            setError(null);
            const res = await employeeService.getEmployees({ 
                search: search || undefined, 
                department: filterDepartment || undefined,
                limit: 100 
            });
            const data = res.data;
            setEmployees(data);
            setStats({
                total: res.pagination?.total || data.length,
                active: data.filter(e => e.status === 'ACTIVE').length,
                onLeave: data.filter(e => e.status === 'ON_LEAVE').length,
                departments: new Set(data.map(e => e.department)).size,
            });
        } catch (err: unknown) {
            setError((err as Error).message);
        } finally {
            setLoading(false);
        }
    }, [search, filterDepartment]);

    useEffect(() => {
        fetchEmployees();
    }, [fetchEmployees]);

    const handleAddEmployee = async (e: React.FormEvent) => {
        e.preventDefault();
        try {
            setAdding(true);
            const dataToSubmit: any = { ...addForm };
            if (addForm.technicalSkills.trim()) {
                const skillsArray = addForm.technicalSkills.split(',').map(s => s.trim()).filter(Boolean);
                dataToSubmit.skills = { technical: skillsArray.map(s => ({ name: s, level: 3 })) };
            }
            await employeeService.createEmployee(dataToSubmit);
            setShowAddForm(false);
            setAddForm({ firstName: '', lastName: '', email: '', position: '', department: '', hireDate: '', phone: '', contractType: 'CDI', technicalSkills: '' });
            fetchEmployees();
        } catch (err: unknown) {
            alert((err as Error).message);
        } finally {
            setAdding(false);
        }
    };

    const handleEditEmployee = (emp: Employee) => {
        setEditForm({
            _id: emp._id,
            firstName: emp.firstName,
            lastName: emp.lastName,
            email: emp.email,
            phone: emp.phone || '',
            position: emp.position,
            department: emp.department,
            hireDate: emp.hireDate ? emp.hireDate.split('T')[0] : '',
            contractType: emp.contractHistory?.[0]?.type || 'CDI',
            status: emp.status,
            technicalSkills: emp.skills?.technical?.map(s => s.name).join(', ') || ''
        });
        setIsEditModalOpen(true);
    };

    const handleUpdateEmployee = async (e: React.FormEvent) => {
        e.preventDefault();
        try {
            setUpdating(true);
            const dataToSubmit: any = { ...editForm };
            if (editForm.technicalSkills.trim()) {
                const skillsArray = editForm.technicalSkills.split(',').map(s => s.trim()).filter(Boolean);
                dataToSubmit.skills = { technical: skillsArray.map(s => ({ name: s, level: 3 })) };
            }
            await employeeService.updateEmployee(editForm._id, dataToSubmit);
            setIsEditModalOpen(false);
            fetchEmployees();
        } catch (err: unknown) {
            alert((err as Error).message);
        } finally {
            setUpdating(false);
        }
    };

    const handleDeleteEmployee = async (id: string) => {
        if (!confirm('Vouloir supprimer cet employé ?')) return;
        try {
            await employeeService.deleteEmployee(id);
            fetchEmployees();
        } catch (err: unknown) {
            alert((err as Error).message);
        }
    };

    return (
        <ProtectedRoute>
            <div className="min-h-screen bg-gray-50/50">
                <ModuleHeader
                    title="Annuaire des Collaborateurs"
                    description="Gérez les effectifs et consultez les profils de l'entreprise"
                    icon={<Users />}
                    actions={
                        <Button onClick={() => setShowAddForm(!showAddForm)} className="shadow-lg">
                            <Plus className="w-5 h-5 mr-2" />
                            {showAddForm ? 'Annuler' : 'Ajouter un employé'}
                        </Button>
                    }
                    stats={
                        <ModuleStats
                            loading={loading}
                            stats={[
                                { label: 'Effectif Total', value: stats.total, icon: <Users /> },
                                { label: 'Actifs', value: stats.active, icon: <UserCheck /> },
                                { label: 'En congé', value: stats.onLeave, icon: <UserMinus /> },
                                { label: 'Départements', value: stats.departments, icon: <Building2 /> },
                            ]}
                        />
                    }
                />

                <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
                    {showAddForm && (
                        <Card className="p-8 mb-8 border-none animate-in fade-in zoom-in-95 duration-300 shadow-2xl bg-white rounded-2xl">
                            <div className="flex items-center gap-3 mb-8">
                                <div className="p-2 bg-primary/10 rounded-xl"><Plus className="w-6 h-6 text-primary" /></div>
                                <h2 className="text-2xl font-black text-gray-900 tracking-tight">Nouveau Collaborateur</h2>
                            </div>
                            <form onSubmit={handleAddEmployee} className="space-y-8">
                                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                                    <Input label="Prénom *" value={addForm.firstName} onChange={(e: any) => setAddForm({ ...addForm, firstName: e.target.value })} required />
                                    <Input label="Nom *" value={addForm.lastName} onChange={(e: any) => setAddForm({ ...addForm, lastName: e.target.value })} required />
                                    <Input label="Email Professionnel *" type="email" value={addForm.email} onChange={(e: any) => setAddForm({ ...addForm, email: e.target.value })} required />
                                    <Input label="Téléphone" value={addForm.phone} onChange={(e: any) => setAddForm({ ...addForm, phone: e.target.value })} />
                                    <Input label="Poste Occupé *" value={addForm.position} onChange={(e: any) => setAddForm({ ...addForm, position: e.target.value })} required />
                                    <div>
                                        <label className="block text-sm font-black text-gray-700 mb-2 uppercase tracking-widest text-[10px]">Département *</label>
                                        <select className="w-full px-4 py-2.5 border border-gray-300 rounded-xl outline-none font-bold bg-gray-50" value={addForm.department} onChange={e => setAddForm({ ...addForm, department: e.target.value })} required>
                                            <option value="">Sélectionner...</option>
                                            {['Engineering', 'Product', 'HR', 'Finance', 'Marketing', 'Sales', 'Operations'].map(d => <option key={d} value={d}>{d}</option>)}
                                        </select>
                                    </div>
                                    <Input label="Date d'entrée *" type="date" value={addForm.hireDate} onChange={(e: any) => setAddForm({ ...addForm, hireDate: e.target.value })} required />
                                    <div>
                                        <label className="block text-sm font-black text-gray-700 mb-2 uppercase tracking-widest text-[10px]">Type de contrat</label>
                                        <select className="w-full px-4 py-2.5 border border-gray-300 rounded-xl outline-none font-bold bg-gray-50" value={addForm.contractType} onChange={e => setAddForm({ ...addForm, contractType: e.target.value })} required>
                                            {['CDI', 'CDD', 'Stage', 'Freelance'].map(d => <option key={d} value={d}>{d}</option>)}
                                        </select>
                                    </div>
                                </div>
                                <div className="flex gap-4 pt-8 border-t">
                                    <Button type="submit" disabled={adding} size="lg">{adding ? 'Traitement...' : 'Valider l\'inscription'}</Button>
                                    <Button type="button" variant="outline" size="lg" className="bg-white" onClick={() => setShowAddForm(false)}>Annuler</Button>
                                </div>
                            </form>
                        </Card>
                    )}

                    <ModuleFilters
                        search={search}
                        onSearchChange={setSearch}
                        searchPlaceholder="Rechercher par nom ou poste..."
                        filters={[
                            {
                                label: "Filtrer Département",
                                value: filterDepartment,
                                options: ['Engineering', 'Product', 'HR', 'Finance', 'Marketing', 'Sales', 'Operations'].map(d => ({ label: d, value: d })),
                                onChange: setFilterDepartment
                            }
                        ]}
                    />

                    <Card className="overflow-hidden border-none shadow-xl bg-white rounded-2xl">
                        {loading ? (
                            <div className="p-20 text-center"><div className="animate-spin w-12 h-12 border-4 border-primary border-t-transparent rounded-full mx-auto" /></div>
                        ) : (
                            <Table headers={['Collaborateur', 'Poste & Département', 'Embauche', 'Statut', 'Actions']}>
                                {employees.map((emp) => {
                                    const s = STATUS_MAP[emp.status] || { label: emp.status, variant: 'default' };
                                    return (
                                        <tr key={emp._id} className="group hover:bg-gray-50/50 transition-colors">
                                            <td className="px-6 py-5">
                                                <div className="flex items-center">
                                                    <div className="w-11 h-11 bg-linear-to-br from-primary/10 to-primary/20 rounded-xl flex items-center justify-center mr-4 font-black text-primary border border-primary/5">
                                                        {emp.firstName[0]}{emp.lastName[0]}
                                                    </div>
                                                    <div>
                                                        <div className="font-extrabold text-gray-900 leading-tight">{emp.firstName} {emp.lastName}</div>
                                                        <div className="text-xs text-gray-500 font-bold">{emp.email}</div>
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="px-6 py-5">
                                                <div className="font-extrabold text-gray-800 text-sm mb-0.5">{emp.position}</div>
                                                <div className="text-[10px] text-primary font-black uppercase tracking-widest bg-primary/5 px-2 py-0.5 rounded-md inline-block">{emp.department}</div>
                                            </td>
                                            <td className="px-6 py-5 text-sm font-bold text-gray-600">
                                                {emp.hireDate ? new Date(emp.hireDate).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' }) : '—'}
                                            </td>
                                            <td className="px-6 py-5">
                                                <Badge variant={s.variant}>{s.label}</Badge>
                                            </td>
                                            <td className="px-6 py-5">
                                                <div className="flex gap-2">
                                                    <button onClick={() => handleEditEmployee(emp)} className="p-2 text-primary hover:bg-primary/5 rounded-xl transition-all" title="Modifier"><Edit className="w-4.5 h-4.5" /></button>
                                                    <button onClick={() => handleDeleteEmployee(emp._id)} className="p-2 text-red-500 hover:bg-red-50 rounded-xl transition-all" title="Supprimer"><Trash2 className="w-4.5 h-4.5" /></button>
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </Table>
                        )}
                    </Card>
                </div>

                {/* MODAL MODIFICATION (FIXED: Added missing modal) */}
                <Modal 
                  isOpen={isEditModalOpen} 
                  onClose={() => setIsEditModalOpen(false)} 
                  title={`Modifier Profil : ${editForm.firstName} ${editForm.lastName}`}
                >
                    <form onSubmit={handleUpdateEmployee} className="space-y-6 p-1">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <Input label="Prénom *" value={editForm.firstName} onChange={(e: any) => setEditForm({ ...editForm, firstName: e.target.value })} required />
                            <Input label="Nom *" value={editForm.lastName} onChange={(e: any) => setEditForm({ ...editForm, lastName: e.target.value })} required />
                            <Input label="Email Professionnel *" type="email" value={editForm.email} onChange={(e: any) => setEditForm({ ...editForm, email: e.target.value })} required />
                            <Input label="Téléphone" value={editForm.phone} onChange={(e: any) => setEditForm({ ...editForm, phone: e.target.value })} />
                            <Input label="Poste Actuel *" value={editForm.position} onChange={(e: any) => setEditForm({ ...editForm, position: e.target.value })} required />
                            <div>
                                <label className="block text-[10px] font-black text-gray-700 mb-2 uppercase tracking-widest">Département</label>
                                <select className="w-full px-4 py-2 border border-gray-300 rounded-xl outline-none font-bold bg-gray-50" value={editForm.department} onChange={e => setEditForm({ ...editForm, department: e.target.value })} required>
                                    {['Engineering', 'Product', 'HR', 'Finance', 'Marketing', 'Sales', 'Operations'].map(d => <option key={d} value={d}>{d}</option>)}
                                </select>
                            </div>
                            <div>
                                <label className="block text-[10px] font-black text-gray-700 mb-2 uppercase tracking-widest">Statut Collaborateur</label>
                                <select className="w-full px-4 py-2 border border-gray-300 rounded-xl outline-none font-bold bg-gray-50" value={editForm.status} onChange={e => setEditForm({ ...editForm, status: e.target.value })}>
                                    {Object.entries(STATUS_MAP).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
                                </select>
                            </div>
                            <Input label="Date d'entrée" type="date" value={editForm.hireDate} onChange={(e: any) => setEditForm({ ...editForm, hireDate: e.target.value })} />
                        </div>
                        <div className="flex gap-4 pt-8 border-t">
                            <Button type="submit" disabled={updating} className="flex-1">
                                {updating ? 'Enregistrement...' : 'Mettre à jour le profil'}
                            </Button>
                            <Button type="button" variant="outline" className="flex-1 bg-white" onClick={() => setIsEditModalOpen(false)}>Annuler</Button>
                        </div>
                    </form>
                </Modal>
            </div>
        </ProtectedRoute>
    );
}

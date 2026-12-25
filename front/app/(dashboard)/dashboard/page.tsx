'use client';

import { useState, useEffect } from 'react';
import { 
  Users, 
  Briefcase, 
  LayoutDashboard, 
  UserCheck, 
  TrendingUp, 
  Target,
  ArrowRight,
  GraduationCap,
  Calendar,
  CheckCircle2,
  Clock
} from 'lucide-react';
import { Card, Badge, Button } from '@/components/UI';
import { ModuleHeader, ModuleStats, ModuleTabs } from '@/components/ModuleUI';
import ProtectedRoute from '@/components/ProtectedRoute';
import employeeService, { Employee } from '@/services/employeeService';
import recruitmentService, { Candidate, STATUS_LABELS } from '@/services/recruitmentService';
import internshipService, { InternshipOffer, InternshipApplication, INTERNSHIP_STATUS_LABELS } from '@/services/internshipService';

function DashboardContent() {
    const [activeTab, setActiveTab] = useState<'recrutement' | 'stages'>('recrutement');
    
    // Tab 1 Data
    const [employees, setEmployees] = useState<Employee[]>([]);
    const [candidates, setCandidates] = useState<Candidate[]>([]);
    const [stats, setStats] = useState({ totalEmployees: 0, totalCandidates: 0, avgScore: 0, openJobs: 0 });
    
    // Tab 2 Data
    const [internOffers, setInternOffers] = useState<InternshipOffer[]>([]);
    const [internApps, setInternApps] = useState<InternshipApplication[]>([]);
    const [internStats, setInternStats] = useState({ totalOffers: 0, openOffers: 0, totalApps: 0, retained: 0, avgScore: 0 });
    
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const fetchTab1 = async () => {
            try {
                const [empRes, candRes, allCands] = await Promise.all([
                    employeeService.getEmployees({ limit: 5 }),
                    recruitmentService.getCandidates({ limit: 5 }),
                    recruitmentService.getStats(),
                ]);
                setEmployees(empRes.data);
                setCandidates(candRes.data);
                setStats({
                    totalEmployees: empRes.pagination?.total || empRes.data.length,
                    totalCandidates: allCands.data.totalCandidates || 0,
                    avgScore: Math.round(allCands.data.averageScore || 0),
                    openJobs: allCands.data.openJobs || 0,
                });
            } catch (e) { console.error('Dashboard fetch T1 error:', e); }
        };

        const fetchTab2 = async () => {
            try {
                const [offersRes, appsRes, statsRes] = await Promise.all([
                    internshipService.getOffers({ status: 'OPEN' }), 
                    internshipService.getAllApplications({}),
                    internshipService.getStats(),
                ]);
                setInternOffers(offersRes.data.slice(0, 5));
                setInternApps(appsRes.data.slice(0, 5));
                setInternStats(statsRes.data);
            } catch (e) { console.error('Dashboard fetch T2 error:', e); }
        };

        setLoading(true);
        if (activeTab === 'recrutement') {
            fetchTab1().finally(() => setLoading(false));
        } else {
            fetchTab2().finally(() => setLoading(false));
        }
    }, [activeTab]);

    return (
        <div className="min-h-screen bg-gray-50/50">
            <ModuleHeader
                title="Tableau de Bord RH"
                description="Suivez vos indicateurs de performance et activités principales"
                icon={<LayoutDashboard />}
                actions={
                  <div className="flex gap-2">
                    <Button variant="outline" className="bg-white/10 text-white border-white/20 hover:bg-white/20">
                      Rapport Mensuel
                    </Button>
                    <Button className="shadow-lg">
                      Paramètres
                    </Button>
                  </div>
                }
                stats={
                  activeTab === 'recrutement' ? (
                    <ModuleStats
                      loading={loading}
                      stats={[
                        { label: 'Employés actifs', value: stats.totalEmployees, icon: <Users />, trend: 'up', trendValue: '+2' },
                        { label: 'Candidats', value: stats.totalCandidates, icon: <TrendingUp /> },
                        { label: 'Score AI Moyen', value: `${stats.avgScore}%`, icon: <Target /> },
                        { label: 'Postes ouverts', value: stats.openJobs, icon: <Briefcase /> },
                      ]}
                    />
                  ) : (
                    <ModuleStats
                      loading={loading}
                      stats={[
                        { label: 'Offres de stages', value: internStats.totalOffers, icon: <GraduationCap /> },
                        { label: 'Candidatures', value: internStats.totalApps, icon: <Briefcase /> },
                        { label: 'Score AI Moyen', value: `${internStats.avgScore}%`, icon: <Target /> },
                        { label: 'Stagiaires actifs', value: internStats.retained, icon: <CheckCircle2 /> },
                      ]}
                    />
                  )
                }
            />

            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
              
              <ModuleTabs
                activeTab={activeTab}
                onTabChange={(id) => setActiveTab(id as any)}
                tabs={[
                  { id: 'recrutement', label: 'Recrutement & Effectif' },
                  { id: 'stages', label: 'Gestion des Stages' }
                ]}
              />

              {activeTab === 'recrutement' && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                    {/* Derniers Employés */}
                    <Card className="p-0 border-none shadow-xl bg-white overflow-hidden">
                        <div className="p-6 border-b border-gray-100 flex justify-between items-center">
                            <h2 className="text-xl font-extrabold text-gray-900">Dernières Recrues</h2>
                            <a href="/employes" className="text-primary text-xs font-bold uppercase tracking-wider flex items-center gap-1 hover:gap-2 transition-all">
                              Tout voir <ArrowRight className="w-3 h-3" />
                            </a>
                        </div>
                        <div className="p-2">
                          {loading ? (
                              <div className="p-12 flex justify-center"><div className="animate-spin w-8 h-8 border-4 border-primary border-t-transparent rounded-full" /></div>
                          ) : employees.length === 0 ? (
                              <p className="text-gray-400 text-center py-10 font-bold italic">Aucune donnée récente.</p>
                          ) : (
                              <div className="space-y-1">
                                  {employees.map((emp) => (
                                      <div key={emp._id} className="flex items-center justify-between p-4 hover:bg-gray-50/50 rounded-xl transition-colors group">
                                          <div className="flex items-center gap-4">
                                              <div className="w-10 h-10 bg-primary/5 text-primary rounded-lg flex items-center justify-center font-bold group-hover:bg-[#DBFCE7] group-hover:text-white transition-all">
                                                  {emp.firstName[0]}{emp.lastName[0]}
                                              </div>
                                              <div>
                                                  <p className="font-bold text-gray-900 leading-tight">{emp.firstName} {emp.lastName}</p>
                                                  <p className="text-xs text-gray-400 font-bold">{emp.position}</p>
                                              </div>
                                          </div>
                                          <Badge variant={emp.status === 'ACTIVE' ? 'success' : 'default'}>
                                              {emp.status === 'ACTIVE' ? 'Actif' : 'Inactif'}
                                          </Badge>
                                      </div>
                                  ))}
                              </div>
                          )}
                        </div>
                    </Card>

                    {/* Candidatures Récentes */}
                    <Card className="p-0 border-none shadow-xl bg-white overflow-hidden">
                        <div className="p-6 border-b border-gray-100 flex justify-between items-center">
                            <h2 className="text-xl font-extrabold text-gray-900">Nouveaux Candidats</h2>
                            <a href="/recrutement" className="text-primary text-xs font-bold uppercase tracking-wider flex items-center gap-1 hover:gap-2 transition-all">
                              Recrutement <ArrowRight className="w-3 h-3" />
                            </a>
                        </div>
                        <div className="p-2">
                          {loading ? (
                              <div className="p-12 flex justify-center"><div className="animate-spin w-8 h-8 border-4 border-primary border-t-transparent rounded-full" /></div>
                          ) : candidates.length === 0 ? (
                              <p className="text-gray-400 text-center py-10 font-bold italic">Aucune candidature en attente.</p>
                          ) : (
                              <div className="space-y-1">
                                  {candidates.map((c) => (
                                      <div key={c._id} className="flex items-center justify-between p-4 hover:bg-gray-50/50 rounded-xl transition-colors group">
                                          <div className="flex items-center gap-4">
                                              <div className="w-10 h-10 bg-secondary/5 text-secondary rounded-lg flex items-center justify-center font-bold">
                                                  {c.firstName[0]}{c.lastName[0]}
                                              </div>
                                              <div>
                                                  <p className="font-bold text-gray-900 leading-tight">{c.firstName} {c.lastName}</p>
                                                  <p className="text-xs text-gray-400 font-bold uppercase">{STATUS_LABELS[c.status] || c.status}</p>
                                              </div>
                                          </div>
                                          <div className="text-right">
                                              <p className={`text-lg font-extrabold ${(c.cvAnalysis?.matchingScore ?? 0) >= 80 ? 'text-green-500' : 'text-primary'}`}>
                                                  {c.cvAnalysis?.matchingScore !== undefined ? `${c.cvAnalysis.matchingScore}%` : '—'}
                                              </p>
                                              <p className="text-[10px] font-extrabold text-gray-300 uppercase tracking-tighter">Matching</p>
                                          </div>
                                      </div>
                                  ))}
                              </div>
                          )}
                        </div>
                    </Card>
                </div>
              )}

              {activeTab === 'stages' && (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                    {/* Offres de Stages */}
                    <Card className="p-0 border-none shadow-xl bg-white overflow-hidden">
                        <div className="p-6 border-b border-gray-100 flex justify-between items-center">
                            <h2 className="text-xl font-extrabold text-gray-900">Dernières Offres PFE</h2>
                            <a href="/stages" className="text-primary text-xs font-bold uppercase tracking-wider flex items-center gap-1 hover:gap-2 transition-all">
                              Catalogue <ArrowRight className="w-3 h-3" />
                            </a>
                        </div>
                        <div className="p-2">
                          {loading ? (
                              <div className="p-12 flex justify-center"><div className="animate-spin w-8 h-8 border-4 border-primary border-t-transparent rounded-full" /></div>
                          ) : internOffers.length === 0 ? (
                              <p className="text-gray-400 text-center py-10 font-bold italic">Aucune offre active.</p>
                          ) : (
                              <div className="space-y-1">
                                  {internOffers.map((offer) => (
                                      <div key={offer._id} className="flex items-center justify-between p-4 hover:bg-gray-50/50 rounded-xl transition-colors group">
                                          <div className="flex items-center gap-4">
                                              <div className="w-10 h-10 bg-gray-100 rounded-lg flex items-center justify-center font-bold text-gray-400 group-hover:bg-primary group-hover:text-white transition-all">
                                                  PF
                                              </div>
                                              <div>
                                                  <p className="font-bold text-gray-900 leading-tight">{offer.title}</p>
                                                  <p className="text-xs text-primary font-bold">{offer.department}</p>
                                              </div>
                                          </div>
                                          <Badge variant={offer.status === 'OPEN' ? 'success' : 'default'}>
                                              {offer.status === 'OPEN' ? 'Active' : 'Close'}
                                          </Badge>
                                      </div>
                                  ))}
                              </div>
                          )}
                        </div>
                    </Card>

                    {/* Candidatures de Stages */}
                    <Card className="p-0 border-none shadow-xl bg-white overflow-hidden">
                        <div className="p-6 border-b border-gray-100 flex justify-between items-center">
                            <h2 className="text-xl font-extrabold text-gray-900">Postulants Stages</h2>
                        </div>
                        <div className="p-2">
                          {loading ? (
                              <div className="p-12 flex justify-center"><div className="animate-spin w-8 h-8 border-4 border-primary border-t-transparent rounded-full" /></div>
                          ) : internApps.length === 0 ? (
                              <p className="text-gray-400 text-center py-10 font-bold italic">Aucune postulation.</p>
                          ) : (
                              <div className="space-y-1">
                                  {internApps.map((c) => (
                                      <div key={c._id} className="flex items-center justify-between p-4 hover:bg-gray-50/50 rounded-xl transition-colors group">
                                          <div className="flex items-center gap-4">
                                              <div className="w-10 h-10 bg-indigo-50 border border-indigo-100 text-indigo-500 rounded-lg flex items-center justify-center font-bold">
                                                  {c.firstName[0]}
                                              </div>
                                              <div>
                                                  <p className="font-bold text-gray-900 leading-tight">{c.firstName} {c.lastName}</p>
                                                  <p className="text-xs text-gray-400 font-bold truncate max-w-[150px]">
                                                    {typeof c.jobId === 'object' ? (c.jobId as InternshipOffer).title : 'Poste non spécifié'}
                                                  </p>
                                              </div>
                                          </div>
                                          <Badge variant={c.status === 'RETAINED' ? 'success' : 'default'}>
                                              {INTERNSHIP_STATUS_LABELS[c.status] || c.status}
                                          </Badge>
                                      </div>
                                  ))}
                              </div>
                          )}
                        </div>
                    </Card>
                </div>
              )}
            </div>
        </div>
    );
}

export default function DashboardPage() {
    return (
        <ProtectedRoute>
            <DashboardContent />
        </ProtectedRoute>
    );
}

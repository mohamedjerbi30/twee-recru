'use client';

import { useState, useRef, useEffect } from 'react';
import { Menu, Bell, Search, User, ChevronDown, LogOut, Settings, Shield, BellRing, Star } from 'lucide-react';
import { useSidebar } from '@/context/SidebarContext';
import { useAuth } from '@/context/AuthContext';
import { usePathname, useRouter } from 'next/navigation';
 import{ Clock,Briefcase} from 'lucide-react';

export default function DashboardHeader() {
  const { toggle } = useSidebar();
  const { user, logout } = useAuth();
  const pathname = usePathname();
  const router = useRouter();

  const [showUserMenu, setShowUserMenu] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [showSearchResults, setShowSearchResults] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const userMenuRef = useRef<HTMLDivElement>(null);
  const notificationRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLDivElement>(null);

  // Close menus on click outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (userMenuRef.current && !userMenuRef.current.contains(event.target as Node)) setShowUserMenu(false);
      if (notificationRef.current && !notificationRef.current.contains(event.target as Node)) setShowNotifications(false);
      if (searchRef.current && !searchRef.current.contains(event.target as Node)) setShowSearchResults(false);
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const getPageTitle = () => {
    const segments = pathname.split('/').filter(Boolean);
    if (segments.length === 0) return 'Dashboard';
    // Mapping simple pour les titres
    const titles: Record<string, string> = {
        'employes': 'Employés',
        'recrutement': 'Recrutement',
        'stages': 'Stages PFE',
        'formations': 'Formations',
        'documents': 'Documents',
        'profil': 'Mon Profil'
    };
    return titles[segments[0]] || segments[segments[0].length-1];
  };

  const closeOverlays = () => {
    setShowSearchResults(false);
    setShowNotifications(false);
    setShowUserMenu(false);
  };

  const goToRoute = (route: string) => {
    router.push(route);
    closeOverlays();
  };

  return (
    <header className="dashboard-header relative z-40 bg-white/70 backdrop-blur-md border-b border-gray-100 px-6 h-20 flex items-center gap-6">
      <button 
        onClick={toggle}
        className="p-2.5 rounded-xl hover:bg-gray-100 transition-all border border-gray-200 shadow-sm active:scale-95"
      >
        <Menu className="w-5 h-5 text-gray-700" />
      </button>

      <div className="flex-1 flex items-center gap-8">
        <h1 className="text-2xl font-black text-[#176783] tracking-tighter hidden lg:block">{getPageTitle()}</h1>
        
        {/* Barre de Recherche avec Dropdown */}
        <div ref={searchRef} className="relative hidden md:flex items-center flex-1 max-w-md group">
          <div className={`flex items-center gap-3 px-4 py-2.5 bg-gray-50 border transition-all w-full rounded-2xl ${showSearchResults ? 'border-primary ring-4 ring-primary/5 bg-white' : 'border-gray-200 group-hover:border-gray-300'}`}>
            <Search className={`w-5 h-5 transition-colors ${showSearchResults ? 'text-primary' : 'text-gray-400'}`} />
            <input 
              type="text" 
              placeholder="Rechercher un talent, une offre..." 
              value={searchQuery}
              onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setShowSearchResults(e.target.value.length > 0);
              }}
              onFocus={() => searchQuery.length > 0 && setShowSearchResults(true)}
              className="bg-transparent border-none focus:ring-0 text-sm w-full p-0 font-semibold text-gray-700 placeholder:text-gray-400"
            />
          </div>

          {showSearchResults && (
            <div className="absolute top-[calc(100%+8px)] left-0 w-full bg-white rounded-2xl shadow-2xl border border-gray-100 overflow-hidden animate-in fade-in zoom-in-95 duration-200">
               <div className="p-3 border-b border-gray-50 bg-gray-50/50 flex justify-between items-center">
                  <span className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Résultats suggérés</span>
                  <button onClick={() => setShowSearchResults(false)} className="text-[10px] font-bold text-primary hover:underline">Fermer</button>
               </div>
               <div className="p-2 max-h-[400px] overflow-y-auto">
                  {/* Mock results based on query */}
                  <button
                    onClick={() => goToRoute('/recrutement')}
                    className="w-full text-left p-3 hover:bg-primary/5 rounded-xl flex items-center gap-3 transition-colors group"
                  >
                     <div className="p-2 bg-primary/10 rounded-lg text-primary group-hover:bg-primary group-hover:text-white transition-all"><User className="w-4 h-4" /></div>
                     <div>
                        <p className="font-bold text-gray-900 text-sm">Jean Dupont</p>
                        <p className="text-[10px] font-bold text-gray-400 uppercase tracking-tight">Développeur Fullstack • Engineering</p>
                     </div>
                  </button>
                  <button
                    onClick={() => goToRoute('/stages')}
                    className="w-full text-left p-3 hover:bg-primary/5 rounded-xl flex items-center gap-3 transition-colors group"
                  >
                     <div className="p-2 bg-secondary/10 rounded-lg text-secondary group-hover:bg-secondary group-hover:text-white transition-all"><Briefcase className="w-4 h-4" /></div>
                     <div>
                        <p className="font-bold text-gray-900 text-sm">Stage PFE - React Developer</p>
                        <p className="text-[10px] font-bold text-gray-400 uppercase tracking-tight">Offre active • 3 candidatures</p>
                     </div>
                  </button>
               </div>
            </div>
          )}
        </div>
      </div>

      <div className="flex items-center gap-4">
        {/* Notifications Dropdown */}
        <div ref={notificationRef} className="relative">
          <button 
            onClick={() => setShowNotifications(!showNotifications)}
            className={`p-3 rounded-2xl transition-all relative border border-transparent ${showNotifications ? 'bg-primary/10 text-primary border-primary/20' : 'hover:bg-gray-100 text-gray-500'}`}
          >
            <BellRing className="w-5 h-5 shadow-sm" />
            <span className="absolute top-2.5 right-2.5 w-2.5 h-2.5 bg-[#AE1831] rounded-full border-2 border-white shadow-brand"></span>
          </button>

          {showNotifications && (
            <div className="absolute top-[calc(100%+12px)] right-0 w-80 bg-white rounded-2xl shadow-2xl border border-gray-100 overflow-hidden animate-in fade-in slide-in-from-top-2 duration-200">
               <div className="p-4 border-b border-gray-50 flex justify-between items-center">
                  <h3 className="font-black text-gray-900 tracking-tight">Notifications</h3>
                  <Badge variant="danger" className="text-[10px]">2 Nouveaux</Badge>
               </div>
               <div className="max-h-[300px] overflow-y-auto">
                  <div className="p-4 border-b border-gray-50 hover:bg-gray-50 transition-colors bg-primary/5">
                     <div className="flex gap-3">
                        <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center shrink-0 text-primary"><Star className="w-4 h-4" /></div>
                        <div>
                           <p className="text-sm font-bold text-gray-900 leading-tight">Nouvelle candidature !</p>
                           <p className="text-xs text-gray-500 mt-1">Jean Dupont vient de postuler.</p>
                        <button
                          type="button"
                          onClick={() => goToRoute('/recrutement')}
                          className="text-[10px] font-bold text-primary mt-2 flex items-center gap-1 group hover:underline"
                        >
                          Voir le profil <ChevronDown className="w-3 h-3 -rotate-90" />
                        </button>
                        </div>
                     </div>
                  </div>
                  <div className="p-4 border-b border-gray-50 hover:bg-gray-50 cursor-pointer transition-colors">
                     <div className="flex gap-3">
                        <div className="w-8 h-8 rounded-lg bg-gray-100 flex items-center justify-center shrink-0 text-gray-400"><Clock className="w-4 h-4" /></div>
                        <div>
                           <p className="text-sm font-bold text-gray-900 leading-tight">Rappel : Formation demain</p>
                           <p className="text-xs text-gray-500 mt-1">Formation "React Hooks" à 14:00.</p>
                        </div>
                     </div>
                  </div>
               </div>
               <button
                 type="button"
                 onClick={() => goToRoute('/dashboard')}
                 className="w-full p-3 text-xs font-black text-gray-400 hover:text-primary transition-colors text-center uppercase tracking-widest bg-gray-50/50"
               >
                 Toutes les notifications
               </button>
            </div>
          )}
        </div>

        <div className="h-10 w-px bg-gray-200 mx-1 invisible md:visible"></div>

        {/* User Dropdown Profile */}
        <div ref={userMenuRef} className="relative">
          <button 
            onClick={() => setShowUserMenu(!showUserMenu)}
            className={`flex items-center gap-3 p-1.5 pl-2 pr-4 rounded-2xl transition-all border ${showUserMenu ? 'bg-primary border-primary text-white shadow-xl -translate-y-0.5' : 'hover:bg-gray-50 border-gray-100 text-gray-700'}`}
          >
            <div className={`w-10 h-10 rounded-xl flex items-center justify-center shadow-lg transition-all ${showUserMenu ? 'bg-white text-primary' : 'bg-linear-to-br from-[#176783] to-[#1d82a5] text-white'}`}>
              <User className="w-6 h-6" />
            </div>
            <div className="hidden sm:flex flex-col items-start leading-tight">
              <span className={`text-sm font-black tracking-tight ${showUserMenu ? 'text-white' : 'text-gray-900'}`}>{user?.name || 'Admin TWEE'}</span>
              <span className={`text-[10px] font-bold uppercase tracking-widest ${showUserMenu ? 'text-white/70' : 'text-primary/70'}`}> 'Directeur RH'</span>
            </div>
            <ChevronDown className={`w-4 h-4 transition-transform duration-300 ${showUserMenu ? 'rotate-180 text-white' : 'text-gray-400'}`} />
          </button>

          {showUserMenu && (
            <div className="absolute top-[calc(100%+12px)] right-0 w-64 bg-white rounded-2xl shadow-2xl border border-gray-100 overflow-hidden animate-in fade-in slide-in-from-top-2 duration-200">
               <div className="p-5 border-b border-gray-50 bg-gray-50/50">
                  <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-1">Connecté en tant que</p>
                  <p className="text-sm font-black text-gray-900">{user?.email || 'admin@twee.com'}</p>
               </div>
               <div className="p-2">
                  <button 
                    onClick={() => { router.push('/profil'); setShowUserMenu(false); }}
                    className="w-full text-left p-3 hover:bg-primary/5 rounded-xl flex items-center gap-3 transition-colors group"
                  >
                     <div className="p-2 bg-gray-100 rounded-lg text-gray-500 group-hover:bg-primary group-hover:text-white transition-all"><Settings className="w-4 h-4" /></div>
                     <span className="text-sm font-bold text-gray-700 group-hover:text-gray-900 transition-colors">Mon Compte</span>
                  </button>

               </div>
               <div className="p-2 border-t border-gray-50 bg-gray-50/20">
                  <button 
                    onClick={() => { logout(); setShowUserMenu(false); }}
                    className="w-full text-left p-3 hover:bg-red-50 rounded-xl flex items-center gap-3 transition-colors group"
                  >
                     <div className="p-2 bg-red-100 rounded-lg text-red-600 group-hover:bg-red-600 group-hover:text-white transition-all"><LogOut className="w-4 h-4" /></div>
                     <span className="text-sm font-black text-red-600 group-hover:text-red-700 transition-colors">Déconnexion</span>
                  </button>
               </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}

// Composant local Badge pour le header
function Badge({ children, variant = 'default', className = '' }: { children: React.ReactNode, variant?: 'default' | 'danger', className?: string }) {
    const variants = {
        default: 'bg-gray-100 text-gray-800',
        danger: 'bg-red-500 text-white'
    };
    return (
        <span className={`px-2 py-0.5 rounded-full text-[10px] font-black tracking-tight ${variants[variant]} ${className}`}>
            {children}
        </span>
    );
}

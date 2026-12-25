'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { 
  Users, 
  Brain, 
  LayoutDashboard, 
  UserCircle, 
  BookOpen, 
  FileText, 
  Briefcase,
  ChevronLeft,
  ChevronRight,
  LogOut,
  Heart
} from 'lucide-react';
import { useSidebar } from '@/context/SidebarContext';
import { useAuth } from '@/context/AuthContext';
import Image from 'next/image';

const menuItems = [
  { icon: LayoutDashboard, label: 'Dashboard', href: '/dashboard' },
  { icon: Users, label: 'Employés', href: '/employes' },
  { icon: Brain, label: 'Recrutement', href: '/recrutement' },
  { icon: Briefcase, label: 'Stages', href: '/stages' },
  { icon: BookOpen, label: 'Formations', href: '/formations' },
  { icon: Heart, label: 'Evenements', href: '/evenements' },
  { icon: FileText, label: 'Documents', href: '/documents' },
  { icon: UserCircle, label: 'Profil', href: '/profil' },
];

export default function Sidebar() {
  const pathname = usePathname();
  const { isOpen, toggle } = useSidebar();
  const { logout } = useAuth();

  return (
    <aside 
      className={`sidebar-panel shadow-brand-xl ${!isOpen ? 'collapsed' : ''}`}
    >
      {/* Logo Section */}
<div className="p-6 flex items-center justify-center border-b border-white/10">
  <Link 
    href="/dashboard" 
    className="flex items-center justify-center bg-white rounded-2xl p-4 group transition-transform hover:scale-105"
  >
    <Image 
      src="/logo.png" 
      alt="Logo" 
      width={100} 
      height={100} 
      className="object-contain"
    />
  </Link>

  {/* Note: Since the container is now justify-center, 
      this button will float to the right via absolute positioning 
      to keep the logo perfectly dead-center.
  */}
  <button
    onClick={toggle}
    className="absolute right-6 p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white transition-all xl:hidden"
  >
    {/* Icon here */}
  </button>
</div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto py-6 px-3 space-y-1.5">
        {menuItems.map((item) => {
          const isActive = pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`
                flex items-center gap-3 px-3 py-6 rounded-xl transition-all duration-300 group
                ${isActive 
                  ? 'bg-white/20 text-white shadow-md' 
                  : 'text-white/70 hover:bg-white/10 hover:text-white'
                }
              `}
            >
              <item.icon className={`w-5 h-5 shrink-0 ${isActive ? 'scale-110' : 'group-hover:scale-110'} transition-transform`} />
              {isOpen && <span className="font-medium text-sm whitespace-nowrap">{item.label}</span>}
              {isActive && isOpen && (
                <div className="ml-auto w-1.5 h-1.5 rounded-full bg-[#AE1831] shadow-[0_0_8px_#AE1831]" />
              )}
            </Link>
          );
        })}
      </nav>

      {/* Footer / Logout */}
      <div className="p-4 border-t border-white/10 bg-black/10">
        <button
          onClick={() => logout()}
          className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl bg-white/5 hover:bg-[#AE1831]/20 text-white/70 hover:text-white transition-all group"
        >
          <LogOut className="w-5 h-5 shrink-0 group-hover:translate-x-0.5 transition-transform" />
          {isOpen && <span className="font-medium text-sm">Déconnexion</span>}
        </button>
      </div>
    </aside>
  );
}

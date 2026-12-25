'use client';

import Link from 'next/link';
import Image from 'next/image';

export default function PublicNavbar() {
  return (
    <nav
      style={{
        background: 'linear-gradient(135deg, #0f4f65 0%, #176783 50%, #1d82a5 100%)',
        boxShadow: '0 4px 25px rgba(23, 103, 131, 0.3)',
      }}
      className="sticky top-0 z-50 border-b border-white/10"
    >
      <div className="max-w-[1440px] mx-auto px-6 sm:px-10 lg:px-12">
        <div className="flex justify-between items-center h-20 md:h-24">

          {/* Logo */}
          <Link href="/" className="flex items-center gap-4 group">
            <div
              className="w-24 h-16 rounded-2xl flex items-center justify-center shadow-xl group-hover:scale-105 transition-transform"
              style={{
                background: 'linear-gradient(135deg, #ffffff 0%, #f0f9ff 100%)',
                boxShadow: '0 8px 16px rgba(0, 0, 0, 0.1)',
              }}
            >
              <Image
                src="/logo.png"
                alt="Logo"
                width={200}
                height={200}
              />
            </div>
          </Link>

          {/* Navigation Links (Wider gap) */}
          <div className="hidden md:flex items-center gap-16">
            <Link href="/" className="text-white/80 hover:text-white font-bold text-xl tracking-wide transition-colors">Accueil</Link>
            <Link href="/#offres" className="text-white/80 hover:text-white font-bold text-xl tracking-wide transition-colors">Offres</Link>
            <Link href="/#a-propos" className="text-white/80 hover:text-white font-bold text-xl tracking-wide transition-colors">À Propos</Link>
          </div>

          {/* Connexion Button */}
          <Link
            href="/connexion"
            className="relative overflow-hidden rounded-2xl px-10 py-3.5 font-bold text-sm tracking-wide shadow-2xl transition-all duration-300 hover:scale-105 active:scale-95 group"
            style={{
              background: 'linear-gradient(135deg, #AE1831 0%, #cc1e3a 100%)',
              color: 'white',
              boxShadow: '0 10px 20px rgba(174, 24, 49, 0.4)',
            }}
          >
            <span className="relative z-10">Accès Collaborateur</span>
            <div className="absolute inset-0 bg-white/10 opacity-0 group-hover:opacity-100 transition-opacity" />
          </Link>

        </div>
      </div>

      {/* Bottom accent (Thicker and wider) */}
      <div
        className="h-1 w-full"
        style={{
          background: 'linear-gradient(90deg, transparent 0%, #AE1831 30%, #AE1831 70%, transparent 100%)',
          opacity: 0.8,
        }}
      />
    </nav>
  );
}

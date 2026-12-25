// Page Profil Utilisateur
'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { User, Shield, Key, Trash2, Mail, Calendar, UserCog } from 'lucide-react';
import { Card, Input, Button } from '@/components/UI';
import { ModuleHeader } from '@/components/ModuleUI';
import { useAuth } from '@/context/AuthContext';
import userService, { UserProfile } from '@/services/userService';
import ErrorMessage from '@/components/ErrorMessage';
import LoadingSpinner from '@/components/LoadingSpinner';
import ProtectedRoute from '@/components/ProtectedRoute';
import { tokenStorage } from '@/utils/tokenStorage';

function ProfilePageContent() {
    const { user, logout, refreshUser } = useAuth();
    const router = useRouter();

    const [profile, setProfile] = useState<UserProfile | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState('');
    const [success, setSuccess] = useState('');

    // États pour l'édition du profil
    const [isEditing, setIsEditing] = useState(false);
    const [editData, setEditData] = useState({ name: '', email: '' });

    // États pour le changement de mot de passe
    const [showPasswordForm, setShowPasswordForm] = useState(false);
    const [passwordData, setPasswordData] = useState({
        currentPassword: '',
        newPassword: '',
        confirmPassword: ''
    });

    // Charger le profil au montage
    useEffect(() => {
        loadProfile();
    }, []);

    const loadProfile = async () => {
        try {
            setIsLoading(true);
            const response = await userService.getProfile();
            setProfile(response.data);
            setEditData({ name: response.data.name, email: response.data.email });
        } catch (err: any) {
            setError(err.message || 'Erreur lors du chargement du profil');
        } finally {
            setIsLoading(false);
        }
    };

    const handleUpdateProfile = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');
        setSuccess('');

        try {
            await userService.updateProfile(editData);
            setSuccess('Profil mis à jour avec succès');
            setIsEditing(false);
            await loadProfile();
            await refreshUser();
        } catch (err: any) {
            setError(err.message || 'Erreur lors de la mise à jour');
        }
    };

    const handleChangePassword = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');
        setSuccess('');

        if (passwordData.newPassword !== passwordData.confirmPassword) {
            setError('Les nouveaux mots de passe ne correspondent pas');
            return;
        }

        if (passwordData.newPassword.length < 6) {
            setError('Le nouveau mot de passe doit contenir au moins 6 caractères');
            return;
        }

        try {
            await userService.changePassword({
                currentPassword: passwordData.currentPassword,
                newPassword: passwordData.newPassword
            });
            setSuccess('Mot de passe modifié avec succès');
            setShowPasswordForm(false);
            setPasswordData({ currentPassword: '', newPassword: '', confirmPassword: '' });
        } catch (err: any) {
            setError(err.message || 'Erreur lors du changement de mot de passe');
        }
    };

    const handleDeleteAccount = async () => {
        if (!confirm('Êtes-vous sûr de vouloir supprimer votre compte ? Cette action est irréversible.')) {
            return;
        }

        try {
            await userService.deleteAccount();
            logout();
            router.push('/');
        } catch (err: any) {
            setError(err.message || 'Erreur lors de la suppression du compte');
        }
    };

    if (isLoading) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-gray-50/50">
                <LoadingSpinner size="lg" />
            </div>
        );
    }

    if (!profile) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-gray-50/50">
                <Card className="p-8 border-none shadow-xl">
                    <p className="text-red-600 font-bold">Impossible de charger le profil</p>
                    {error && <p className="text-sm text-red-500 mt-2">{error}</p>}
                    <Button onClick={() => window.location.reload()} className="mt-4">Réessayer</Button>
                </Card>
            </div>
        );
    }

    return (
      <div className="min-h-screen bg-gray-50/50">
        <ModuleHeader
          title="Mon Profil"
          description="Gérez vos informations personnelles et vos paramètres de sécurité"
          icon={<UserCog />}
          actions={
            <Button onClick={() => logout()} variant="outline" className="bg-white/10 text-white border-white/20 hover:bg-white/20">
              Déconnexion
            </Button>
          }
        />

        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
            {error && <ErrorMessage message={error} onClose={() => setError('')} />}
            {success && (
                <div className="bg-green-50 border border-green-100 text-green-700 px-4 py-3 rounded-xl mb-6 font-bold flex items-center gap-2">
                    <Shield className="w-5 h-5" /> {success}
                </div>
            )}

            {/* Informations du profil */}
            <Card className="p-8 mb-8 border-none shadow-xl bg-white overflow-hidden">
                <div className="flex items-center justify-between mb-8">
                    <div className="flex items-center gap-3">
                       <span className="p-2 bg-primary/10 rounded-lg text-primary">
                          <User className="w-6 h-6" />
                       </span>
                       <h2 className="text-2xl font-extrabold text-gray-900 tracking-tight">Informations</h2>
                    </div>
                    {!isEditing && (
                        <Button onClick={() => setIsEditing(true)} variant="outline" size="sm">
                            Modifier
                        </Button>
                    )}
                </div>

                {isEditing ? (
                    <form onSubmit={handleUpdateProfile} className="space-y-6">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                          <Input
                              label="Nom complet"
                              value={editData.name}
                              onChange={(e: any) => setEditData({ ...editData, name: e.target.value })}
                              required
                          />
                          <Input
                              label="Email"
                              type="email"
                              value={editData.email}
                              onChange={(e: any) => setEditData({ ...editData, email: e.target.value })}
                              required
                          />
                        </div>
                        <div className="flex gap-3 pt-6 border-t font-bold">
                            <Button type="submit">Sauvegarder les modifications</Button>
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => {
                                    setIsEditing(false);
                                    setEditData({ name: profile.name, email: profile.email });
                                }}
                            >
                                Annuler
                            </Button>
                        </div>
                    </form>
                ) : (
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                        <div className="flex flex-col gap-1">
                            <label className="text-[10px] font-extrabold text-gray-400 uppercase tracking-widest flex items-center gap-1">
                              <User className="w-3 h-3" /> Nom complet
                            </label>
                            <p className="text-lg font-bold text-gray-900">{profile.name}</p>
                        </div>
                        <div className="flex flex-col gap-1">
                            <label className="text-[10px] font-extrabold text-gray-400 uppercase tracking-widest flex items-center gap-1">
                              <Mail className="w-3 h-3" /> Email de gestion
                            </label>
                            <p className="text-lg font-bold text-gray-900">{profile.email}</p>
                        </div>
                        <div className="flex flex-col gap-1">
                            <label className="text-[10px] font-extrabold text-gray-400 uppercase tracking-widest flex items-center gap-1">
                               <Calendar className="w-3 h-3" /> Inscrit le
                            </label>
                            <p className="text-lg font-bold text-gray-900">
                                {new Date(profile.createdAt).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })}
                            </p>
                        </div>
                    </div>
                )}
            </Card>

            {/* Changement de mot de passe */}
            <Card className="p-8 mb-8 border-none shadow-xl bg-white overflow-hidden">
                <div className="flex items-center justify-between mb-8">
                    <div className="flex items-center gap-3">
                       <span className="p-2 bg-secondary/10 rounded-lg text-secondary">
                          <Key className="w-6 h-6" />
                       </span>
                       <h2 className="text-2xl font-extrabold text-gray-900 tracking-tight">Sécurité</h2>
                    </div>
                    {!showPasswordForm && (
                        <Button onClick={() => setShowPasswordForm(true)} variant="outline" size="sm">
                            Changer le mot de passe
                        </Button>
                    )}
                </div>

                {showPasswordForm && (
                    <form onSubmit={handleChangePassword} className="space-y-6">
                        <div className="grid grid-cols-1 gap-6">
                          <Input
                              label="Mot de passe actuel"
                              type="password"
                              value={passwordData.currentPassword}
                              onChange={(e: any) => setPasswordData({ ...passwordData, currentPassword: e.target.value })}
                              required
                          />
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <Input
                                label="Nouveau mot de passe"
                                type="password"
                                value={passwordData.newPassword}
                                onChange={(e: any) => setPasswordData({ ...passwordData, newPassword: e.target.value })}
                                required
                            />
                            <Input
                                label="Confirmer le nouveau mot de passe"
                                type="password"
                                value={passwordData.confirmPassword}
                                onChange={(e: any) => setPasswordData({ ...passwordData, confirmPassword: e.target.value })}
                                required
                            />
                          </div>
                        </div>
                        <div className="flex gap-3 pt-6 border-t font-bold">
                            <Button type="submit">Enregistrer le nouveau mot de passe</Button>
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => {
                                    setShowPasswordForm(false);
                                    setPasswordData({ currentPassword: '', newPassword: '', confirmPassword: '' });
                                }}
                            >
                                Annuler
                            </Button>
                        </div>
                    </form>
                )}
            </Card>

            {/* Zone dangereuse */}
            <Card className="p-8 border-none shadow-xl bg-red-50/30 overflow-hidden">
                <div className="flex items-start gap-3 mb-6">
                   <div className="p-2 bg-red-100 rounded-lg text-red-600">
                      <Trash2 className="w-6 h-6" />
                   </div>
                   <div>
                      <h2 className="text-2xl font-extrabold text-red-600 tracking-tight">Zone Critique</h2>
                      <p className="text-sm font-medium text-red-500/70 mt-1">
                          L'administration de votre compte est une action sensible. La suppression est définitive.
                      </p>
                   </div>
                </div>
                <div className="flex gap-4 pt-4 border-t border-red-100">
                  <Button variant="danger" onClick={handleDeleteAccount}>
                      Désactiver mon compte administrateur
                  </Button>
                </div>
            </Card>
        </div>
      </div>
    );
}

export default function ProfilePage() {
    return (
        <ProtectedRoute>
            <ProfilePageContent />
        </ProtectedRoute>
    );
}

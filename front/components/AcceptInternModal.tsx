'use client';

import { useState, useEffect } from 'react';
import { Modal, Button, Input } from './UI';
import { Calendar, BookOpen, GraduationCap, School } from 'lucide-react';

interface AcceptInternModalProps {
    isOpen: boolean;
    onClose: () => void;
    onConfirm: (details: {
        startDate: string;
        endDate: string;
        subject: string;
        university: string;
        level: string;
        specialty: string;
    }) => void;
    candidateName: string;
    initialData?: {
        subject?: string;
        university?: string;
        level?: string;
        specialty?: string;
    };
}

export default function AcceptInternModal({ 
    isOpen, 
    onClose, 
    onConfirm, 
    candidateName,
    initialData
}: AcceptInternModalProps) {
    const [formData, setFormData] = useState({
        startDate: new Date().toISOString().split('T')[0],
        endDate: '',
        subject: initialData?.subject || '',
        university: initialData?.university || '',
        level: initialData?.level || '',
        specialty: initialData?.specialty || ''
    });

    // Update state if initialData changes when modal opens
    useEffect(() => {
        if (isOpen && initialData) {
            setFormData(prev => ({
                ...prev,
                subject: initialData.subject || prev.subject,
                university: initialData.university || prev.university,
                level: initialData.level || prev.level,
                specialty: initialData.specialty || prev.specialty,
                startDate: new Date().toISOString().split('T')[0] // Reset to today
            }));
        }
    }, [isOpen, initialData]);

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        onConfirm(formData);
    };

    return (
        <Modal 
            isOpen={isOpen} 
            onClose={onClose} 
            title={`Accepter ${candidateName} comme stagiaire`}
        >
            <form onSubmit={handleSubmit} className="space-y-6 pt-4">
                <div className="bg-primary/5 p-4 rounded-xl border border-primary/10 mb-6">
                    <p className="text-sm text-primary font-medium">
                        Veuillez renseigner les détails du stage pour finaliser l'acceptation du candidat.
                    </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                        <label className="text-sm font-bold text-gray-700 flex items-center gap-2">
                            <Calendar className="w-4 h-4 text-primary" />
                            Date de début
                        </label>
                        <Input 
                            type="date" 
                            value={formData.startDate} 
                            onChange={(e: any) => setFormData({ ...formData, startDate: e.target.value })} 
                            required 
                        />
                    </div>
                    <div className="space-y-2">
                        <label className="text-sm font-bold text-gray-700 flex items-center gap-2">
                            <Calendar className="w-4 h-4 text-primary" />
                            Date de fin
                        </label>
                        <Input 
                            type="date" 
                            value={formData.endDate} 
                            onChange={(e: any) => setFormData({ ...formData, endDate: e.target.value })} 
                            required 
                        />
                    </div>
                </div>

                <div className="space-y-2">
                    <label className="text-sm font-bold text-gray-700 flex items-center gap-2">
                        <BookOpen className="w-4 h-4 text-primary" />
                        Sujet du stage
                    </label>
                    <Input 
                        placeholder="Ex: Développement d'une plateforme de recrutement IA..." 
                        value={formData.subject} 
                        onChange={(e: any) => setFormData({ ...formData, subject: e.target.value })} 
                        required 
                    />
                </div>

                <div className="space-y-2">
                    <label className="text-sm font-bold text-gray-700 flex items-center gap-2">
                        <School className="w-4 h-4 text-primary" />
                        Université / Faculté
                    </label>
                    <Input 
                        placeholder="Ex: ESPRIT, INSAT, FSM..." 
                        value={formData.university} 
                        onChange={(e: any) => setFormData({ ...formData, university: e.target.value })} 
                        required 
                    />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                        <label className="text-sm font-bold text-gray-700 flex items-center gap-2">
                            <GraduationCap className="w-4 h-4 text-primary" />
                            Niveau d'études
                        </label>
                        <Input 
                            placeholder="Ex: 3ème année, Master 2..." 
                            value={formData.level} 
                            onChange={(e: any) => setFormData({ ...formData, level: e.target.value })} 
                            required 
                        />
                    </div>
                    <div className="space-y-2">
                        <label className="text-sm font-bold text-gray-700 flex items-center gap-2">
                            <GraduationCap className="w-4 h-4 text-primary" />
                            Spécialité
                        </label>
                        <Input 
                            placeholder="Ex: Génie Logiciel, Data Science..." 
                            value={formData.specialty} 
                            onChange={(e: any) => setFormData({ ...formData, specialty: e.target.value })} 
                            required 
                        />
                    </div>
                </div>

                <div className="flex gap-3 pt-6 border-t">
                    <Button type="submit" className="flex-1">
                        Confirmer l'Acception
                    </Button>
                    <Button type="button" variant="outline" onClick={onClose}>
                        Annuler
                    </Button>
                </div>
            </form>
        </Modal>
    );
}

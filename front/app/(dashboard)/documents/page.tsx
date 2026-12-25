'use client';
import React, { useState, useEffect, useCallback, useRef } from 'react';
import { Search, Plus, Link2, Upload, Trash2, Download, FileText, Filter } from 'lucide-react';
import ProtectedRoute from '@/components/ProtectedRoute';
import documentService, { Document, DOC_TYPE_LABELS, DOC_TYPE_ICONS } from '@/services/documentService';

const DOC_TYPES = ['PDF', 'EXCEL', 'WORD', 'PPT', 'IMAGE', 'OTHER'] as const;

export default function DocumentsPage() {
  const [documents, setDocuments] = useState<Document[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [search, setSearch] = useState('');
  const [filterType, setFilterType] = useState('');
  const [filterStorage, setFilterStorage] = useState('');
  const [activeTab, setActiveTab] = useState<'all' | 'link' | 'upload'>('all');
  const [showLinkModal, setShowLinkModal] = useState(false);
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [editingDoc, setEditingDoc] = useState<Document | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [linkForm, setLinkForm] = useState({ name: '', url: '', type: 'PDF', description: '' });
  const [uploadForm, setUploadForm] = useState({ name: '', description: '' });
  const [editForm, setEditForm] = useState({ name: '', type: 'PDF', description: '' });
  const [uploadFile, setUploadFile] = useState<File | null>(null);

  const fetchDocs = useCallback(async () => {
    try {
      setLoading(true);
      const params: Record<string, string> = {};
      if (filterType) params.type = filterType;
      if (filterStorage) params.storageType = filterStorage;
      if (search) params.search = search;
      const res = await documentService.getDocuments(params);
      let data = res.data;
      // Filter by tab
      if (activeTab === 'link') data = data.filter(d => d.storageType === 'LINK');
      if (activeTab === 'upload') data = data.filter(d => d.storageType === 'UPLOAD');
      setDocuments(data);
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  }, [filterType, filterStorage, search, activeTab]);

  useEffect(() => { fetchDocs(); }, [fetchDocs]);

  const handleAddLink = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSubmitting(true);
      await documentService.addByLink(linkForm);
      setShowLinkModal(false);
      setLinkForm({ name: '', url: '', type: 'PDF', description: '' });
      fetchDocs();
    } catch (err: unknown) { alert('Erreur : ' + (err as Error).message); }
    finally { setSubmitting(false); }
  };

  const handleUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!uploadFile) { alert('Veuillez sélectionner un fichier'); return; }
    try {
      setSubmitting(true);
      await documentService.uploadFile(uploadFile, uploadForm.name || uploadFile.name, uploadForm.description);
      setShowUploadModal(false);
      setUploadForm({ name: '', description: '' });
      setUploadFile(null);
      fetchDocs();
    } catch (err: unknown) { alert('Erreur : ' + (err as Error).message); }
    finally { setSubmitting(false); }
  };

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingDoc) return;
    try {
      setSubmitting(true);
      await documentService.updateDocument(editingDoc._id, editForm);
      setShowEditModal(false);
      setEditingDoc(null);
      fetchDocs();
    } catch (err: unknown) { alert('Erreur : ' + (err as Error).message); }
    finally { setSubmitting(false); }
  };

  const openEditModal = (doc: Document) => {
    setEditingDoc(doc);
    setEditForm({ name: doc.name, type: doc.type, description: doc.description || '' });
    setShowEditModal(true);
  };

  const handleDelete = async (id: string, name: string) => {
    if (!confirm(`Supprimer "${name}" ?`)) return;
    try { await documentService.deleteDocument(id); fetchDocs(); }
    catch (e) { alert('Erreur : ' + (e as Error).message); }
  };

  const handleOpen = async (doc: Document) => {
    if (doc.storageType === 'LINK' && doc.url) {
      window.open(doc.url, '_blank');
    } else if (doc.storageType === 'UPLOAD') {
      try {
        await documentService.downloadFile(doc._id, doc.name);
      } catch (e: any) {
        alert("Erreur lors du téléchargement : " + (e.response?.data?.message || e.message));
      }
    }
  };

  return (
    <ProtectedRoute>
      <div className="min-h-screen bg-gray-50">
        {/* Header */}
        <div className="bg-linear-to-r from-[#1988A7] to-[#B91633] text-white">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
            <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
              <div>
                <h1 className="text-4xl font-bold mb-2 flex items-center gap-3"><FileText className="w-10 h-10" /> Documents</h1>
                <p className="text-white/70">Gérez vos documents par lien ou par upload</p>
              </div>
              <div className="flex gap-3">
                <button onClick={() => setShowLinkModal(true)}
                  className="flex items-center gap-2 bg-white text-[#1988A7] px-5 py-3 rounded-lg font-semibold hover:bg-blue-50 shadow-lg">
                  <Link2 className="w-4 h-4" /> Par lien
                </button>
                <button onClick={() => setShowUploadModal(true)}
                  className="flex items-center gap-2 bg-white/10 border border-white/30 text-white px-5 py-3 rounded-lg font-semibold hover:bg-white/20">
                  <Upload className="w-4 h-4" /> Upload
                </button>
              </div>
            </div>
          </div>
        </div>

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          {/* Tabs */}
          <div className="bg-white rounded-lg shadow-sm mb-4">
            <div className="flex border-b">
              {([['all', 'Tous'], ['link', '🔗 Par lien'], ['upload', '📤 Uploadés']] as const).map(([k, label]) => (
                <button key={k} onClick={() => setActiveTab(k)}
                  className={`px-6 py-4 font-medium text-sm transition-colors ${activeTab === k ? 'text-[#1988A7] border-b-2 border-[#1988A7]' : 'text-gray-500 hover:text-gray-900'}`}>
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* Filters */}
          <div className="bg-white rounded-lg shadow-sm p-4 mb-6 flex flex-col md:flex-row gap-3 items-center">
            <div className="flex-1 relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 w-5 h-5" />
              <input type="text" placeholder="Rechercher un document..."
                value={search} onChange={e => setSearch(e.target.value)}
                className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#1988A7] outline-none" />
            </div>
            <div className="flex items-center gap-2">
              <Filter className="w-4 h-4 text-gray-400" />
              <select value={filterType} onChange={e => setFilterType(e.target.value)}
                className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#1988A7] outline-none text-sm">
                <option value="">Tous les types</option>
                {DOC_TYPES.map(t => <option key={t} value={t}>{DOC_TYPE_LABELS[t]}</option>)}
              </select>
            </div>
            <p className="text-sm text-gray-500">{documents.length} document(s)</p>
          </div>

          {/* Documents grid */}
          {loading ? (
            <div className="p-12 text-center"><div className="animate-spin w-8 h-8 border-4 border-[#1988A7] border-t-transparent rounded-full mx-auto" /></div>
          ) : documents.length === 0 ? (
            <div className="bg-white rounded-lg p-12 text-center text-gray-400">
              <FileText className="w-16 h-16 mx-auto mb-4 text-gray-200" />
              <p className="font-semibold text-lg">Aucun document trouvé.</p>
              <div className="flex gap-3 justify-center mt-4">
                <button onClick={() => setShowLinkModal(true)} className="px-6 py-2 bg-[#1988A7] text-white rounded-lg font-medium hover:bg-[#146d8a]">
                  Ajouter par lien
                </button>
                <button onClick={() => setShowUploadModal(true)} className="px-6 py-2 border border-gray-300 text-gray-700 rounded-lg font-medium hover:bg-gray-50">
                  Uploader un fichier
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {documents.map(doc => (
                <div key={doc._id}
                  className="bg-white rounded-xl shadow-sm hover:shadow-md transition-shadow border border-gray-100 flex flex-col">
                  {/* Card body */}
                  <button onClick={() => handleOpen(doc)} className="flex-1 p-5 text-left hover:bg-gray-50 rounded-t-xl transition-colors">
                    <div className="text-4xl mb-3">{DOC_TYPE_ICONS[doc.type] || '📎'}</div>
                    <h3 className="font-semibold text-gray-900 text-sm line-clamp-2 mb-2">{doc.name}</h3>
                    <div className="flex gap-2 flex-wrap">
                      <span className="px-2 py-0.5 bg-blue-50 text-blue-600 rounded text-xs font-medium">
                        {DOC_TYPE_LABELS[doc.type]}
                      </span>
                      <span className={`px-2 py-0.5 rounded text-xs font-medium ${doc.storageType === 'LINK' ? 'bg-purple-50 text-purple-600' : 'bg-green-50 text-green-600'}`}>
                        {doc.storageType === 'LINK' ? '🔗 Lien' : '📤 Fichier'}
                      </span>
                    </div>
                    {doc.description && <p className="text-xs text-gray-500 mt-2 line-clamp-2">{doc.description}</p>}
                    <p className="text-xs text-gray-400 mt-3">{new Date(doc.createdAt).toLocaleDateString('fr-FR')}</p>
                  </button>
                  {/* Actions */}
                  <div className="border-t border-gray-100 px-4 py-3 flex justify-between items-center">
                    {doc.storageType === 'UPLOAD' ? (
                      <button onClick={(e) => { e.stopPropagation(); handleOpen(doc); }}
                        className="flex items-center gap-1 text-xs text-[#1988A7] hover:underline font-medium">
                        <Download className="w-4 h-4" /> Télécharger
                      </button>
                    ) : (
                      <a href={doc.url} target="_blank" rel="noreferrer"
                        className="flex items-center gap-1 text-xs text-[#1988A7] hover:underline font-medium">
                        <Link2 className="w-4 h-4" /> Ouvrir
                      </a>
                    )}
                    <div className="flex gap-1">
                      <button onClick={(e) => { e.stopPropagation(); openEditModal(doc); }}
                        className="p-1.5 text-blue-400 hover:text-blue-600 hover:bg-blue-50 rounded">
                        ✎
                      </button>
                      <button onClick={(e) => { e.stopPropagation(); handleDelete(doc._id, doc.name); }}
                        className="p-1.5 text-red-400 hover:text-red-600 hover:bg-red-50 rounded">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Modal — Ajouter par lien */}
        {showLinkModal && (
          <div className="fixed inset-0 backdrop-blur-md bg-black/50 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-xl max-w-md w-full p-8">
              <div className="flex justify-between items-start mb-6">
                <h3 className="text-xl font-bold text-gray-900 flex items-center gap-2"><Link2 className="w-5 h-5" /> Ajouter par lien</h3>
                <button onClick={() => setShowLinkModal(false)} className="text-gray-400 hover:text-gray-600 text-2xl leading-none">&times;</button>
              </div>
              <form onSubmit={handleAddLink} className="space-y-4">
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-1">Nom *</label>
                  <input className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#1988A7] outline-none"
                    value={linkForm.name} onChange={e => setLinkForm({ ...linkForm, name: e.target.value })} required placeholder="Ex: Rapport Q1 2026" />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-1">URL *</label>
                  <input type="url" className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#1988A7] outline-none"
                    value={linkForm.url} onChange={e => setLinkForm({ ...linkForm, url: e.target.value })} required placeholder="https://..." />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-1">Type</label>
                  <select className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#1988A7] outline-none"
                    value={linkForm.type} onChange={e => setLinkForm({ ...linkForm, type: e.target.value })}>
                    {DOC_TYPES.map(t => <option key={t} value={t}>{DOC_TYPE_ICONS[t]} {DOC_TYPE_LABELS[t]}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-1">Description</label>
                  <textarea rows={2} className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#1988A7] outline-none"
                    value={linkForm.description} onChange={e => setLinkForm({ ...linkForm, description: e.target.value })} />
                </div>
                <div className="flex gap-3 pt-2">
                  <button type="submit" disabled={submitting} className="flex-1 px-6 py-3 bg-[#1988A7] text-white rounded-lg font-semibold hover:bg-[#146d8a] disabled:opacity-50">
                    {submitting ? 'Ajout…' : 'Ajouter'}
                  </button>
                  <button type="button" onClick={() => setShowLinkModal(false)} className="flex-1 px-6 py-3 border border-gray-300 rounded-lg hover:bg-gray-50">Annuler</button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Modal — Upload fichier */}
        {showUploadModal && (
          <div className="fixed inset-0 backdrop-blur-md bg-black/50 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-xl max-w-md w-full p-8">
              <div className="flex justify-between items-start mb-6">
                <h3 className="text-xl font-bold text-gray-900 flex items-center gap-2"><Upload className="w-5 h-5" /> Uploader un fichier</h3>
                <button onClick={() => setShowUploadModal(false)} className="text-gray-400 hover:text-gray-600 text-2xl leading-none">&times;</button>
              </div>
              <form onSubmit={handleUpload} className="space-y-4">
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-1">Fichier * (PDF, Excel, Word, PPT, Image — max 20 Mo)</label>
                  <div className="border-2 border-dashed border-gray-300 rounded-lg p-6 text-center hover:border-[#1988A7] transition-colors cursor-pointer"
                    onClick={() => fileInputRef.current?.click()}>
                    {uploadFile ? (
                      <p className="text-[#1988A7] font-medium">{uploadFile.name} ({Math.round(uploadFile.size / 1024)} Ko)</p>
                    ) : (
                      <>
                        <Upload className="w-10 h-10 text-gray-300 mx-auto mb-2" />
                        <p className="text-gray-500 text-sm">Cliquer pour sélectionner</p>
                      </>
                    )}
                    <input ref={fileInputRef} type="file"
                      accept=".pdf,.xlsx,.xls,.docx,.doc,.pptx,.ppt,.png,.jpg,.jpeg"
                      className="hidden" onChange={e => setUploadFile(e.target.files?.[0] || null)} />
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-1">Nom (optionnel)</label>
                  <input className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#1988A7] outline-none"
                    value={uploadForm.name} onChange={e => setUploadForm({ ...uploadForm, name: e.target.value })} placeholder="Laissez vide pour utiliser le nom du fichier" />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-1">Description</label>
                  <textarea rows={2} className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#1988A7] outline-none"
                    value={uploadForm.description} onChange={e => setUploadForm({ ...uploadForm, description: e.target.value })} />
                </div>
                 <div className="flex gap-3 pt-2">
                  <button type="submit" disabled={submitting || !uploadFile} className="flex-1 px-6 py-3 bg-[#1988A7] text-white rounded-lg font-semibold hover:bg-[#146d8a] disabled:opacity-50">
                    {submitting ? 'Upload…' : 'Uploader'}
                  </button>
                  <button type="button" onClick={() => setShowUploadModal(false)} className="flex-1 px-6 py-3 border border-gray-300 rounded-lg hover:bg-gray-50">Annuler</button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Modal — Modifier métadonnées */}
        {showEditModal && editingDoc && (
          <div className="fixed inset-0 backdrop-blur-md bg-black/50 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-xl max-w-md w-full p-8">
              <div className="flex justify-between items-start mb-6">
                <h3 className="text-xl font-bold text-gray-900">Modifier le document</h3>
                <button onClick={() => setShowEditModal(false)} className="text-gray-400 hover:text-gray-600 text-2xl leading-none">&times;</button>
              </div>
              <form onSubmit={handleEditSubmit} className="space-y-4">
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-1">Nom *</label>
                  <input className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#1988A7] outline-none"
                    value={editForm.name} onChange={e => setEditForm({ ...editForm, name: e.target.value })} required />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-1">Type</label>
                  <select className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#1988A7] outline-none"
                    value={editForm.type} onChange={e => setEditForm({ ...editForm, type: e.target.value })}>
                    {DOC_TYPES.map(t => <option key={t} value={t}>{DOC_TYPE_ICONS[t]} {DOC_TYPE_LABELS[t]}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-semibold text-gray-700 mb-1">Description</label>
                  <textarea rows={2} className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-[#1988A7] outline-none"
                    value={editForm.description} onChange={e => setEditForm({ ...editForm, description: e.target.value })} />
                </div>
                <div className="flex gap-3 pt-2">
                  <button type="submit" disabled={submitting} className="flex-1 px-6 py-3 bg-[#1988A7] text-white rounded-lg font-semibold hover:bg-[#146d8a] disabled:opacity-50">
                    {submitting ? 'Modification…' : 'Modifier'}
                  </button>
                  <button type="button" onClick={() => setShowEditModal(false)} className="flex-1 px-6 py-3 border border-gray-300 rounded-lg hover:bg-gray-50">Annuler</button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </ProtectedRoute>
  );
}

import { useState, useEffect, useCallback, useRef } from 'react';
import { Download, Brain, RefreshCw, Plus } from 'lucide-react';
import { leadsApi } from '../api/leads.js';
import { useLeadStore } from '../store/useLeadStore.js';
import { SearchForm } from '../components/leads/SearchForm.jsx';
import { LeadTable } from '../components/leads/LeadTable.jsx';
import { LeadDetail } from '../components/leads/LeadDetail.jsx';
import { CreateLeadModal } from '../components/leads/CreateLeadModal.jsx';
import { Button } from '../components/ui/Button.jsx';

const STATUS_FILTERS = [
  { value: '',          label: 'Todos' },
  { value: 'raw',       label: 'Sin procesar' },
  { value: 'scraped',   label: 'Scrapeados' },
  { value: 'analyzing', label: 'Analizando' },
  { value: 'analyzed',  label: 'Analizados' },
  { value: 'error',     label: 'Con error' },
];

const OUTREACH_FILTERS = [
  { value: '',         label: 'Todos' },
  { value: 'pending',  label: 'Pendiente' },
  { value: 'sent',     label: 'Enviado' },
  { value: 'replied',  label: 'Respondió' },
  { value: 'closed',   label: 'Cerrado' },
];

export function LeadsPage() {
  const { leads, pagination, filters, setLeads, setFilters, updateLead, removeLead, setSelectedLead, selectedLead } =
    useLeadStore();

  const [searching, setSearching]   = useState(false);
  const [loading, setLoading]       = useState(false);
  const [analyzingIds, setAnalyzingIds] = useState(new Set());
  const [scrapeJobId, setScrapeJobId]   = useState(null);
  const [error, setError]     = useState(null);
  const [success, setSuccess] = useState(null);
  const [showCreateModal, setShowCreateModal] = useState(false);

  // Guarda los intervalos activos por leadId para limpiarlos si el componente desmonta
  const activePolls = useRef({});
  useEffect(() => {
    return () => { Object.values(activePolls.current).forEach(clearInterval); };
  }, []);

  // ── Carga de leads ─────────────────────────────────────────────────────────
  const fetchLeads = useCallback(async () => {
    setLoading(true);
    try {
      const res = await leadsApi.list(filters);
      setLeads(res.data, res.pagination);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => { fetchLeads(); }, [fetchLeads]);

  // ── Polling del job de scraping ────────────────────────────────────────────
  useEffect(() => {
    if (!scrapeJobId) return;
    const interval = setInterval(async () => {
      try {
        const res = await leadsApi.getJobStatus('scrape', scrapeJobId);
        if (res.data.state === 'completed' || res.data.state === 'failed') {
          setScrapeJobId(null);
          setSearching(false);
          fetchLeads();
        }
      } catch {
        setScrapeJobId(null);
        setSearching(false);
      }
    }, 2500);
    return () => clearInterval(interval);
  }, [scrapeJobId, fetchLeads]);

  // ── Handlers ───────────────────────────────────────────────────────────────
  const handleSearch = async ({ category, city, limit }) => {
    setSearching(true);
    setError(null);
    try {
      const res = await leadsApi.search({ category, city, limit });
      if (res.status === 'already_queued') {
        setError('Ya hay un scraping en curso para esta búsqueda. Esperá unos segundos.');
        setSearching(false);
        return;
      }
      setScrapeJobId(res.jobId);
      setFilters({ category, city, page: 1 });
    } catch (err) {
      setError(err.message);
      setSearching(false);
    }
  };

  const handleAnalyze = async (id) => {
    setAnalyzingIds((prev) => new Set([...prev, id]));
    try {
      const res = await leadsApi.analyze(id);
      const poll = setInterval(async () => {
        try {
          const { data } = await leadsApi.getJobStatus('ai', res.jobId);
          if (data.state === 'completed') {
            clearInterval(poll);
            delete activePolls.current[id];
            setAnalyzingIds((prev) => { const s = new Set(prev); s.delete(id); return s; });
            const updated = await leadsApi.getById(id);
            updateLead(id, updated.data);
          } else if (data.state === 'failed') {
            clearInterval(poll);
            delete activePolls.current[id];
            setAnalyzingIds((prev) => { const s = new Set(prev); s.delete(id); return s; });
            updateLead(id, { status: 'error' });
          }
        } catch {
          clearInterval(poll);
          delete activePolls.current[id];
          setAnalyzingIds((prev) => { const s = new Set(prev); s.delete(id); return s; });
        }
      }, 2000);
      activePolls.current[id] = poll;
    } catch (err) {
      setError(err.message);
      setAnalyzingIds((prev) => { const s = new Set(prev); s.delete(id); return s; });
    }
  };

  const handleRegenerate = async (id) => {
    setAnalyzingIds((prev) => new Set([...prev, id]));
    try {
      await leadsApi.regenerateOutreach(id);
      // Re-fetch para evitar merge con datos stale del store
      const updated = await leadsApi.getById(id);
      updateLead(id, updated.data);
    } catch (err) {
      setError(err.message);
    } finally {
      setAnalyzingIds((prev) => { const s = new Set(prev); s.delete(id); return s; });
    }
  };

  const handleUpdateOutreach = async (id, status) => {
    try {
      const res = await leadsApi.updateOutreach(id, status);
      updateLead(id, res.data);
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('¿Eliminar este lead?')) return;
    try {
      await leadsApi.delete(id);
      removeLead(id);
    } catch (err) {
      setError(err.message);
    }
  };

  const handleAnalyzeBulk = async () => {
    if (!window.confirm('¿Analizar todos los leads sin analizar?')) return;
    try {
      const res = await leadsApi.analyzeBulk();
      setSuccess(`${res.queued} leads encolados para análisis IA.`);
      setTimeout(() => setSuccess(null), 4000);
    } catch (err) {
      setError(err.message);
    }
  };

  const handleCreate = async (data) => {
    const res = await leadsApi.create(data);
    // Incorporar el nuevo lead al inicio de la lista sin refetch
    useLeadStore.setState((state) => ({
      leads: [res.data, ...state.leads],
      pagination: state.pagination
        ? { ...state.pagination, total: state.pagination.total + 1 }
        : state.pagination,
    }));
    setSuccess('Lead creado correctamente.');
    setTimeout(() => setSuccess(null), 4000);
  };

  // ── Render ─────────────────────────────────────────────────────────────────
  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Lead Generator</h1>
          <p className="text-gray-500 dark:text-gray-400 text-sm mt-0.5">
            {pagination?.total ?? 0} leads en base de datos
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" size="sm" onClick={fetchLeads} loading={loading}>
            <RefreshCw size={14} />
            Actualizar
          </Button>
          <Button variant="secondary" size="sm" onClick={handleAnalyzeBulk}>
            <Brain size={14} />
            Analizar todos
          </Button>
          <Button variant="secondary" size="sm" onClick={() => leadsApi.exportXlsx(filters)}>
            <Download size={14} />
            Exportar XLSX
          </Button>
          <Button size="sm" onClick={() => setShowCreateModal(true)}>
            <Plus size={14} />
            Crear lead
          </Button>
        </div>
      </div>

      {error && (
        <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg px-4 py-3 text-sm text-red-700 dark:text-red-400 flex justify-between items-center">
          <span>{error}</span>
          <button onClick={() => setError(null)} className="text-red-400 hover:text-red-600 dark:hover:text-red-300 font-bold ml-4 text-base">×</button>
        </div>
      )}

      {success && (
        <div className="bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 rounded-lg px-4 py-3 text-sm text-green-700 dark:text-green-400 flex justify-between items-center">
          <span>{success}</span>
          <button onClick={() => setSuccess(null)} className="text-green-400 hover:text-green-600 dark:hover:text-green-300 font-bold ml-4 text-base">×</button>
        </div>
      )}

      {searching && (
        <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg px-4 py-3 text-sm text-blue-700 dark:text-blue-400">
          Buscando leads... el scraping puede tardar hasta 30 segundos.
        </div>
      )}

      <SearchForm onSearch={handleSearch} loading={searching} />

      {/* Filtros rápidos por estado del pipeline */}
      <div className="space-y-2">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-xs text-gray-400 dark:text-gray-500 font-medium w-16">Pipeline</span>
          {STATUS_FILTERS.map(({ value, label }) => (
            <button
              key={value}
              onClick={() => setFilters({ status: value, page: 1 })}
              className={`px-3 py-1 rounded-full text-xs font-medium transition-colors ${
                filters.status === value
                  ? 'bg-blue-600 text-white'
                  : 'bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-600'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-xs text-gray-400 dark:text-gray-500 font-medium w-16">Outreach</span>
          {OUTREACH_FILTERS.map(({ value, label }) => (
            <button
              key={value}
              onClick={() => setFilters({ outreachStatus: value, page: 1 })}
              className={`px-3 py-1 rounded-full text-xs font-medium transition-colors ${
                filters.outreachStatus === value
                  ? 'bg-indigo-600 text-white'
                  : 'bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-600'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700">
        <LeadTable
          leads={leads}
          onAnalyze={handleAnalyze}
          onDelete={handleDelete}
          onSelect={setSelectedLead}
          onMarkSent={(id) => handleUpdateOutreach(id, 'sent')}
          analyzingIds={analyzingIds}
          hasActiveFilters={!!(filters.category || filters.city || filters.status || filters.outreachStatus)}
        />
        {pagination && pagination.totalPages > 1 && (
          <div className="flex items-center justify-between px-6 py-4 border-t border-gray-200 dark:border-gray-700">
            <p className="text-sm text-gray-500 dark:text-gray-400">
              Página {pagination.page} de {pagination.totalPages}
            </p>
            <div className="flex gap-2">
              <Button
                variant="secondary"
                size="sm"
                disabled={!pagination.hasPrev}
                onClick={() => setFilters({ page: pagination.page - 1 })}
              >
                Anterior
              </Button>
              <Button
                variant="secondary"
                size="sm"
                disabled={!pagination.hasNext}
                onClick={() => setFilters({ page: pagination.page + 1 })}
              >
                Siguiente
              </Button>
            </div>
          </div>
        )}
      </div>

      {selectedLead && (
        <LeadDetail
          lead={selectedLead}
          onClose={() => setSelectedLead(null)}
          onAnalyze={handleAnalyze}
          onRegenerate={handleRegenerate}
          onUpdateOutreach={handleUpdateOutreach}
          analyzing={analyzingIds.has(selectedLead._id)}
        />
      )}

      {showCreateModal && (
        <CreateLeadModal
          onClose={() => setShowCreateModal(false)}
          onCreate={handleCreate}
        />
      )}
    </div>
  );
}

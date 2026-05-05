import { useState, useEffect, useCallback } from 'react';
import { Download, Brain, RefreshCw } from 'lucide-react';
import { leadsApi } from '../api/leads.js';
import { useLeadStore } from '../store/useLeadStore.js';
import { SearchForm } from '../components/leads/SearchForm.jsx';
import { LeadTable } from '../components/leads/LeadTable.jsx';
import { LeadDetail } from '../components/leads/LeadDetail.jsx';
import { Button } from '../components/ui/Button.jsx';

export function LeadsPage() {
  const { leads, pagination, filters, setLeads, setFilters, updateLead, removeLead, setSelectedLead, selectedLead } =
    useLeadStore();

  const [searching, setSearching] = useState(false);
  const [loading, setLoading] = useState(false);
  const [analyzingIds, setAnalyzingIds] = useState(new Set());
  const [scrapeJobId, setScrapeJobId] = useState(null);
  const [error, setError] = useState(null);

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

  // Polling del job de scraping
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

  const handleSearch = async ({ category, city, limit }) => {
    setSearching(true);
    setError(null);
    try {
      const res = await leadsApi.search({ category, city, limit });
      setScrapeJobId(res.jobId);
      setFilters({ category, city });
    } catch (err) {
      setError(err.message);
      setSearching(false);
    }
  };

  const handleAnalyze = async (id) => {
    setAnalyzingIds((prev) => new Set([...prev, id]));
    try {
      const res = await leadsApi.analyze(id);
      // Polling del job IA
      const poll = setInterval(async () => {
        try {
          const status = await leadsApi.getJobStatus('ai', res.jobId);
          if (status.data.state === 'completed') {
            clearInterval(poll);
            setAnalyzingIds((prev) => { const s = new Set(prev); s.delete(id); return s; });
            const updated = await leadsApi.getById(id);
            updateLead(id, updated.data);
          } else if (status.data.state === 'failed') {
            clearInterval(poll);
            setAnalyzingIds((prev) => { const s = new Set(prev); s.delete(id); return s; });
            updateLead(id, { status: 'error' });
          }
        } catch { clearInterval(poll); }
      }, 2000);
    } catch (err) {
      setError(err.message);
      setAnalyzingIds((prev) => { const s = new Set(prev); s.delete(id); return s; });
    }
  };

  const handleRegenerate = async (id) => {
    setAnalyzingIds((prev) => new Set([...prev, id]));
    try {
      const res = await leadsApi.regenerateOutreach(id);
      updateLead(id, { aiAnalysis: { ...selectedLead?.aiAnalysis, outreachMessage: res.data.message } });
    } catch (err) {
      setError(err.message);
    } finally {
      setAnalyzingIds((prev) => { const s = new Set(prev); s.delete(id); return s; });
    }
  };

  const handleDelete = async (id) => {
    if (!confirm('¿Eliminar este lead?')) return;
    try {
      await leadsApi.delete(id);
      removeLead(id);
    } catch (err) {
      setError(err.message);
    }
  };

  const handleAnalyzeBulk = async () => {
    if (!confirm(`¿Analizar todos los leads sin analizar?`)) return;
    try {
      const res = await leadsApi.analyzeBulk();
      alert(`${res.queued} leads encolados para análisis IA.`);
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Lead Generator</h1>
          <p className="text-gray-500 text-sm mt-0.5">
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
          <Button variant="secondary" size="sm" onClick={() => leadsApi.exportCsv(filters)}>
            <Download size={14} />
            Exportar CSV
          </Button>
        </div>
      </div>

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg px-4 py-3 text-sm text-red-700 flex justify-between">
          <span>{error}</span>
          <button onClick={() => setError(null)} className="text-red-400 hover:text-red-600 font-medium">×</button>
        </div>
      )}

      {searching && (
        <div className="bg-blue-50 border border-blue-200 rounded-lg px-4 py-3 text-sm text-blue-700">
          Buscando leads... el scraping puede tardar hasta 30 segundos.
        </div>
      )}

      <SearchForm onSearch={handleSearch} loading={searching} />

      {/* Filtros rápidos */}
      <div className="flex gap-2">
        {['', 'raw', 'analyzed', 'error'].map((s) => (
          <button
            key={s}
            onClick={() => setFilters({ status: s })}
            className={`px-3 py-1 rounded-full text-xs font-medium transition-colors ${
              filters.status === s ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
            }`}
          >
            {s || 'Todos'}
          </button>
        ))}
      </div>

      <div className="bg-white rounded-xl border border-gray-200">
        <LeadTable
          leads={leads}
          onAnalyze={handleAnalyze}
          onDelete={handleDelete}
          onSelect={setSelectedLead}
          analyzingIds={analyzingIds}
        />
        {pagination && pagination.totalPages > 1 && (
          <div className="flex items-center justify-between px-6 py-4 border-t border-gray-200">
            <p className="text-sm text-gray-500">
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
          analyzing={analyzingIds.has(selectedLead._id)}
        />
      )}
    </div>
  );
}

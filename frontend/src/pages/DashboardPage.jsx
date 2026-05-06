import { useEffect, useState, useCallback } from 'react';
import { Users, Brain, AlertCircle, RefreshCw, Send } from 'lucide-react';
import { leadsApi } from '../api/leads.js';
import { Button } from '../components/ui/Button.jsx';

function StatCard({ label, value, icon: Icon, color }) {
  return (
    <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-5">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm text-gray-500 dark:text-gray-400">{label}</p>
          <p className="text-3xl font-bold text-gray-900 dark:text-white mt-1">{value ?? '—'}</p>
        </div>
        <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${color}`}>
          <Icon size={22} />
        </div>
      </div>
    </div>
  );
}

export function DashboardPage() {
  const [stats, setStats]     = useState(null);
  const [ollama, setOllama]   = useState(null);
  const [loading, setLoading] = useState(false);

  const fetchStats = useCallback(async () => {
    setLoading(true);
    try {
      // Stats y Ollama en paralelo pero separados: si Ollama falla (503), no cancela las stats
      const [all, analyzed, pending, errors] = await Promise.all([
        leadsApi.list({ limit: 1 }),
        leadsApi.list({ status: 'analyzed', limit: 1 }),
        leadsApi.list({ status: 'analyzed', outreachStatus: 'pending', limit: 1 }),
        leadsApi.list({ status: 'error', limit: 1 }),
      ]);
      setStats({
        total:    all.pagination.total,
        analyzed: analyzed.pagination.total,
        pending:  pending.pagination.total,
        errors:   errors.pagination.total,
      });
    } catch {
      // Falla silenciosa — puede pasar si MongoDB no está listo aún
    } finally {
      setLoading(false);
    }

    // Ollama independiente: devuelve 503 cuando offline, lo manejamos sin lanzar
    leadsApi.ollamaHealth()
      .then((res) => setOllama(res.data))
      .catch(() => setOllama({ online: false, models: [], configured: '—', modelAvailable: false }));
  }, []);

  useEffect(() => { fetchStats(); }, [fetchStats]);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Dashboard</h1>
        <Button variant="secondary" size="sm" onClick={fetchStats} loading={loading}>
          <RefreshCw size={14} />
          Actualizar
        </Button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Total Leads"         value={stats?.total}    icon={Users}       color="bg-blue-50 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400" />
        <StatCard label="Analizados"          value={stats?.analyzed} icon={Brain}       color="bg-green-50 text-green-600 dark:bg-green-900/30 dark:text-green-400" />
        <StatCard label="Pendientes de envío" value={stats?.pending}  icon={Send}        color="bg-indigo-50 text-indigo-600 dark:bg-indigo-900/30 dark:text-indigo-400" />
        <StatCard label="Con errores"         value={stats?.errors}   icon={AlertCircle} color="bg-red-50 text-red-600 dark:bg-red-900/30 dark:text-red-400" />
      </div>

      {/* Estado Ollama */}
      <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-5">
        <h2 className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-3">Estado de Ollama</h2>
        {ollama ? (
          <div className="flex items-center gap-3 flex-wrap">
            <div className={`w-2.5 h-2.5 rounded-full flex-shrink-0 ${ollama.online ? 'bg-green-500' : 'bg-red-500'}`} />
            <span className="text-sm text-gray-700 dark:text-gray-300">
              {ollama.online ? `Conectado · Modelo: ${ollama.configured}` : 'Sin conexión con Ollama'}
            </span>
            {!ollama.modelAvailable && ollama.online && (
              <span className="text-xs text-yellow-600 bg-yellow-50 dark:bg-yellow-900/30 dark:text-yellow-400 px-2 py-0.5 rounded">
                Modelo no descargado · Ejecutá: ollama pull {ollama.configured}
              </span>
            )}
          </div>
        ) : (
          <p className="text-sm text-gray-400">{loading ? 'Verificando...' : 'Sin datos'}</p>
        )}
      </div>
    </div>
  );
}

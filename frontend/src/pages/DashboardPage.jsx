import { useEffect, useState } from 'react';
import { leadsApi } from '../api/leads.js';
import { Users, Brain, AlertCircle, CheckCircle } from 'lucide-react';

function StatCard({ label, value, icon: Icon, color }) {
  return (
    <div className="bg-white rounded-xl border border-gray-200 p-5">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm text-gray-500">{label}</p>
          <p className="text-3xl font-bold text-gray-900 mt-1">{value ?? '—'}</p>
        </div>
        <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${color}`}>
          <Icon size={22} />
        </div>
      </div>
    </div>
  );
}

export function DashboardPage() {
  const [stats, setStats] = useState(null);
  const [ollama, setOllama] = useState(null);

  useEffect(() => {
    Promise.all([
      leadsApi.list({ limit: 1 }),
      leadsApi.list({ status: 'analyzed', limit: 1 }),
      leadsApi.list({ status: 'error', limit: 1 }),
      leadsApi.ollamaHealth(),
    ]).then(([all, analyzed, errors, health]) => {
      setStats({
        total: all.pagination.total,
        analyzed: analyzed.pagination.total,
        errors: errors.pagination.total,
      });
      setOllama(health.data);
    }).catch(() => {});
  }, []);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <StatCard label="Total Leads" value={stats?.total} icon={Users} color="bg-blue-50 text-blue-600" />
        <StatCard label="Analizados" value={stats?.analyzed} icon={Brain} color="bg-green-50 text-green-600" />
        <StatCard label="Con errores" value={stats?.errors} icon={AlertCircle} color="bg-red-50 text-red-600" />
      </div>

      {/* Estado Ollama */}
      <div className="bg-white rounded-xl border border-gray-200 p-5">
        <h2 className="text-sm font-semibold text-gray-700 mb-3">Estado de Ollama</h2>
        {ollama ? (
          <div className="flex items-center gap-3">
            <div className={`w-2.5 h-2.5 rounded-full ${ollama.online ? 'bg-green-500' : 'bg-red-500'}`} />
            <span className="text-sm text-gray-700">
              {ollama.online ? `Conectado · Modelo: ${ollama.configured}` : 'Sin conexión con Ollama'}
            </span>
            {!ollama.modelAvailable && ollama.online && (
              <span className="text-xs text-yellow-600 bg-yellow-50 px-2 py-0.5 rounded">
                Modelo no descargado · Ejecutá: ollama pull {ollama.configured}
              </span>
            )}
          </div>
        ) : (
          <p className="text-sm text-gray-400">Verificando...</p>
        )}
      </div>
    </div>
  );
}

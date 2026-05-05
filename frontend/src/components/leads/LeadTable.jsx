import { ExternalLink, Brain, Trash2, RefreshCw } from 'lucide-react';
import { Badge } from '../ui/Badge.jsx';
import { Button } from '../ui/Button.jsx';

export function LeadTable({ leads, onAnalyze, onDelete, onSelect, analyzingIds }) {
  if (!leads.length) {
    return (
      <div className="text-center py-16 text-gray-400">
        <p className="text-lg">No hay leads aún.</p>
        <p className="text-sm mt-1">Usá el buscador para encontrar negocios.</p>
      </div>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-gray-200 text-left text-gray-500 text-xs uppercase tracking-wider">
            <th className="pb-3 pr-4">Negocio</th>
            <th className="pb-3 pr-4">Rubro</th>
            <th className="pb-3 pr-4">Ciudad</th>
            <th className="pb-3 pr-4">Rating</th>
            <th className="pb-3 pr-4">Estado</th>
            <th className="pb-3">Acciones</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100">
          {leads.map((lead) => (
            <tr key={lead._id} className="hover:bg-gray-50 transition-colors">
              <td className="py-3 pr-4">
                <button
                  onClick={() => onSelect(lead)}
                  className="text-left font-medium text-gray-900 hover:text-blue-600 transition-colors"
                >
                  {lead.name}
                </button>
                {lead.website && (
                  <a
                    href={lead.website}
                    target="_blank"
                    rel="noreferrer"
                    className="ml-2 text-gray-400 hover:text-blue-500"
                  >
                    <ExternalLink size={12} className="inline" />
                  </a>
                )}
              </td>
              <td className="py-3 pr-4 text-gray-600">{lead.category}</td>
              <td className="py-3 pr-4 text-gray-600">{lead.city}</td>
              <td className="py-3 pr-4 text-gray-600">
                {lead.rating ? `⭐ ${lead.rating}` : '—'}
              </td>
              <td className="py-3 pr-4">
                <Badge status={lead.status} />
              </td>
              <td className="py-3">
                <div className="flex items-center gap-1">
                  <Button
                    variant="ghost"
                    size="sm"
                    title="Analizar con IA"
                    loading={analyzingIds?.has(lead._id)}
                    disabled={lead.status === 'analyzing'}
                    onClick={() => onAnalyze(lead._id)}
                  >
                    <Brain size={14} />
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    title="Eliminar"
                    onClick={() => onDelete(lead._id)}
                  >
                    <Trash2 size={14} className="text-red-400" />
                  </Button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

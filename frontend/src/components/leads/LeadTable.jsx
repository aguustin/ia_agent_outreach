import { ExternalLink, Brain, Trash2, SendHorizonal, CheckCheck } from 'lucide-react';
import { Badge, OutreachBadge } from '../ui/Badge.jsx';
import { Button } from '../ui/Button.jsx';

export function LeadTable({ leads, onAnalyze, onDelete, onSelect, onMarkSent, analyzingIds, hasActiveFilters }) {
  if (!leads.length) {
    return (
      <div className="text-center py-16 text-gray-400 dark:text-gray-500">
        {hasActiveFilters ? (
          <>
            <p className="text-lg">Sin resultados para este filtro.</p>
            <p className="text-sm mt-1">Probá cambiando los filtros o buscando otro rubro.</p>
          </>
        ) : (
          <>
            <p className="text-lg">No hay leads aún.</p>
            <p className="text-sm mt-1">Usá el buscador para encontrar negocios.</p>
          </>
        )}
      </div>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-gray-200 dark:border-gray-700 text-left text-gray-500 dark:text-gray-400 text-xs uppercase tracking-wider">
            <th className="pb-3 px-6">Negocio</th>
            <th className="pb-3 pr-4">Rubro</th>
            <th className="pb-3 pr-4">Ciudad</th>
            <th className="pb-3 pr-4">Rating</th>
            <th className="pb-3 pr-4">Estado</th>
            <th className="pb-3">Acciones</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
          {leads.map((lead) => (
            <tr key={lead._id} className="hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors">
              <td className="py-3 px-6">
                <button
                  onClick={() => onSelect(lead)}
                  className="text-left font-medium text-gray-900 dark:text-gray-100 hover:text-blue-600 dark:hover:text-blue-400 transition-colors"
                >
                  {lead.name}
                </button>
                {lead.website && (
                  <a
                    href={lead.website}
                    target="_blank"
                    rel="noreferrer"
                    className="ml-2 text-gray-400 hover:text-blue-500 dark:hover:text-blue-400"
                    title={lead.website}
                  >
                    <ExternalLink size={12} className="inline" />
                  </a>
                )}
              </td>
              <td className="py-3 pr-4 text-gray-600 dark:text-gray-400">{lead.category}</td>
              <td className="py-3 pr-4 text-gray-600 dark:text-gray-400">{lead.city}</td>
              <td className="py-3 pr-4 text-gray-600 dark:text-gray-400">
                {lead.rating ? `⭐ ${lead.rating}` : '—'}
              </td>
              <td className="py-3 pr-4">
                <div className="flex flex-col gap-1 items-start">
                  <Badge status={lead.status} />
                  {lead.status === 'analyzed' && lead.outreachStatus && lead.outreachStatus !== 'pending' && (
                    <OutreachBadge status={lead.outreachStatus} />
                  )}
                </div>
              </td>
              <td className="py-3 pr-6">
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
                  {lead.status === 'analyzed' && (
                    lead.outreachStatus === 'sent' || lead.outreachStatus === 'replied' || lead.outreachStatus === 'closed'
                      ? (
                        <Button variant="ghost" size="sm" disabled title="Mensaje enviado">
                          <CheckCheck size={14} className="text-green-500" />
                        </Button>
                      ) : (
                        <Button
                          variant="ghost"
                          size="sm"
                          title="Marcar como enviado"
                          onClick={() => onMarkSent(lead._id)}
                        >
                          <SendHorizonal size={14} className="text-blue-500" />
                        </Button>
                      )
                  )}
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

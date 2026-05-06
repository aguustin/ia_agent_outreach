import { X, Brain, RefreshCw, Copy, ExternalLink } from 'lucide-react';
import { Badge, OutreachBadge } from '../ui/Badge.jsx';
import { Button } from '../ui/Button.jsx';

const OUTREACH_ACTIONS = [
  { value: 'pending',  label: 'Pendiente' },
  { value: 'sent',     label: 'Enviado' },
  { value: 'replied',  label: 'Respondió' },
  { value: 'closed',   label: 'Cerrado' },
];

export function LeadDetail({ lead, onClose, onAnalyze, onRegenerate, onUpdateOutreach, analyzing }) {
  if (!lead) return null;

  const copyToClipboard = (text) => navigator.clipboard.writeText(text);

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">

        {/* Header */}
        <div className="flex items-start justify-between p-6 border-b border-gray-200 dark:border-gray-700">
          <div>
            <h2 className="text-xl font-bold text-gray-900 dark:text-white">{lead.name}</h2>
            <p className="text-gray-500 dark:text-gray-400 text-sm mt-0.5">{lead.category} · {lead.city}</p>
          </div>
          <div className="flex items-center gap-2">
            <Badge status={lead.status} />
            <button onClick={onClose} className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 ml-2">
              <X size={20} />
            </button>
          </div>
        </div>

        <div className="p-6 space-y-5">
          {/* Datos básicos */}
          <div className="grid grid-cols-2 gap-4 text-sm">
            {lead.website && (
              <div>
                <p className="text-gray-500 dark:text-gray-400 text-xs mb-0.5">Website</p>
                <a href={lead.website} target="_blank" rel="noreferrer" className="text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-1">
                  {lead.website}
                  <ExternalLink size={11} />
                </a>
              </div>
            )}
            {lead.googleMapsUrl && (
              <div>
                <p className="text-gray-500 dark:text-gray-400 text-xs mb-0.5">Google Maps</p>
                <a href={lead.googleMapsUrl} target="_blank" rel="noreferrer" className="text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-1 text-sm">
                  Ver en Maps
                  <ExternalLink size={11} />
                </a>
              </div>
            )}
            {lead.contact?.email && (
              <div>
                <p className="text-gray-500 dark:text-gray-400 text-xs mb-0.5">Email</p>
                <p className="text-gray-900 dark:text-gray-100">{lead.contact.email}</p>
              </div>
            )}
            {lead.contact?.phone && (
              <div>
                <p className="text-gray-500 dark:text-gray-400 text-xs mb-0.5">Teléfono</p>
                <p className="text-gray-900 dark:text-gray-100">{lead.contact.phone}</p>
              </div>
            )}
            {lead.rating && (
              <div>
                <p className="text-gray-500 dark:text-gray-400 text-xs mb-0.5">Rating</p>
                <p className="text-gray-900 dark:text-gray-100">⭐ {lead.rating} ({lead.reviewCount ?? 0} reseñas)</p>
              </div>
            )}
            {lead.address && (
              <div className="col-span-2">
                <p className="text-gray-500 dark:text-gray-400 text-xs mb-0.5">Dirección</p>
                <p className="text-gray-900 dark:text-gray-100">{lead.address}</p>
              </div>
            )}
          </div>

          {/* Análisis IA */}
          {lead.aiAnalysis ? (
            <div className="bg-gray-50 dark:bg-gray-700/50 rounded-xl p-4 space-y-3">
              <h3 className="font-semibold text-gray-900 dark:text-white text-sm">Análisis IA</h3>

              {lead.aiAnalysis.summary && (
                <div>
                  <p className="text-xs text-gray-500 dark:text-gray-400 mb-1">Resumen</p>
                  <p className="text-gray-700 dark:text-gray-300 text-sm">{lead.aiAnalysis.summary}</p>
                </div>
              )}

              {lead.aiAnalysis.painPoints?.length > 0 && (
                <div>
                  <p className="text-xs text-gray-500 dark:text-gray-400 mb-1">Problemas identificados</p>
                  <ul className="list-disc list-inside text-sm text-gray-700 dark:text-gray-300 space-y-1">
                    {lead.aiAnalysis.painPoints.map((p, i) => <li key={i}>{p}</li>)}
                  </ul>
                </div>
              )}

              {lead.aiAnalysis.opportunities?.length > 0 && (
                <div>
                  <p className="text-xs text-gray-500 dark:text-gray-400 mb-1">Oportunidades</p>
                  <ul className="list-disc list-inside text-sm text-gray-700 dark:text-gray-300 space-y-1">
                    {lead.aiAnalysis.opportunities.map((o, i) => <li key={i}>{o}</li>)}
                  </ul>
                </div>
              )}

              {lead.aiAnalysis.outreachMessage && (
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <p className="text-xs text-gray-500 dark:text-gray-400">Mensaje Outreach</p>
                    <button
                      onClick={() => copyToClipboard(lead.aiAnalysis.outreachMessage)}
                      className="text-gray-400 hover:text-blue-500 dark:hover:text-blue-400"
                      title="Copiar al portapapeles"
                    >
                      <Copy size={14} />
                    </button>
                  </div>
                  <pre className="text-sm text-gray-700 dark:text-gray-300 whitespace-pre-wrap bg-white dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-600 p-3 font-sans">
                    {lead.aiAnalysis.outreachMessage}
                  </pre>
                  <Button
                    variant="secondary"
                    size="sm"
                    className="mt-2"
                    loading={analyzing}
                    onClick={() => onRegenerate(lead._id)}
                  >
                    <RefreshCw size={13} />
                    Regenerar mensaje
                  </Button>
                </div>
              )}
            </div>
          ) : (
            <div className="bg-blue-50 dark:bg-blue-900/20 rounded-xl p-4 text-center">
              <p className="text-sm text-blue-700 dark:text-blue-400 mb-3">Este lead no tiene análisis IA todavía.</p>
              <Button loading={analyzing} onClick={() => onAnalyze(lead._id)}>
                <Brain size={15} />
                Analizar con IA
              </Button>
            </div>
          )}

          {/* Gestión de outreach */}
          {lead.status === 'analyzed' && (
            <div className="border-t border-gray-200 dark:border-gray-700 pt-4">
              <div className="flex items-center justify-between mb-3">
                <h3 className="font-semibold text-gray-900 dark:text-white text-sm">Estado de Outreach</h3>
                <OutreachBadge status={lead.outreachStatus} />
              </div>
              <div className="flex flex-wrap gap-2">
                {OUTREACH_ACTIONS.map(({ value, label }) => (
                  <button
                    key={value}
                    disabled={lead.outreachStatus === value}
                    onClick={() => onUpdateOutreach(lead._id, value)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                      lead.outreachStatus === value
                        ? 'bg-gray-200 dark:bg-gray-600 text-gray-400 dark:text-gray-500 cursor-default'
                        : 'bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 text-gray-700 dark:text-gray-300 cursor-pointer'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              {lead.outreachSentAt && (
                <p className="text-xs text-gray-400 dark:text-gray-500 mt-2">
                  Enviado el {new Date(lead.outreachSentAt).toLocaleDateString('es-AR', { day: 'numeric', month: 'long', year: 'numeric' })}
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

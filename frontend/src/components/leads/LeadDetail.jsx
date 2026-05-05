import { X, Brain, RefreshCw, Copy } from 'lucide-react';
import { Badge } from '../ui/Badge.jsx';
import { Button } from '../ui/Button.jsx';

export function LeadDetail({ lead, onClose, onAnalyze, onRegenerate, analyzing }) {
  if (!lead) return null;

  const copyToClipboard = (text) => navigator.clipboard.writeText(text);

  return (
    <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-start justify-between p-6 border-b border-gray-200">
          <div>
            <h2 className="text-xl font-bold text-gray-900">{lead.name}</h2>
            <p className="text-gray-500 text-sm mt-0.5">
              {lead.category} · {lead.city}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Badge status={lead.status} />
            <button onClick={onClose} className="text-gray-400 hover:text-gray-600 ml-2">
              <X size={20} />
            </button>
          </div>
        </div>

        {/* Datos básicos */}
        <div className="p-6 space-y-4">
          <div className="grid grid-cols-2 gap-4 text-sm">
            {lead.website && (
              <div>
                <p className="text-gray-500 text-xs">Website</p>
                <a href={lead.website} target="_blank" rel="noreferrer" className="text-blue-600 hover:underline">
                  {lead.website}
                </a>
              </div>
            )}
            {lead.contact?.email && (
              <div>
                <p className="text-gray-500 text-xs">Email</p>
                <p className="text-gray-900">{lead.contact.email}</p>
              </div>
            )}
            {lead.contact?.phone && (
              <div>
                <p className="text-gray-500 text-xs">Teléfono</p>
                <p className="text-gray-900">{lead.contact.phone}</p>
              </div>
            )}
            {lead.rating && (
              <div>
                <p className="text-gray-500 text-xs">Rating</p>
                <p className="text-gray-900">⭐ {lead.rating} ({lead.reviewCount ?? 0} reseñas)</p>
              </div>
            )}
          </div>

          {/* Análisis IA */}
          {lead.aiAnalysis ? (
            <div className="bg-gray-50 rounded-xl p-4 space-y-3">
              <h3 className="font-semibold text-gray-900 text-sm">Análisis IA</h3>

              {lead.aiAnalysis.summary && (
                <div>
                  <p className="text-xs text-gray-500 mb-1">Resumen</p>
                  <p className="text-gray-700 text-sm">{lead.aiAnalysis.summary}</p>
                </div>
              )}

              {lead.aiAnalysis.painPoints?.length > 0 && (
                <div>
                  <p className="text-xs text-gray-500 mb-1">Problemas identificados</p>
                  <ul className="list-disc list-inside text-sm text-gray-700 space-y-1">
                    {lead.aiAnalysis.painPoints.map((p, i) => <li key={i}>{p}</li>)}
                  </ul>
                </div>
              )}

              {lead.aiAnalysis.opportunities?.length > 0 && (
                <div>
                  <p className="text-xs text-gray-500 mb-1">Oportunidades</p>
                  <ul className="list-disc list-inside text-sm text-gray-700 space-y-1">
                    {lead.aiAnalysis.opportunities.map((o, i) => <li key={i}>{o}</li>)}
                  </ul>
                </div>
              )}

              {lead.aiAnalysis.outreachMessage && (
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <p className="text-xs text-gray-500">Mensaje Outreach</p>
                    <button
                      onClick={() => copyToClipboard(lead.aiAnalysis.outreachMessage)}
                      className="text-gray-400 hover:text-blue-500"
                      title="Copiar"
                    >
                      <Copy size={14} />
                    </button>
                  </div>
                  <pre className="text-sm text-gray-700 whitespace-pre-wrap bg-white rounded-lg border border-gray-200 p-3 font-sans">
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
            <div className="bg-blue-50 rounded-xl p-4 text-center">
              <p className="text-sm text-blue-700 mb-3">Este lead no tiene análisis IA todavía.</p>
              <Button loading={analyzing} onClick={() => onAnalyze(lead._id)}>
                <Brain size={15} />
                Analizar con IA
              </Button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

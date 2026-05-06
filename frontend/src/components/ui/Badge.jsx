import clsx from 'clsx';

const PIPELINE_STYLES = {
  raw:       'bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-300',
  scraping:  'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/40 dark:text-yellow-400',
  scraped:   'bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-400',
  analyzing: 'bg-purple-100 text-purple-700 dark:bg-purple-900/40 dark:text-purple-400',
  analyzed:  'bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-400',
  error:     'bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-400',
};

const PIPELINE_LABELS = {
  raw:       'Sin procesar',
  scraping:  'Scrapeando',
  scraped:   'Scrapeado',
  analyzing: 'Analizando',
  analyzed:  'Analizado',
  error:     'Error',
};

const OUTREACH_STYLES = {
  pending: 'bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-300',
  sent:    'bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-400',
  replied: 'bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-400',
  closed:  'bg-purple-100 text-purple-700 dark:bg-purple-900/40 dark:text-purple-400',
};

const OUTREACH_LABELS = {
  pending: 'Pendiente',
  sent:    'Enviado',
  replied: 'Respondió',
  closed:  'Cerrado',
};

export function Badge({ status, className }) {
  return (
    <span className={clsx('inline-flex items-center px-2 py-0.5 rounded text-xs font-medium', PIPELINE_STYLES[status] ?? 'bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-300', className)}>
      {PIPELINE_LABELS[status] ?? status}
    </span>
  );
}

export function OutreachBadge({ status, className }) {
  return (
    <span className={clsx('inline-flex items-center px-2 py-0.5 rounded text-xs font-medium', OUTREACH_STYLES[status] ?? 'bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-300', className)}>
      {OUTREACH_LABELS[status] ?? status}
    </span>
  );
}

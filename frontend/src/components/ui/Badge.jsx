import clsx from 'clsx';

const VARIANTS = {
  raw: 'bg-gray-100 text-gray-700',
  scraping: 'bg-yellow-100 text-yellow-700',
  scraped: 'bg-blue-100 text-blue-700',
  analyzing: 'bg-purple-100 text-purple-700',
  analyzed: 'bg-green-100 text-green-700',
  error: 'bg-red-100 text-red-700',
};

export function Badge({ status, className }) {
  return (
    <span className={clsx('inline-flex items-center px-2 py-0.5 rounded text-xs font-medium', VARIANTS[status] ?? 'bg-gray-100 text-gray-700', className)}>
      {status}
    </span>
  );
}

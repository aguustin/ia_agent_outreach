import { useState } from 'react';
import { Search } from 'lucide-react';
import { Button } from '../ui/Button.jsx';

export function SearchForm({ onSearch, loading }) {
  const [form, setForm] = useState({ category: '', city: '', limit: 20 });

  const handleChange = (e) => setForm((f) => ({ ...f, [e.target.name]: e.target.value }));

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!form.category.trim() || !form.city.trim()) return;
    onSearch(form);
  };

  return (
    <form onSubmit={handleSubmit} className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-6">
      <h2 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Buscar Leads</h2>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Rubro</label>
          <input
            name="category"
            value={form.category}
            onChange={handleChange}
            placeholder="Ej: restaurante, gym, dentista..."
            className="w-full border border-gray-300 dark:border-gray-600 rounded-lg px-3 py-2 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
            required
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Ciudad</label>
          <input
            name="city"
            value={form.city}
            onChange={handleChange}
            placeholder="Ej: Buenos Aires, Rosario..."
            className="w-full border border-gray-300 dark:border-gray-600 rounded-lg px-3 py-2 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
            required
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Cantidad</label>
          <select
            name="limit"
            value={form.limit}
            onChange={handleChange}
            className="w-full border border-gray-300 dark:border-gray-600 rounded-lg px-3 py-2 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            {[10, 20, 30, 50].map((n) => <option key={n} value={n}>{n} leads</option>)}
          </select>
        </div>
      </div>
      <div className="mt-4">
        <Button type="submit" loading={loading} className="w-full md:w-auto">
          <Search size={16} />
          Buscar leads
        </Button>
      </div>
    </form>
  );
}

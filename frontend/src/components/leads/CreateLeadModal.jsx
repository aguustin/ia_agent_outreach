import { useState } from 'react';
import { X } from 'lucide-react';
import { Button } from '../ui/Button.jsx';

const EMPTY_FORM = {
  name: '',
  category: '',
  city: '',
  website: '',
  address: '',
  'contact.email': '',
  'contact.phone': '',
  rating: '',
};

function normalizeUrl(url) {
  const trimmed = url.trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

export function CreateLeadModal({ onClose, onCreate }) {
  const [form, setForm] = useState(EMPTY_FORM);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((f) => ({ ...f, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const data = {
        name: form.name.trim(),
        category: form.category.trim(),
        city: form.city.trim(),
      };
      const website = normalizeUrl(form.website);
      if (website)                         data.website = website;
      if (form.address.trim())             data.address = form.address.trim();
      if (form['contact.email'].trim())    data.contact = { ...data.contact, email: form['contact.email'].trim() };
      if (form['contact.phone'].trim())    data.contact = { ...data.contact, phone: form['contact.phone'].trim() };
      if (form.rating !== '')              data.rating = parseFloat(form.rating);

      await onCreate(data);
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
      <div className="bg-white dark:bg-gray-800 rounded-2xl shadow-2xl w-full max-w-lg">
        <div className="flex items-center justify-between p-6 border-b border-gray-200 dark:border-gray-700">
          <div>
            <h2 className="text-lg font-bold text-gray-900 dark:text-white">Crear lead manualmente</h2>
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">Los campos con * son obligatorios para poder analizar el lead con IA.</p>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300">
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg px-4 py-3 text-sm text-red-700 dark:text-red-400">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 gap-4">
            <Field
              label="Nombre del negocio *"
              name="name"
              value={form.name}
              onChange={handleChange}
              required
              placeholder="Ej: Pizzería Don Juan"
              hint="Nombre exacto del negocio tal como aparece públicamente."
            />
            <div className="grid grid-cols-2 gap-4">
              <Field
                label="Rubro *"
                name="category"
                value={form.category}
                onChange={handleChange}
                required
                placeholder="Ej: restaurante"
                hint="Tipo de negocio (restaurante, gym, dentista…)"
              />
              <Field
                label="Ciudad *"
                name="city"
                value={form.city}
                onChange={handleChange}
                required
                placeholder="Ej: Buenos Aires"
                hint="Ciudad o localidad donde opera."
              />
            </div>
            <Field
              label="Website"
              name="website"
              value={form.website}
              onChange={handleChange}
              placeholder="Ej: negocio.com o https://negocio.com"
              hint='Podés escribir solo el dominio, se agrega "https://" automáticamente.'
            />
            <Field
              label="Dirección"
              name="address"
              value={form.address}
              onChange={handleChange}
              placeholder="Ej: Av. Corrientes 1234, CABA"
            />
            <div className="grid grid-cols-2 gap-4">
              <Field
                label="Email de contacto"
                name="contact.email"
                value={form['contact.email']}
                onChange={handleChange}
                placeholder="info@negocio.com"
                type="email"
              />
              <Field
                label="Teléfono"
                name="contact.phone"
                value={form['contact.phone']}
                onChange={handleChange}
                placeholder="+549 11 1234-5678"
              />
            </div>
            <Field
              label="Rating (0–5)"
              name="rating"
              value={form.rating}
              onChange={handleChange}
              placeholder="Ej: 4.2"
              type="number"
              min="0"
              max="5"
              step="0.1"
              hint="Puntuación promedio de reseñas (opcional)."
            />
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <Button type="button" variant="secondary" onClick={onClose}>Cancelar</Button>
            <Button type="submit" loading={loading}>Crear lead</Button>
          </div>
        </form>
      </div>
    </div>
  );
}

function Field({ label, name, value, onChange, required, type = 'text', hint, ...inputProps }) {
  return (
    <div>
      <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">{label}</label>
      <input
        name={name}
        value={value}
        onChange={onChange}
        required={required}
        type={type}
        className="w-full border border-gray-300 dark:border-gray-600 rounded-lg px-3 py-2 text-sm bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
        {...inputProps}
      />
      {hint && <p className="text-xs text-gray-400 dark:text-gray-500 mt-0.5">{hint}</p>}
    </div>
  );
}

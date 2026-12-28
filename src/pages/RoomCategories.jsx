import { useState } from 'react';
import { roomCategoryService } from '../services/resources';
import { useAuth } from '../context/useAuth';
import useFieldErrors from '../hooks/useFieldErrors';
import useQuery from '../hooks/useQuery';
import FormField from '../components/FormField';
import Notice from '../components/Notice';
import { formatPrice } from '../utils/currency';
import { CHECK_FIELDS_MESSAGE, missingFields } from '../utils/requiredFields';
import '../styles/pages.scss';

const emptyForm = { name: '', description: '', capacity: 1, imageUrls: '', pricePerNight: '' };
const REQUIRED = { name: 'Completá la denominación.', capacity: 'Completá la capacidad.' };

// Página pública: cualquiera puede ver las categorías; el personal además puede
// editarlas (POST/PUT/DELETE /room-categories son auth.staff en el backend).
export default function RoomCategories() {
  const { user } = useAuth();
  const canEdit = Boolean(user?.isStaff);
  const [formData, setFormData] = useState(emptyForm);
  const { formRef, errors, showErrors, clearError } = useFieldErrors();
  const [editingId, setEditingId] = useState(null);
  const [message, setMessage] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState(null);

  const { data: categories, refetch: fetchCategories } = useQuery(
    '/room-categories',
    () => roomCategoryService.list(),
    { initialData: [], onError: (err) => setError(err.message) }
  );

  const handleChange = (e) => {
    const { name, value } = e.target;
    clearError(name);
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const resetForm = () => {
    setFormData(emptyForm);
    showErrors();
    setEditingId(null);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    setMessage(null);
    showErrors();

    const missing = missingFields(formData, REQUIRED);
    if (missing) {
      setError(CHECK_FIELDS_MESSAGE);
      showErrors(missing);
      return;
    }

    setLoading(true);
    try {
      const payload = {
        name: formData.name.trim(),
        description: formData.description.trim() || null,
        capacity: Number(formData.capacity),
        imageUrls: formData.imageUrls.split('\n').map((url) => url.trim()).filter(Boolean),
        pricePerNight: parseFloat(formData.pricePerNight) || 0,
      };
      if (editingId) {
        await roomCategoryService.update(editingId, payload);
        setMessage('Categoría actualizada correctamente.');
      } else {
        await roomCategoryService.create(payload);
        setMessage('Categoría creada correctamente.');
      }
      resetForm();
      fetchCategories();
    } catch (err) {
      setError(err.message);
      showErrors(err.fields);
    } finally {
      setLoading(false);
    }
  };

  const handleEdit = (category) => {
    showErrors();
    setFormData({
      name: category.name,
      description: category.description || '',
      capacity: category.capacity,
      imageUrls: category.imageUrls.join('\n'),
      pricePerNight: category.pricePerNight ?? 0,
    });
    setEditingId(category.id);
  };

  const handleDelete = async (id) => {
    if (!window.confirm('¿Eliminar esta categoría? Esta acción no se puede deshacer.')) return;
    setError(null);
    setMessage(null);
    setLoading(true);
    try {
      await roomCategoryService.remove(id);
      setMessage('Categoría eliminada correctamente.');
      if (selected?.id === id) setSelected(null);
      fetchCategories();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="page-container">
      <div className="page-header">
        <h2>Categorías</h2>
      </div>

      <Notice type="success" onClose={() => setMessage(null)}>{message}</Notice>
      <Notice type="error" onClose={() => setError(null)}>{error}</Notice>

      {canEdit && (
        <div className="form-container">
          <form ref={formRef} onSubmit={handleSubmit} noValidate>
            <FormField
              id="category-name" label="Denominación"
              type="text" name="name" value={formData.name} onChange={handleChange} placeholder="Ej: Estándar"
              error={errors.name}
            />
            <FormField
              id="category-description" as="textarea" label="Descripción"
              name="description" value={formData.description} onChange={handleChange} placeholder="Descripción breve de la categoría"
              error={errors.description}
            />
            <FormField
              id="category-capacity" label="Capacidad de personas"
              type="number" name="capacity" min="1" value={formData.capacity} onChange={handleChange}
              error={errors.capacity}
            />
            <FormField
              id="category-images" as="textarea" label="URLs de imágenes (una por línea)"
              name="imageUrls" value={formData.imageUrls} onChange={handleChange} placeholder={'https://...\nhttps://...'} rows={4}
              error={errors.imageUrls}
            />
            <FormField
              id="category-price" label="Precio por noche"
              type="number" step="0.01" name="pricePerNight" value={formData.pricePerNight} onChange={handleChange} placeholder="0.00"
              error={errors.pricePerNight}
            />
            <button type="submit" className="btn btn-success" disabled={loading}>
              {loading ? 'Guardando...' : editingId ? 'Actualizar categoría' : 'Guardar categoría'}
            </button>
            {editingId && (
              <button type="button" className="btn btn-small" onClick={resetForm}>
                Cancelar edición
              </button>
            )}
          </form>
        </div>
      )}

      <div className="list-container">
        <h3>Categorías</h3>
        <div className="table-scroll"><table className="table">
          <thead>
            <tr>
              <th>ID</th>
              <th>Denominación</th>
              <th>Descripción</th>
              <th>Capacidad</th>
              <th>Precio/Noche</th>
              <th>Imágenes</th>
              <th>Acciones</th>
            </tr>
          </thead>
          <tbody>
            {categories.map((category) => (
              <tr
                key={category.id}
                className={selected?.id === category.id ? 'selected-row' : ''}
                onClick={() => setSelected(category)}
              >
                <td>{category.id}</td>
                <td>{category.name}</td>
                <td>{category.description || '-'}</td>
                <td>{category.capacity}</td>
                <td>{formatPrice(category.pricePerNight)}</td>
                <td>
                  {category.imageUrls.length ? (
                    <div className="table-thumbnail">
                      <img src={category.imageUrls[0]} alt={category.name} />
                      {category.imageUrls.length > 1 && <span>+{category.imageUrls.length - 1}</span>}
                    </div>
                  ) : '-'}
                </td>
                <td>
                  <button className="btn btn-small" onClick={(e) => { e.stopPropagation(); setSelected(category); }}>
                    Ver detalle
                  </button>
                  {canEdit && (
                    <>
                      <button className="btn btn-small" onClick={(e) => { e.stopPropagation(); handleEdit(category); }}>
                        Editar
                      </button>
                      <button className="btn btn-small btn-danger" onClick={(e) => { e.stopPropagation(); handleDelete(category.id); }} disabled={loading}>
                        Eliminar
                      </button>
                    </>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table></div>

        {selected && (
          <div className="details-card">
            <h4>Detalle de la categoría</h4>
            <p><strong>Denominación:</strong> {selected.name}</p>
            <p><strong>Descripción:</strong> {selected.description || '-'}</p>
            <p><strong>Capacidad:</strong> hasta {selected.capacity} personas</p>
            <p><strong>Precio por noche:</strong> {formatPrice(selected.pricePerNight)}</p>
            <p><strong>Imágenes:</strong> {selected.imageUrls.length}</p>
            <button className="btn btn-secondary" onClick={() => setSelected(null)}>Cerrar detalle</button>
          </div>
        )}
      </div>
    </div>
  );
}

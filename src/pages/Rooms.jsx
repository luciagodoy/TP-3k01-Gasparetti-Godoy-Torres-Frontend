import { useState } from 'react';
import { roomCategoryService, roomService } from '../services/resources';
import useFieldErrors from '../hooks/useFieldErrors';
import useQuery from '../hooks/useQuery';
import DateInput from '../components/DateInput';
import FormField from '../components/FormField';
import Notice from '../components/Notice';
import { formatPrice } from '../utils/currency';
import { CHECK_FIELDS_MESSAGE, missingFields } from '../utils/requiredFields';
import '../styles/pages.scss';
const ROOM_STATUS_OPTIONS = [
  { value: 'disponible', label: 'Disponible' },
  { value: 'ocupada', label: 'Ocupada' },
  { value: 'mantenimiento', label: 'Mantenimiento' },
];

const emptyForm = { number: '', floor: '', categoryId: '', status: 'disponible' };
const REQUIRED = { number: 'Completá el número.', floor: 'Completá el piso.', categoryId: 'Elegí una categoría.' };
const emptyFilters = { categoryId: '', people: '', startDate: '', endDate: '' };

export default function Rooms() {
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [formData, setFormData] = useState(emptyForm);
  const [savedStatus, setSavedStatus] = useState(null);
  const { formRef, errors, showErrors, clearError } = useFieldErrors();
  const [message, setMessage] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [selected, setSelected] = useState(null);

  const [filters, setFilters] = useState(emptyFilters);

  // Categoría, personas y disponibilidad entre fechas las resuelve el backend
  // (GET /rooms?categoryId=&people=&startDate=&endDate=). Las fechas sólo aplican de a pares.
  const hasDates = Boolean(filters.startDate && filters.endDate);
  const serverFilters = {
    categoryId: filters.categoryId,
    people: filters.people,
    ...(hasDates && { startDate: filters.startDate, endDate: filters.endDate }),
  };

  const { data: rooms, refetch: fetchRooms } = useQuery(
    `/rooms?${JSON.stringify(serverFilters)}`,
    () => roomService.list(serverFilters),
    { initialData: [], onError: (err) => setError(err.message) }
  );

  const { data: categories } = useQuery(
    '/room-categories',
    () => roomCategoryService.list(),
    { initialData: [], onError: (err) => setError(err.message) }
  );

  const filteredRooms = rooms.filter((room) => {
    const searchValue = `${room.number} ${room.floor} ${room.status} ${room.category?.name || ''}`.toLowerCase();
    const matchesSearch = searchTerm ? searchValue.includes(searchTerm.toLowerCase()) : true;
    const matchesStatus = statusFilter ? room.status === statusFilter : true;
    return matchesSearch && matchesStatus;
  });

  // "Ocupada" la ponen y la sacan el check-in y el check-out: a mano sólo se muestra si la
  // habitación ya lo está, para poder editar sus otros campos.
  const isOccupied = savedStatus === 'ocupada';
  const statusOptions = ROOM_STATUS_OPTIONS.filter((option) => option.value !== 'ocupada' || isOccupied);

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    clearError(name);
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleFilterChange = (e) => {
    const { name, value } = e.target;
    setFilters((prev) => ({ ...prev, [name]: value }));
  };

  const resetForm = () => {
    setFormData(emptyForm);
    setSavedStatus(null);
    showErrors();
    setEditingId(null);
    setShowForm(false);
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
        number: Number(formData.number),
        floor: Number(formData.floor),
        categoryId: Number(formData.categoryId),
        status: formData.status,
      };
      if (editingId) {
        await roomService.update(editingId, payload);
        setMessage('Habitación actualizada correctamente.');
      } else {
        await roomService.create(payload);
        setMessage('Habitación creada correctamente.');
      }
      resetForm();
      fetchRooms();
    } catch (err) {
      setError(err.message);
      showErrors(err.fields);
    } finally {
      setLoading(false);
    }
  };

  const handleEdit = (room) => {
    showErrors();
    setFormData({
      number: room.number,
      floor: room.floor,
      categoryId: room.categoryId,
      status: room.status,
    });
    setSavedStatus(room.status);
    setEditingId(room.id);
    setShowForm(true);
    setMessage(null);
    setError(null);
  };

  const handleDelete = async (id) => {
    if (!window.confirm('¿Eliminar esta habitación? Esta acción no se puede deshacer.')) return;
    setError(null);
    setMessage(null);
    setLoading(true);
    try {
      await roomService.remove(id);
      setMessage('Habitación eliminada correctamente.');
      if (selected?.id === id) setSelected(null);
      fetchRooms();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="page-container">
      <div className="page-header">
        <h2>Gestión de Habitaciones</h2>
        <button className="btn btn-primary" onClick={() => { resetForm(); setShowForm(!showForm); }}>
          {showForm ? 'Cancelar' : '+ Nueva Habitación'}
        </button>
      </div>

      <Notice type="success" onClose={() => setMessage(null)}>{message}</Notice>
      <Notice type="error" onClose={() => setError(null)}>{error}</Notice>

      {showForm && (
        <div className="form-container">
          <form ref={formRef} onSubmit={handleSubmit} noValidate>
            <FormField
              id="room-number" label="Número de Habitación"
              type="number" name="number" value={formData.number} onChange={handleInputChange} placeholder="Ej: 101"
              error={errors.number}
            />
            <FormField
              id="room-floor" label="Piso"
              type="number" name="floor" value={formData.floor} onChange={handleInputChange} placeholder="Ej: 1"
              error={errors.floor}
            />
            <FormField
              id="room-category" as="select" label="Categoría"
              name="categoryId" value={formData.categoryId} onChange={handleInputChange}
              error={errors.categoryId}
            >
              <option value="">Seleccionar categoría</option>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.name} (hasta {category.capacity} personas)
                </option>
              ))}
            </FormField>
            <FormField
              id="room-status" as="select" label="Estado"
              name="status" value={formData.status} onChange={handleInputChange}
              error={errors.status}
              hint={isOccupied ? 'Se libera al hacer el check-out.' : 'Pasa a ocupada al hacer el check-in de una reserva.'}
            >
              {statusOptions.map((option) => (
                <option key={option.value} value={option.value}>{option.label}</option>
              ))}
            </FormField>
            <button type="submit" className="btn btn-success" disabled={loading}>
              {loading ? 'Guardando...' : editingId ? 'Actualizar' : 'Guardar'}
            </button>
          </form>
        </div>
      )}

      <div className="list-container">
        <div className="list-header">
          <h3>Habitaciones</h3>
          <div className="filter-row">
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Buscar por número, categoría o estado"
              aria-label="Buscar habitación por número, categoría o estado"
            />
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} aria-label="Filtrar por estado">
              <option value="">Todos los estados</option>
              {ROOM_STATUS_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>{option.label}</option>
              ))}
            </select>
          </div>
          <div className="filter-row">
            <div className="form-group">
              <label htmlFor="rooms-filter-category">Categoría</label>
              <select id="rooms-filter-category" name="categoryId" value={filters.categoryId} onChange={handleFilterChange}>
                <option value="">Todas</option>
                {categories.map((category) => (
                  <option key={category.id} value={category.id}>{category.name}</option>
                ))}
              </select>
            </div>
            <div className="form-group">
              <label htmlFor="rooms-filter-people">Personas</label>
              <input id="rooms-filter-people" type="number" min="1" name="people" value={filters.people} onChange={handleFilterChange} placeholder="Cantidad" />
            </div>
            <div className="form-group">
              <label htmlFor="rooms-filter-start">Disponible desde</label>
              <DateInput id="rooms-filter-start" name="startDate" value={filters.startDate} onChange={handleFilterChange} />
            </div>
            <div className="form-group">
              <label htmlFor="rooms-filter-end">Hasta</label>
              <DateInput id="rooms-filter-end" name="endDate" value={filters.endDate} onChange={handleFilterChange} min={filters.startDate || undefined} />
            </div>
            {Object.values(filters).some(Boolean) && (
              <button type="button" className="btn btn-small" onClick={() => setFilters(emptyFilters)}>
                Limpiar filtros
              </button>
            )}
          </div>
          {(filters.startDate || filters.endDate) && !hasDates && (
            <p className="field-hint">Elegí las dos fechas para filtrar por disponibilidad.</p>
          )}
        </div>
        <div className="table-scroll"><table className="table">
          <thead>
            <tr>
              <th>Número</th>
              <th>Piso</th>
              <th>Categoría</th>
              <th>Precio por noche</th>
              <th>Estado</th>
              <th>Acciones</th>
            </tr>
          </thead>
          <tbody>
            {filteredRooms.map((room) => (
              <tr
                key={room.id}
                className={selected?.id === room.id ? 'selected-row' : ''}
                onClick={() => setSelected(room)}
              >
                <td>{room.number}</td>
                <td>{room.floor}</td>
                <td>{room.category ? room.category.name : room.categoryId}</td>
                <td>{room.category ? `${formatPrice(room.category.pricePerNight)}` : '-'}</td>
                <td><span className={`badge badge-${room.status}`}>{room.status}</span></td>
                <td>
                  <button className="btn btn-small" onClick={(e) => { e.stopPropagation(); setSelected(room); }}>
                    Ver detalle
                  </button>
                  <button className="btn btn-small" onClick={(e) => { e.stopPropagation(); handleEdit(room); }}>
                    Editar
                  </button>
                  {/* El clic sobre el botón deshabilitado no debe llegar a la fila (abre el detalle). */}
                  <span title={room.status === 'ocupada' ? 'La habitación está ocupada: hacé el check-out antes de eliminarla.' : undefined} onClick={(e) => e.stopPropagation()}>
                    <button className="btn btn-small btn-danger" onClick={(e) => { e.stopPropagation(); handleDelete(room.id); }} disabled={loading || room.status === 'ocupada'}>
                      Eliminar
                    </button>
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table></div>
        {selected && (
          <div className="details-card">
            <h4>Detalle de la habitación seleccionada</h4>
            <p><strong>ID:</strong> {selected.id}</p>
            <p><strong>Número:</strong> {selected.number}</p>
            <p><strong>Piso:</strong> {selected.floor}</p>
            <p><strong>Categoría:</strong> {selected.category?.name || selected.categoryId}</p>
            <p><strong>Estado:</strong> {selected.status}</p>
            <p><strong>Capacidad:</strong> {selected.category?.capacity ?? '-'}</p>
            <p><strong>Precio por noche:</strong> {selected.category ? `${formatPrice(selected.category.pricePerNight)}` : '-'}</p>
            <button className="btn btn-secondary" onClick={() => setSelected(null)}>
              Cerrar detalle
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

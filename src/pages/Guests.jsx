import { useState } from 'react';
import { guestService, reservationService } from '../services/resources';
import useFieldErrors from '../hooks/useFieldErrors';
import useQuery from '../hooks/useQuery';
import LocationSelector from '../components/LocationSelector';
import FormField from '../components/FormField';
import Notice from '../components/Notice';
import { CHECK_FIELDS_MESSAGE, missingFields } from '../utils/requiredFields';
import '../styles/pages.scss';

const emptyForm = {
  username: '',
  email: '',
  password: '',
  phone: '',
  documentNumber: '',
  cityId: '',
  country: 'Argentina',
};
const REQUIRED = { documentNumber: 'Completá el documento.', cityId: 'Elegí la provincia y la ciudad.' };
const REQUIRED_TO_CREATE = {
  username: 'Completá el usuario.',
  email: 'Completá el email.',
  password: 'Completá la contraseña.',
  ...REQUIRED,
};

function GuestHistory({ guestId }) {
  const { data: reservations, loading, error } = useQuery(
    `/reservations?guestId=${guestId}`,
    () => reservationService.list({ guestId }),
    { initialData: [] }
  );

  return (
    <>
      <h4>Historial de reservas</h4>
      {error && <p role="alert">{error.message}</p>}
      {loading && <p>Cargando...</p>}
      {!loading && !error && reservations.length === 0 && <p>Este huésped todavía no tiene reservas.</p>}
      {reservations.length > 0 && (
        <div className="table-scroll"><table className="table">
          <thead>
            <tr>
              <th>Reserva</th>
              <th>Inicio</th>
              <th>Fin</th>
              <th>Habitación</th>
              <th>Estado</th>
            </tr>
          </thead>
          <tbody>
            {reservations.map((reservation) => (
              <tr key={reservation.id}>
                <td>{reservation.id}</td>
                <td>{reservation.startDate}</td>
                <td>{reservation.endDate}</td>
                <td>{reservation.room ? reservation.room.number : reservation.roomId}</td>
                <td><span className={`badge badge-${reservation.status}`}>{reservation.status}</span></td>
              </tr>
            ))}
          </tbody>
        </table></div>
      )}
    </>
  );
}

export default function Guests() {
  const [showForm, setShowForm] = useState(false);
  const [formData, setFormData] = useState(emptyForm);
  const { formRef, errors, showErrors, clearError } = useFieldErrors();
  const [message, setMessage] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [selected, setSelected] = useState(null);

  const { data: guests, refetch: fetchGuests } = useQuery(
    '/guests',
    () => guestService.list(),
    { initialData: [], onError: (err) => setError(err.message) }
  );

  const filteredGuests = guests.filter((guest) => {
    const searchValue = `${guest.user?.username || ''} ${guest.user?.email || ''} ${guest.documentNumber || ''} ${guest.city?.name || ''}`.toLowerCase();
    return searchTerm ? searchValue.includes(searchTerm.toLowerCase()) : true;
  });

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    clearError(name);
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const resetForm = () => {
    setFormData(emptyForm);
    showErrors();
    setEditingId(null);
    setShowForm(false);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    setMessage(null);
    showErrors();

    const missing = missingFields(formData, editingId ? REQUIRED : REQUIRED_TO_CREATE);
    if (missing) {
      setError(CHECK_FIELDS_MESSAGE);
      showErrors(missing);
      return;
    }
    if (editingId) {
      setLoading(true);
      try {
        await guestService.update(editingId, {
          phone: formData.phone || null,
          documentNumber: formData.documentNumber,
          cityId: Number(formData.cityId),
          country: formData.country,
        });
        setMessage('Huésped actualizado correctamente.');
        resetForm();
        fetchGuests();
      } catch (err) {
        setError(err.message);
        showErrors(err.fields);
      } finally {
        setLoading(false);
      }
      return;
    }

    setLoading(true);
    try {
      await guestService.register({
        username: formData.username,
        email: formData.email,
        password: formData.password,
        phone: formData.phone || null,
        documentNumber: formData.documentNumber,
        cityId: Number(formData.cityId),
        country: formData.country,
      });
      setMessage('Huésped creado correctamente.');
      resetForm();
      fetchGuests();
    } catch (err) {
      setError(err.message);
      showErrors(err.fields);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('¿Eliminar este huésped? Esta acción no se puede deshacer.')) return;
    setError(null);
    setMessage(null);
    setLoading(true);
    try {
      await guestService.remove(id);
      setMessage('Huésped eliminado correctamente.');
      if (selected?.id === id) setSelected(null);
      fetchGuests();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleEdit = (guest) => {
    showErrors();
    setFormData({
      username: guest.user?.username || '',
      email: guest.user?.email || '',
      password: '',
      phone: guest.phone || '',
      documentNumber: guest.documentNumber,
      cityId: guest.cityId ?? guest.city?.id ?? '',
      country: guest.country || 'Argentina',
    });
    setEditingId(guest.id);
    setShowForm(true);
    setMessage(null);
    setError(null);
  };

  return (
    <div className="page-container">
      <div className="page-header">
        <h2>Gestión de Huéspedes</h2>
        <button className="btn btn-primary" onClick={() => { resetForm(); setShowForm(!showForm); }}>
          {showForm ? 'Cancelar' : '+ Nuevo Huésped'}
        </button>
      </div>

      <Notice type="success" onClose={() => setMessage(null)}>{message}</Notice>
      <Notice type="error" onClose={() => setError(null)}>{error}</Notice>

      {showForm && (
        <div className="form-container">
          <form ref={formRef} onSubmit={handleSubmit} noValidate>
            {!editingId && (
              <>
                <FormField
                  id="guest-username" label="Usuario"
                  type="text" name="username" value={formData.username} onChange={handleInputChange} placeholder="Nombre de usuario"
                  error={errors.username}
                />
                <FormField
                  id="guest-email" label="Email"
                  type="email" name="email" value={formData.email} onChange={handleInputChange} placeholder="juan@example.com"
                  error={errors.email}
                />
                <FormField
                  id="guest-password" label="Contraseña"
                  type="password" name="password" value={formData.password} onChange={handleInputChange} placeholder="Contraseña"
                  error={errors.password}
                />
              </>
            )}
            <FormField
              id="guest-phone" label="Teléfono"
              type="tel" name="phone" value={formData.phone} onChange={handleInputChange} placeholder="123456789"
              error={errors.phone}
            />
            <FormField
              id="guest-document" label="Documento de Identidad"
              type="text" name="documentNumber" value={formData.documentNumber} onChange={handleInputChange} placeholder="12345678"
              error={errors.documentNumber}
            />
            <LocationSelector
              cityId={formData.cityId}
              onChange={(cityId) => {
                clearError('cityId');
                setFormData((prev) => ({ ...prev, cityId }));
              }}
              error={errors.cityId}
            />
            <FormField
              id="guest-country" label="País"
              type="text" name="country" value={formData.country} onChange={handleInputChange} placeholder="País"
              error={errors.country}
            />
            <button type="submit" className="btn btn-success" disabled={loading}>
              {loading ? 'Guardando...' : editingId ? 'Actualizar' : 'Guardar'}
            </button>
          </form>
        </div>
      )}

      <div className="list-container">
        <div className="list-header">
          <h3>Huéspedes</h3>
          <div className="filter-row">
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Buscar por nombre, email, documento o ciudad"
              aria-label="Buscar huésped por nombre, email, documento o ciudad"
            />
          </div>
        </div>
        <div className="table-scroll"><table className="table">
          <thead>
            <tr>
              <th>Usuario</th>
              <th>Email</th>
              <th>Teléfono</th>
              <th>Documento</th>
              <th>Ciudad / Provincia / País</th>
              <th>Acciones</th>
            </tr>
          </thead>
          <tbody>
            {filteredGuests.map((guest) => (
              <tr
                key={guest.id}
                className={selected?.id === guest.id ? 'selected-row' : ''}
                onClick={() => setSelected(guest)}
              >
                <td>{guest.user?.username}</td>
                <td>{guest.user?.email}</td>
                <td>{guest.phone || '-'}</td>
                <td>{guest.documentNumber}</td>
                <td>{guest.city?.name} / {guest.city?.province?.name} / {guest.country}</td>
                <td>
                  <button className="btn btn-small" onClick={(e) => { e.stopPropagation(); setSelected(guest); }}>
                    Ver detalle
                  </button>
                  <button className="btn btn-small" onClick={(e) => { e.stopPropagation(); handleEdit(guest); }}>
                    Editar
                  </button>
                  <button className="btn btn-small btn-danger" onClick={(e) => { e.stopPropagation(); handleDelete(guest.id); }} disabled={loading}>
                    Eliminar
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table></div>
        {selected && (
          <div className="details-card">
            <h4>Detalle del huésped seleccionado</h4>
            <p><strong>ID:</strong> {selected.id}</p>
            <p><strong>Usuario:</strong> {selected.user?.username}</p>
            <p><strong>Email:</strong> {selected.user?.email}</p>
            <p><strong>Teléfono:</strong> {selected.phone || '-'}</p>
            <p><strong>Documento:</strong> {selected.documentNumber}</p>
            <p><strong>Ciudad:</strong> {selected.city?.name}</p>
            <p><strong>Provincia:</strong> {selected.city?.province?.name}</p>
            <p><strong>País:</strong> {selected.country}</p>
            <GuestHistory key={selected.id} guestId={selected.id} />
            <button className="btn btn-secondary" onClick={() => setSelected(null)}>
              Cerrar detalle
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

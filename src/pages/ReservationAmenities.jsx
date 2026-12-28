import { useState } from 'react';
import { amenityQuotaService, reservationService, reservationAmenityService } from '../services/resources';
import useFieldErrors from '../hooks/useFieldErrors';
import useQuery from '../hooks/useQuery';
import FormField from '../components/FormField';
import Notice from '../components/Notice';
import { formatPrice } from '../utils/currency';
import { CHECK_FIELDS_MESSAGE, missingFields } from '../utils/requiredFields';
import '../styles/pages.scss';

const emptyForm = { reservationId: '', quotaId: '', quantity: 1, unitPrice: '' };
const REQUIRED = { quantity: 'Completá la cantidad.', unitPrice: 'Completá el precio unitario.' };
const REQUIRED_TO_CREATE = { reservationId: 'Elegí una reserva.', quotaId: 'Elegí un cupo.', ...REQUIRED };

export default function ReservationAmenities() {
  const [showForm, setShowForm] = useState(false);
  const [formData, setFormData] = useState(emptyForm);
  const { formRef, errors, showErrors, clearError } = useFieldErrors();
  const [editingId, setEditingId] = useState(null);
  const [message, setMessage] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [selected, setSelected] = useState(null);

  const { data: consumptions, refetch: fetchConsumptions } = useQuery(
    '/reservation-amenities',
    () => reservationAmenityService.list(),
    { initialData: [], onError: (err) => setError(err.message) }
  );

  const { data: reservations } = useQuery(
    '/reservations',
    () => reservationService.list(),
    { initialData: [], onError: (err) => setError(err.message) }
  );

  const { data: quotas } = useQuery(
    '/amenity-quotas',
    () => amenityQuotaService.list(),
    { initialData: [], onError: (err) => setError(err.message) }
  );

  const filteredConsumptions = consumptions.filter((consumption) => {
    const value = `${consumption.reservationId} ${consumption.amenityName || ''}`.toLowerCase();
    return searchTerm ? value.includes(searchTerm.toLowerCase()) : true;
  });

  const handleChange = (e) => {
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
        await reservationAmenityService.update(editingId, {
          quantity: Number(formData.quantity),
          unitPrice: parseFloat(formData.unitPrice),
        });
        setMessage('Consumo actualizado correctamente.');
        resetForm();
        fetchConsumptions();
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
      await reservationAmenityService.create({
        reservationId: Number(formData.reservationId),
        quotaId: Number(formData.quotaId),
        quantity: Number(formData.quantity),
        unitPrice: parseFloat(formData.unitPrice),
      });
      setMessage('Consumo registrado correctamente.');
      resetForm();
      fetchConsumptions();
    } catch (err) {
      setError(err.message);
      showErrors(err.fields);
    } finally {
      setLoading(false);
    }
  };

  const handleEdit = (consumption) => {
    showErrors();
    setFormData({
      reservationId: consumption.reservationId,
      quotaId: consumption.quotaId,
      quantity: consumption.quantity,
      unitPrice: consumption.unitPrice,
    });
    setEditingId(consumption.id);
    setShowForm(true);
    setMessage(null);
    setError(null);
  };

  const handleDelete = async (id) => {
    if (!window.confirm('¿Eliminar este consumo de servicio? Esta acción no se puede deshacer.')) return;
    setError(null);
    setMessage(null);
    setLoading(true);
    try {
      await reservationAmenityService.remove(id);
      setMessage('Consumo eliminado correctamente (cupo liberado).');
      if (selected?.id === id) setSelected(null);
      fetchConsumptions();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const reservationLabel = (reservation) =>
    `#${reservation.id} - Habitación ${reservation.room?.number ?? reservation.roomId} (${reservation.startDate} a ${reservation.endDate})`;

  const quotaLabel = (quota) =>
    `${quota.amenity?.name || `Servicio #${quota.amenityId}`} - ${quota.available}/${quota.quantity} disponibles`;

  return (
    <div className="page-container">
      <div className="page-header">
        <h2>Gestión de Consumos de Servicio</h2>
        <button className="btn btn-primary" onClick={() => { resetForm(); setShowForm(!showForm); }}>
          {showForm ? 'Cancelar' : '+ Nuevo Consumo'}
        </button>
      </div>

      <p style={{ color: 'var(--muted)', marginTop: '-1rem', marginBottom: '1.5rem' }}>
        Los huéspedes agregan servicios a su propia reserva desde "Reservar". Esta pantalla es para
        que el personal registre o corrija consumos manualmente.
      </p>

      <Notice type="success" onClose={() => setMessage(null)}>{message}</Notice>
      <Notice type="error" onClose={() => setError(null)}>{error}</Notice>

      {showForm && (
        <div className="form-container">
          <form ref={formRef} onSubmit={handleSubmit} noValidate>
            {!editingId && (
              <>
                <FormField
                  id="consumption-reservation" as="select" label="Reserva"
                  name="reservationId" value={formData.reservationId} onChange={handleChange}
                  error={errors.reservationId}
                >
                  <option value="">Seleccionar reserva</option>
                  {reservations.map((reservation) => (
                    <option key={reservation.id} value={reservation.id}>{reservationLabel(reservation)}</option>
                  ))}
                </FormField>
                <FormField
                  id="consumption-quota" as="select" label="Cupo"
                  name="quotaId" value={formData.quotaId} onChange={handleChange}
                  error={errors.quotaId}
                >
                  <option value="">Seleccionar cupo</option>
                  {quotas.map((quota) => (
                    <option key={quota.id} value={quota.id}>{quotaLabel(quota)}</option>
                  ))}
                </FormField>
              </>
            )}
            <FormField
              id="consumption-quantity" label="Cantidad por día"
              type="number" name="quantity" min="1" value={formData.quantity} onChange={handleChange}
              error={errors.quantity}
              hint="El total se calcula como cantidad × precio unitario × noches de la reserva."
            />
            <FormField
              id="consumption-unit-price" label="Precio unitario"
              type="number" step="0.01" name="unitPrice" value={formData.unitPrice} onChange={handleChange} placeholder="0.00"
              error={errors.unitPrice}
            />
            <button type="submit" className="btn btn-success" disabled={loading}>
              {loading ? 'Guardando...' : editingId ? 'Actualizar' : 'Guardar'}
            </button>
          </form>
        </div>
      )}

      <div className="list-container">
        <div className="list-header">
          <h3>Consumos</h3>
          <div className="filter-row">
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Buscar por reserva o servicio"
              aria-label="Buscar consumo por reserva o servicio"
            />
          </div>
        </div>
        <div className="table-scroll"><table className="table">
          <thead>
            <tr>
              <th>Reserva</th>
              <th>Servicio</th>
              <th>Cant. por día</th>
              <th>P. Unitario</th>
              <th>Total</th>
              <th>Acciones</th>
            </tr>
          </thead>
          <tbody>
            {filteredConsumptions.map((consumption) => (
              <tr
                key={consumption.id}
                className={selected?.id === consumption.id ? 'selected-row' : ''}
                onClick={() => setSelected(consumption)}
              >
                <td>#{consumption.reservationId}</td>
                <td>{consumption.amenityName || '-'}</td>
                <td>{consumption.quantity}</td>
                <td>{formatPrice(consumption.unitPrice)}</td>
                <td>{formatPrice(consumption.totalAmount)}</td>
                <td>
                  <button className="btn btn-small" onClick={(e) => { e.stopPropagation(); setSelected(consumption); }}>
                    Ver detalle
                  </button>
                  <button className="btn btn-small" onClick={(e) => { e.stopPropagation(); handleEdit(consumption); }}>
                    Editar
                  </button>
                  <button className="btn btn-small btn-danger" onClick={(e) => { e.stopPropagation(); handleDelete(consumption.id); }} disabled={loading}>
                    Eliminar
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table></div>

        {selected && (
          <div className="details-card">
            <h4>Detalle del consumo</h4>
            <p><strong>Reserva:</strong> #{selected.reservationId}</p>
            <p><strong>Servicio:</strong> {selected.amenityName || '-'}</p>
            <p><strong>Cantidad por día:</strong> {selected.quantity}</p>
            <p><strong>Precio unitario:</strong> {formatPrice(selected.unitPrice)}</p>
            <p><strong>Total:</strong> {formatPrice(selected.totalAmount)}</p>
            <button className="btn btn-secondary" onClick={() => setSelected(null)}>Cerrar detalle</button>
          </div>
        )}
      </div>
    </div>
  );
}

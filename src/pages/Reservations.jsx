import { useState } from 'react';
import { guestService, reservationService, roomService } from '../services/resources';
import { RESERVATION_STATUS, Reservation } from '../models';
import useFieldErrors from '../hooks/useFieldErrors';
import useQuery from '../hooks/useQuery';
import { addDays, hotelToday } from '../utils/hotelDate';
import DateInput from '../components/DateInput';
import FormField from '../components/FormField';
import Notice from '../components/Notice';
import { formatPrice } from '../utils/currency';
import { CHECK_FIELDS_MESSAGE, missingFields } from '../utils/requiredFields';
import '../styles/pages.scss';

const STATUS_OPTIONS = [
  { value: RESERVATION_STATUS.PENDING, label: 'Pendiente' },
  { value: RESERVATION_STATUS.CHECKED_IN, label: 'Check-in' },
  { value: RESERVATION_STATUS.CHECKED_OUT, label: 'Check-out' },
  { value: RESERVATION_STATUS.CANCELLED, label: 'Cancelada' },
];

const emptyForm = { roomId: '', guestId: '', startDate: '', endDate: '', totalAmount: '' };
const REQUIRED = {
  roomId: 'Elegí una habitación.',
  guestId: 'Elegí un huésped.',
  startDate: 'Elegí la fecha de inicio.',
  endDate: 'Elegí la fecha de fin.',
};
const IN_STAY_HINT_ID = 'reservation-in-stay-hint';
const laterDate = (a, b) => (a > b ? a : b);

export default function Reservations() {
  const [showForm, setShowForm] = useState(false);
  const [formData, setFormData] = useState(emptyForm);
  const { formRef, errors, showErrors, clearError } = useFieldErrors();
  const [message, setMessage] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [selected, setSelected] = useState(null);
  const [editingId, setEditingId] = useState(null);
  // El monto se recalcula al cambiar las fechas hasta que el staff lo escribe a mano.
  const [amountTouched, setAmountTouched] = useState(false);
  const [range, setRange] = useState({ from: '', to: '' });

  // El rango de fechas lo filtra el backend (GET /reservations?startDate=&endDate=
  // devuelve las reservas que se superponen con él). Sólo aplica con ambas fechas.
  const hasRange = Boolean(range.from && range.to);
  const rangeFilters = hasRange ? { startDate: range.from, endDate: range.to } : undefined;

  const { data: reservations, refetch: fetchReservations } = useQuery(
    `/reservations?${hasRange ? `${range.from}:${range.to}` : ''}`,
    () => reservationService.list(rangeFilters),
    { initialData: [], onError: (err) => setError(err.message) }
  );

  const { data: guests } = useQuery(
    '/guests',
    () => guestService.list(),
    { initialData: [], onError: (err) => setError(err.message) }
  );

  const { data: rooms } = useQuery(
    '/rooms',
    () => roomService.list(),
    { initialData: [], onError: (err) => setError(err.message) }
  );

  // El listado ya trae al huésped; si faltara, el nombre sale de los huéspedes
  // cargados para el formulario.
  const guestName = (guestId, reservationGuest) => {
    if (reservationGuest?.user?.username) return reservationGuest.user.username;
    const guest = guests.find((g) => g.id === guestId);
    return guest ? guest.user?.username || `#${guestId}` : guestId;
  };

  const filteredReservations = reservations.filter((reservation) => {
    const searchValue = `${reservation.id} ${guestName(reservation.guestId, reservation.guest) || ''} ${reservation.room?.number || reservation.roomId || ''} ${reservation.status || ''}`.toLowerCase();
    const matchesSearch = searchTerm ? searchValue.includes(searchTerm.toLowerCase()) : true;
    const matchesStatus = statusFilter ? reservation.status === statusFilter : true;
    return matchesSearch && matchesStatus;
  });

  // Lo que se está editando sale del listado, así no hay un segundo estado que mantener.
  const editingReservation = editingId ? reservations.find((r) => r.id === editingId) : undefined;
  // Estadía en curso: sólo se puede cambiar la salida (el backend rechaza habitación e inicio).
  const editingInStay = Boolean(editingReservation?.isInStay);
  // El backend no recotiza el alojamiento al cambiar las fechas: se mantiene la tarifa por
  // noche pactada, así extender la estadía cobra las noches nuevas.
  const nightlyRate = editingReservation?.nights > 0 ? editingReservation.totalAmount / editingReservation.nights : null;
  // Con el huésped adentro, la salida no puede quedar en un día que ya pasó.
  const minEndDate = editingInStay
    ? laterDate(addDays(formData.startDate, 1), hotelToday())
    : formData.startDate || undefined;

  let amountHint = 'Si lo dejás vacío se cobra la tarifa del día según ocupación y antelación.';
  if (editingId) {
    amountHint = nightlyRate !== null
      ? `Si cambiás las fechas, el monto se recalcula con la tarifa pactada (${formatPrice(nightlyRate)} por noche). Podés corregirlo a mano.`
      : 'Si cambiás las fechas, revisá el monto.';
  }

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    clearError(name);
    if (name === 'totalAmount') setAmountTouched(true);
    setFormData((prev) => {
      const next = { ...prev, [name]: value };
      const datesChanged = name === 'startDate' || name === 'endDate';
      if (datesChanged && nightlyRate !== null && !amountTouched) {
        const nights = Reservation.calculateNights(next.startDate, next.endDate);
        if (nights > 0) next.totalAmount = Math.round(nightlyRate * nights * 100) / 100;
      }
      return next;
    });
  };

  const resetForm = () => {
    setFormData(emptyForm);
    showErrors();
    setEditingId(null);
    setAmountTouched(false);
    setShowForm(false);
  };

  const handleEdit = (reservation) => {
    showErrors();
    setFormData({
      roomId: reservation.roomId,
      guestId: reservation.guestId,
      startDate: reservation.startDate,
      endDate: reservation.endDate,
      totalAmount: reservation.totalAmount,
    });
    setEditingId(reservation.id);
    setAmountTouched(false);
    setShowForm(true);
    setMessage(null);
    setError(null);
  };

  const handleSubmitReservation = async (e) => {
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
    if (editingInStay && formData.endDate < minEndDate) {
      setError(CHECK_FIELDS_MESSAGE);
      showErrors({ endDate: 'La estadía está en curso: la salida no puede ser anterior a hoy.' });
      return;
    }

    setLoading(true);
    try {
      // Vacío = el backend aplica la tarifa dinámica; con un valor = precio pactado.
      const totalAmount = formData.totalAmount !== '' && { totalAmount: parseFloat(formData.totalAmount) };
      if (editingId) {
        // El huésped no se cambia: para eso se cancela y se crea otra reserva.
        await reservationService.update(editingId, {
          roomId: Number(formData.roomId),
          startDate: formData.startDate,
          endDate: formData.endDate,
          ...totalAmount,
        });
        setMessage('Reserva actualizada correctamente.');
        if (selected?.id === editingId) setSelected(await reservationService.get(editingId));
      } else {
        await reservationService.create({
          roomId: Number(formData.roomId),
          guestId: Number(formData.guestId),
          startDate: formData.startDate,
          endDate: formData.endDate,
          ...totalAmount,
        });
        setMessage('Reserva creada correctamente.');
      }
      resetForm();
      fetchReservations();
    } catch (err) {
      setError(err.message);
      showErrors(err.fields);
    } finally {
      setLoading(false);
    }
  };

  const handleRangeChange = (e) => {
    const { name, value } = e.target;
    setRange((prev) => ({ ...prev, [name]: value }));
  };

  // El detalle se pide al backend: trae la reserva con el huésped completo
  // (cuenta y ubicación), la habitación con su categoría y los servicios
  // consumidos, nada de lo cual viene en el listado.
  const handleSelect = async (id) => {
    setError(null);
    try {
      setSelected(await reservationService.get(id));
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('¿Eliminar esta reserva? Esta acción no se puede deshacer.')) return;
    setError(null);
    setMessage(null);
    setLoading(true);
    try {
      await reservationService.remove(id);
      setMessage('Reserva eliminada correctamente.');
      if (selected?.id === id) setSelected(null);
      fetchReservations();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="page-container">
      <div className="page-header">
        <h2>Gestión de Reservas</h2>
        <button className="btn btn-primary" onClick={() => { resetForm(); setShowForm(!showForm); }}>
          {showForm ? 'Cancelar' : '+ Nueva Reserva'}
        </button>
      </div>

      <Notice type="success" onClose={() => setMessage(null)}>{message}</Notice>
      <Notice type="error" onClose={() => setError(null)}>{error}</Notice>

      {showForm && (
        <div className="form-container">
          <form ref={formRef} onSubmit={handleSubmitReservation} noValidate>
            {editingInStay && (
              <p id={IN_STAY_HINT_ID} className="field-hint">
                La estadía está en curso: sólo se puede cambiar la fecha de salida. Para mover al huésped de habitación,
                hacé el check-out y creá una reserva nueva.
              </p>
            )}
            <FormField
              id="reservation-room" as="select" label="Habitación"
              name="roomId" value={formData.roomId} onChange={handleInputChange} disabled={editingInStay}
              noteId={editingInStay ? IN_STAY_HINT_ID : undefined}
              error={errors.roomId}
            >
              <option value="">Seleccionar habitación</option>
              {rooms.map((room) => (
                <option key={room.id} value={room.id}>
                  {room.number} {room.category ? `- ${room.category.name}` : ''}
                </option>
              ))}
            </FormField>
            <FormField
              id="reservation-guest" as="select" label="Huésped"
              name="guestId" value={formData.guestId} onChange={handleInputChange} disabled={Boolean(editingId)}
              error={errors.guestId}
            >
              <option value="">Seleccionar huésped</option>
              {guests.map((guest) => (
                <option key={guest.id} value={guest.id}>
                  {guest.user?.username} ({guest.documentNumber})
                </option>
              ))}
            </FormField>
            <FormField
              id="reservation-start" as={DateInput} label="Fecha de Inicio"
              name="startDate" value={formData.startDate} onChange={handleInputChange} disabled={editingInStay}
              noteId={editingInStay ? IN_STAY_HINT_ID : undefined}
              error={errors.startDate}
            />
            <FormField
              id="reservation-end" as={DateInput} label="Fecha de Fin"
              name="endDate" value={formData.endDate} onChange={handleInputChange} min={minEndDate}
              error={errors.endDate}
            />
            <FormField
              id="reservation-amount" label="Monto Total (opcional)"
              type="number" step="0.01" name="totalAmount" value={formData.totalAmount} onChange={handleInputChange} placeholder="Vacío = tarifa dinámica"
              error={errors.totalAmount}
              hint={amountHint}
            />
            <button type="submit" className="btn btn-success" disabled={loading}>
              {loading ? 'Guardando...' : editingId ? 'Actualizar' : 'Guardar'}
            </button>
          </form>
        </div>
      )}

      <div className="list-container">
        <div className="list-header">
          <h3>Reservas</h3>
          <div className="filter-row">
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Buscar por ID, huésped, habitación o estado"
              aria-label="Buscar reserva por ID, huésped, habitación o estado"
            />
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} aria-label="Filtrar por estado">
              <option value="">Todos los estados</option>
              {STATUS_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>{option.label}</option>
              ))}
            </select>
          </div>
          <div className="filter-row">
            <div className="form-group">
              <label htmlFor="reservation-range-from">Desde</label>
              <DateInput id="reservation-range-from" name="from" value={range.from} onChange={handleRangeChange} />
            </div>
            <div className="form-group">
              <label htmlFor="reservation-range-to">Hasta</label>
              <DateInput id="reservation-range-to" name="to" value={range.to} onChange={handleRangeChange} min={range.from || undefined} />
            </div>
            {(range.from || range.to) && (
              <button type="button" className="btn btn-small" onClick={() => setRange({ from: '', to: '' })}>
                Limpiar fechas
              </button>
            )}
          </div>
          {(range.from || range.to) && !hasRange && (
            <p className="field-hint">Elegí las dos fechas para filtrar por rango.</p>
          )}
        </div>
        <div className="table-scroll"><table className="table">
          <thead>
            <tr>
              <th>ID</th>
              <th>Huésped</th>
              <th>Habitación</th>
              <th>Inicio</th>
              <th>Fin</th>
              <th>Estado</th>
              <th>Monto</th>
              <th>Acciones</th>
            </tr>
          </thead>
          <tbody>
            {filteredReservations.map((reservation) => (
              <tr
                key={reservation.id}
                onClick={() => handleSelect(reservation.id)}
                className={selected?.id === reservation.id ? 'selected-row' : ''}
              >
                <td>{reservation.id}</td>
                <td>{guestName(reservation.guestId, reservation.guest)}</td>
                <td>{reservation.room ? reservation.room.number : reservation.roomId}</td>
                <td>{reservation.startDate}</td>
                <td>{reservation.endDate}</td>
                <td>
                  <span className={`badge badge-${reservation.status}`}>{reservation.status}</span>
                </td>
                <td>{reservation.totalAmount ? `${formatPrice(reservation.totalAmount)}` : '-'}</td>
                <td>
                  <button className="btn btn-small" onClick={(e) => { e.stopPropagation(); handleSelect(reservation.id); }}>
                    Ver detalle
                  </button>
                  {reservation.canBeEdited && (
                    <button className="btn btn-small" onClick={(e) => { e.stopPropagation(); handleEdit(reservation); }} disabled={loading}>
                      Editar
                    </button>
                  )}
                  {/* El clic sobre el botón deshabilitado no debe llegar a la fila (abre el detalle). */}
                  <span title={reservation.canBeDeleted ? undefined : 'La estadía está en curso: hacé el check-out antes de eliminarla.'} onClick={(e) => e.stopPropagation()}>
                    <button className="btn btn-small btn-danger" onClick={(e) => { e.stopPropagation(); handleDelete(reservation.id); }} disabled={loading || !reservation.canBeDeleted}>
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
            <h4>Reserva N° {selected.id}</h4>
            <p><strong>Estado:</strong> <span className={`badge badge-${selected.status}`}>{selected.status}</span></p>
            <p><strong>Inicio:</strong> {selected.startDate}</p>
            <p><strong>Fin:</strong> {selected.endDate} ({selected.nights} {selected.nights === 1 ? 'noche' : 'noches'})</p>
            <p>
              <strong>Habitación:</strong> N° {selected.room ? selected.room.number : selected.roomId}
              {selected.room && `, piso ${selected.room.floor}`}
              {selected.room?.category && `, ${selected.room.category.name}`}
            </p>
            <p><strong>Alojamiento:</strong> {formatPrice((selected.totalAmount ?? 0))}</p>
            {selected.consumedAmenities.length > 0 && (
              <>
                <p><strong>Servicios consumidos:</strong></p>
                <ul>
                  {selected.consumedAmenities.map((line) => (
                    <li key={line.id}>
                      {line.amenityName ?? `Cupo #${line.quotaId}`} × {line.quantity}: {formatPrice((line.totalAmount ?? 0))}
                    </li>
                  ))}
                </ul>
              </>
            )}
            <p><strong>Total:</strong> {formatPrice(selected.total)}</p>

            <h4>Huésped</h4>
            {selected.guest ? (
              <>
                <p><strong>Usuario:</strong> {selected.guest.user?.username ?? '-'}</p>
                <p><strong>Email:</strong> {selected.guest.user?.email ?? '-'}</p>
                <p><strong>Documento:</strong> {selected.guest.documentNumber}</p>
                <p><strong>Teléfono:</strong> {selected.guest.phone || '-'}</p>
                <p><strong>Ubicación:</strong> {selected.guest.city?.fullName ?? '-'}, {selected.guest.country}</p>
              </>
            ) : (
              <p>{guestName(selected.guestId)}</p>
            )}
            <button className="btn btn-secondary" onClick={() => setSelected(null)}>
              Cerrar detalle
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

import { useState } from 'react';
import { guestService, reservationService } from '../services/resources';
import confirmOutOfHours from '../utils/confirmOutOfHours';
import downloadFile from '../utils/downloadFile';
import Notice from '../components/Notice';
import { formatPrice } from '../utils/currency';
import '../styles/pages.scss';

export default function CheckInOut() {
  const [checkInId, setCheckInId] = useState('');
  const [checkOutId, setCheckOutId] = useState('');
  const [reservation, setReservation] = useState(null);
  const [guest, setGuest] = useState(null);
  const [message, setMessage] = useState(null);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);

  const handleCheckInSubmit = async (e) => {
    e.preventDefault();
    setMessage(null);
    setError(null);

    if (!checkInId) {
      setError('Debes ingresar el ID de la reserva para hacer check-in.');
      return;
    }

    setLoading(true);
    try {
      const done = await confirmOutOfHours((flags) => reservationService.checkIn(checkInId, flags));
      if (!done) {
        setError('No se registró el check-in.');
        return;
      }
      setMessage('Check-in procesado correctamente.');
      setCheckInId('');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleFindReservation = async (e) => {
    e.preventDefault();
    setMessage(null);
    setError(null);
    setReservation(null);
    setGuest(null);

    if (!checkOutId) {
      setError('Debes ingresar el ID de la reserva para buscarla.');
      return;
    }

    setLoading(true);
    try {
      const found = await reservationService.get(checkOutId);
      setReservation(found);
      if (found?.guestId) {
        try {
          setGuest(await guestService.get(found.guestId));
        } catch {
          setGuest(null);
        }
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleCheckOutSubmit = async () => {
    setMessage(null);
    setError(null);

    if (!checkOutId) {
      setError('Debes ingresar el ID de la reserva para hacer check-out.');
      return;
    }

    setLoading(true);
    try {
      const receipt = await confirmOutOfHours((flags) => reservationService.checkOut(checkOutId, flags));
      if (!receipt) {
        setError('No se registró el check-out.');
        return;
      }
      downloadFile(receipt, `comprobante-reserva-${checkOutId}.pdf`);
      setMessage('Check-out procesado correctamente. Se descargó el comprobante.');
      setReservation(null);
      setGuest(null);
      setCheckOutId('');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="page-container">
      <div className="page-header">
        <h2>Check-in / Check-out</h2>
      </div>

      <Notice type="success" onClose={() => setMessage(null)}>{message}</Notice>
      <Notice type="error" onClose={() => setError(null)}>{error}</Notice>

      <div className="form-container">
        <h3>Procesar Check-in</h3>
        <form onSubmit={handleCheckInSubmit}>
          <div className="form-group">
            <label htmlFor="check-in-id">ID de Reserva</label>
            <input
              id="check-in-id"
              type="text"
              value={checkInId}
              onChange={(e) => setCheckInId(e.target.value)}
              placeholder="Ej: 1"
            />
          </div>
          <p className="field-hint">
            El check-in se puede hacer desde las 15:00 del día de inicio hasta las 00:00 del día de salida (antes de las
            15:00 se pide confirmación). Si la reserva llega a su fecha de salida sin check-in, se cancela sola y la
            habitación queda libre.
          </p>
          <button type="submit" className="btn btn-success" disabled={loading}>
            {loading ? 'Procesando...' : 'Confirmar Check-in'}
          </button>
        </form>
      </div>

      <div className="form-container">
        <h3>Procesar Check-out</h3>
        <form onSubmit={handleFindReservation}>
          <div className="form-group">
            <label htmlFor="check-out-id">ID de Reserva</label>
            <input
              id="check-out-id"
              type="text"
              value={checkOutId}
              onChange={(e) => setCheckOutId(e.target.value)}
              placeholder="Ej: 1"
            />
          </div>
          <button type="submit" className="btn btn-secondary" disabled={loading}>
            {loading ? 'Buscando...' : 'Buscar Reserva'}
          </button>
        </form>

        {reservation && (
          <div className="details-card">
            <h4>Detalle de Reserva</h4>
            <p><strong>ID:</strong> {reservation.id}</p>
            <p><strong>Huésped:</strong> {guest ? guest.user?.username : reservation.guestId}</p>
            <p><strong>Habitación:</strong> {reservation.room ? reservation.room.number : reservation.roomId}</p>
            <p><strong>Inicio:</strong> {reservation.startDate}</p>
            <p><strong>Fin:</strong> {reservation.endDate} ({reservation.nights} {reservation.nights === 1 ? 'noche' : 'noches'})</p>
            <p><strong>Estado:</strong> {reservation.status}</p>
            <p><strong>Monto alojamiento:</strong> {formatPrice(reservation.totalAmount)}</p>
            {!reservation.canCheckOut && (
              <p className="field-hint">Sólo se puede hacer check-out de una reserva con check-in registrado.</p>
            )}
            <p className="field-hint">El check-out es hasta las 10:00 del día de salida. Después de esa hora se pide confirmación.</p>
            <button
              className="btn btn-primary"
              onClick={handleCheckOutSubmit}
              disabled={loading || !reservation.canCheckOut}
            >
              {loading ? 'Procesando...' : 'Confirmar Check-out'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

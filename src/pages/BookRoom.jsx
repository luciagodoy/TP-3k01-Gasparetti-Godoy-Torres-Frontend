import { useEffect, useState } from 'react';
import { useLocation, useNavigate, Link } from 'react-router-dom';
import {
  amenityQuotaService, roomService, amenityPriceService, reservationService,
  reservationAmenityService, amenityService, pricingService,
} from '../services/resources';
import { Reservation } from '../models';
import { isValidQuantity } from '../utils/quantity';
import Notice from '../components/Notice';
import { formatPrice } from '../utils/currency';
import { displayDate } from '../utils/hotelDate';
import '../styles/pages.scss';

export default function BookRoom() {
  const location = useLocation();
  const navigate = useNavigate();
  const { roomId, startDate, endDate } = location.state || {};

  const [step, setStep] = useState('confirm');
  const [room, setRoom] = useState(null);
  const [quote, setQuote] = useState(null);
  const [reservation, setReservation] = useState(null);
  const [amenities, setAmenities] = useState([]);
  const [activeAmenity, setActiveAmenity] = useState(null);
  const [quotas, setQuotas] = useState([]);
  const [currentPrice, setCurrentPrice] = useState(null);
  const [quotaId, setQuotaId] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [addedLines, setAddedLines] = useState([]);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);
  const loadQuote = async (categoryId) => {
    const [found] = await pricingService.quote({ categoryId, startDate, endDate });
    setQuote(found ?? null);
  };

  useEffect(() => {
    if (!roomId || !startDate || !endDate) {
      navigate('/search', { replace: true });
      return;
    }
    const fetchRoomAndPrice = async () => {
      try {
        const found = await roomService.get(roomId);
        setRoom(found);
        await loadQuote(found.categoryId);
      } catch (err) {
        setError(err.message);
      }
    };
    fetchRoomAndPrice();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const nights = Reservation.calculateNights(startDate, endDate);

  const handleConfirm = async () => {
    setError(null);
    setLoading(true);
    try {
      // expectedTotal: si el precio cambió desde que se mostró, la API responde 409
      // en vez de cobrar un monto distinto.
      setReservation(await reservationService.createMine({ roomId, startDate, endDate, expectedTotal: quote.total }));
      setAmenities(await amenityService.list());
      setStep('amenities');
    } catch (err) {
      if (err.status === 409) {
        // Mostrar el precio nuevo y dejar que el huésped confirme de nuevo.
        await loadQuote(room.categoryId).catch(() => {});
      }
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleShowAmenity = async (amenity) => {
    setError(null);
    setActiveAmenity(amenity);
    setQuotaId('');
    setQuantity(1);
    try {
      const [quotaList, priceList] = await Promise.all([
        amenityQuotaService.list({ amenityId: amenity.id }),
        amenityPriceService.list({ amenityId: amenity.id, current: true }),
      ]);
      setQuotas(quotaList.filter((quota) => quota.hasAvailability));
      setCurrentPrice(priceList?.[0] || null);
    } catch (err) {
      setError(err.message);
    }
  };

  const handleAddAmenity = async () => {
    if (!quotaId || !isValidQuantity(quantity)) {
      setError('Seleccioná un cupo y una cantidad entera mayor a cero.');
      return;
    }
    setError(null);
    setLoading(true);
    try {
      const line = await reservationAmenityService.createMine({
        reservationId: reservation.id,
        quotaId: Number(quotaId),
        quantity: Number(quantity),
      });
      setAddedLines((prev) => [...prev, { line, amenityName: activeAmenity.name }]);
      setActiveAmenity(null);
      setQuotas([]);
      setCurrentPrice(null);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const amenitiesTotal = addedLines.reduce((sum, { line }) => sum + line.totalAmount, 0);

  if (!roomId || !startDate || !endDate) return null;

  return (
    <div className="page-container">
      <div className="page-header">
        <h2>Confirmar Reserva</h2>
      </div>

      <Notice type="error" onClose={() => setError(null)}>{error}</Notice>

      {step === 'confirm' && (
        <div className="form-container">
          {room ? (
            <>
              <h3>{room.category?.name}</h3>
              <p>Habitación N° {room.number}, piso {room.floor}</p>
              <p>Del {displayDate(startDate)} al {displayDate(endDate)} ({nights} {nights === 1 ? 'noche' : 'noches'})</p>
              {quote ? (
                <>
                  <p className="room-card-price">Total: {formatPrice(quote.total)}</p>
                  {quote.isAdjusted && (
                    <>
                      <p className="field-hint">El precio de cada noche varía según la ocupación y la anticipación de la reserva:</p>
                      <ul className="price-breakdown">
                        {quote.nights.map((night) => (
                          <li key={night.date}>
                            <span>
                              {displayDate(night.date)}
                              {night.adjustmentSummary && <small> ({night.adjustmentSummary})</small>}
                            </span>
                            <strong>{formatPrice(night.price)}</strong>
                          </li>
                        ))}
                      </ul>
                    </>
                  )}
                </>
              ) : (
                <p>Calculando precio...</p>
              )}
              <button className="btn btn-success" onClick={handleConfirm} disabled={loading || !quote}>
                {loading ? 'Confirmando...' : 'Confirmar reserva'}
              </button>
            </>
          ) : (
            <p>Cargando habitación...</p>
          )}
        </div>
      )}

      {step === 'amenities' && (
        <>
          <div role="status" className="alert alert-success">Reserva creada correctamente. ¿Querés agregar servicios adicionales?</div>

          <div className="list-container">
            <h3>Servicios disponibles</h3>
            <div className="table-scroll"><table className="table">
              <thead>
                <tr>
                  <th>Servicio</th>
                  <th>Descripción</th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {amenities.map((amenity) => (
                  <tr key={amenity.id}>
                    <td>{amenity.name}</td>
                    <td>{amenity.description || '-'}</td>
                    <td>
                      <button className="btn btn-small" onClick={() => handleShowAmenity(amenity)}>
                        Ver opciones
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table></div>
          </div>

          {activeAmenity && (
            <div className="form-container">
              <h4>{activeAmenity.name}</h4>
              {currentPrice ? (
                <p>
                  Precio actual: {formatPrice(currentPrice.price)} por unidad por día. Se cobra por cada una de
                  las {nights} {nights === 1 ? 'noche' : 'noches'} de tu estadía.
                </p>
              ) : (
                <p>Este servicio no tiene un precio vigente configurado.</p>
              )}
              {quotas.length === 0 ? (
                <p>No hay disponibilidad para este servicio en este momento.</p>
              ) : (
                <>
                  <div className="form-group">
                    <label htmlFor="book-quota">Cupo</label>
                    <select id="book-quota" value={quotaId} onChange={(e) => setQuotaId(e.target.value)}>
                      <option value="">Seleccionar</option>
                      {quotas.map((quota) => (
                        <option key={quota.id} value={quota.id}>
                          Cupo #{quota.id} ({quota.available} disponibles)
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="form-group">
                    <label htmlFor="book-quantity">Cantidad por día</label>
                    <input id="book-quantity" type="number" min="1" value={quantity} onChange={(e) => setQuantity(e.target.value)} />
                    {currentPrice && isValidQuantity(quantity) && (
                      <p className="field-hint">
                        Total: {quantity} × {formatPrice(currentPrice.price)} × {nights} {nights === 1 ? 'noche' : 'noches'} = {formatPrice(Number(quantity) * currentPrice.price * nights)}
                      </p>
                    )}
                  </div>
                  <button className="btn btn-success" onClick={handleAddAmenity} disabled={loading || !currentPrice}>
                    {loading ? 'Agregando...' : 'Agregar'}
                  </button>
                </>
              )}
              <button className="btn btn-small" onClick={() => setActiveAmenity(null)} style={{ marginLeft: '0.5rem' }}>
                Cancelar
              </button>
            </div>
          )}

          {addedLines.length > 0 && (
            <div className="list-container">
              <h3>Servicios agregados</h3>
              <div className="table-scroll"><table className="table">
                <thead>
                  <tr>
                    <th>Servicio</th>
                    <th>Cantidad por día</th>
                    <th>Noches</th>
                    <th>Precio Unitario</th>
                    <th>Subtotal</th>
                  </tr>
                </thead>
                <tbody>
                  {addedLines.map(({ line, amenityName }) => (
                    <tr key={line.id}>
                      <td>{amenityName}</td>
                      <td>{line.quantity}</td>
                      <td>{nights}</td>
                      <td>{formatPrice(line.unitPrice)}</td>
                      <td>{formatPrice(line.totalAmount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table></div>
              <p><strong>Total servicios: {formatPrice(amenitiesTotal)}</strong></p>
            </div>
          )}

          <div className="page-header" style={{ marginTop: '1.5rem' }}>
            <button className="btn btn-primary" onClick={() => setStep('done')}>
              {addedLines.length > 0 ? 'Finalizar' : 'Finalizar sin agregar servicios'}
            </button>
          </div>
        </>
      )}

      {step === 'done' && (
        <div className="details-card">
          <h3>¡Reserva confirmada!</h3>
          <p>Tu reserva N° {reservation?.id} fue creada correctamente.</p>
          <p><strong>Total alojamiento:</strong> {formatPrice(reservation?.totalAmount)}</p>
          {addedLines.length > 0 && <p><strong>Total servicios:</strong> {formatPrice(amenitiesTotal)}</p>}
          <Link className="btn btn-primary" to="/my-reservations">Ver mis reservas</Link>
        </div>
      )}
    </div>
  );
}

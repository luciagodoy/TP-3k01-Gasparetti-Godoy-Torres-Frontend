import { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { pricingService, roomCategoryService, roomService } from '../services/resources';
import useQuery from '../hooks/useQuery';
import { useAuth } from '../context/useAuth';
import CategorySelector from '../components/CategorySelector';
import DateInput from '../components/DateInput';
import GuestSelector from '../components/GuestSelector';
import ImageGallery from '../components/ImageGallery';
import Notice from '../components/Notice';
import { largestCapacity } from '../models';
import { validateStayDates } from '../utils/stayDates';
import { formatPrice } from '../utils/currency';
import '../styles/pages.scss';
import '../styles/rooms.scss';

const searchFilters = ({ startDate, endDate, categoryId, people }) => ({
  startDate, endDate, categoryId, people,
});

const today = () => new Date().toISOString().slice(0, 10);

export default function SearchRooms() {
  const location = useLocation();
  const [filters, setFilters] = useState(() => ({
    startDate: '',
    endDate: '',
    categoryId: '',
    people: '',
    ...(location.state || {}),
  }));
  const [error, setError] = useState(null);
  const { user, guest } = useAuth();
  const navigate = useNavigate();
  const [dateError, setDateError] = useState(null);

  const [query, setQuery] = useState(() => ({
    filters: searchFilters(location.state || {}),
    id: 0,
  }));

  const { data: categories } = useQuery('/room-categories', () => roomCategoryService.list(), {
    initialData: [],
    onError: (err) => setError(err.message),
  });

  const [roomRequest, setRoomRequest] = useState(null);
  const [quoteRequestId, setQuoteRequestId] = useState(null);
  const { data: rooms } = useQuery(
    `rooms:${query.id}:${JSON.stringify(query.filters)}`,
    () => roomService.list(query.filters),
    {
      initialData: [],
      onSuccess: () => setRoomRequest({ id: query.id, failed: false }),
      onError: (err) => {
        setRoomRequest({ id: query.id, failed: true });
        setError(err.message);
      },
    }
  );

  const loading = roomRequest?.id !== query.id;
  const { startDate: searchedStart, endDate: searchedEnd } = query.filters;
  const hasDates = Boolean(searchedStart && searchedEnd && searchedEnd > searchedStart);
  const { data: quotes } = useQuery(
    `quotes:${query.id}:${searchedStart}:${searchedEnd}`,
    () => pricingService.quote({ startDate: searchedStart, endDate: searchedEnd }),
    {
      initialData: [],
      enabled: hasDates,
      onSuccess: () => setQuoteRequestId(query.id),
      onError: (err) => setError(err.message),
    }
  );
  const quoteByCategory = new Map(quotes.map((quote) => [quote.categoryId, quote]));

  const search = (e) => {
    e.preventDefault();
    const validation = validateStayDates(filters);
    setDateError(validation);
    if (validation) {
      const invalidId = validation.field === 'startDate' ? 'search-start' : 'search-end';
      e.currentTarget.elements.namedItem(invalidId)?.focus();
      return;
    }
    setError(null);
    setQuery((prev) => ({ filters: searchFilters(filters), id: prev.id + 1 }));
  };

  const handleFilterChange = (e) => {
    const { name, value } = e.target;
    if (name === 'startDate' || name === 'endDate') setDateError(null);
    setFilters((prev) => ({ ...prev, [name]: value }));
  };

  const handleBook = (group) => {
    // El huésped reserva "una habitación de esta categoría": se le asigna la primera
    // disponible del grupo, igual que en un hotel real no se elige el número exacto.
    const selection = {
      roomId: group.rooms[0].id,
      startDate: searchedStart,
      endDate: searchedEnd,
    };

    if (!user) {
      navigate('/login', { state: { from: { pathname: '/book', state: selection } } });
      return;
    }
    if (!guest) {
      setError('Tu cuenta no tiene un perfil de huésped asociado.');
      return;
    }
    navigate('/book', { state: selection });
  };

  // Agrupa por categoría las habitaciones encontradas.
  const groupsByCategory = rooms.reduce((groups, room) => {
    const categoryId = room.category?.id;
    if (!categoryId) return groups;
    if (!groups[categoryId]) {
      groups[categoryId] = { category: room.category, rooms: [] };
    }
    groups[categoryId].rooms.push(room);
    return groups;
  }, {});
  const groups = loading || roomRequest?.failed ? [] : Object.values(groupsByCategory);

  return (
    <div className="page-container">
      <div className="page-header">
        <h2>Buscar Habitaciones</h2>
      </div>

      <Notice type="error" onClose={() => setError(null)}>{error}</Notice>

      <form className="room-filters" onSubmit={search}>
        <div className="form-group">
          <label htmlFor="search-start">Entrada</label>
          <DateInput
            id="search-start"
            invalid={dateError?.field === 'startDate'}
            describedBy={dateError?.field === 'startDate' ? 'search-date-error' : undefined}
            name="startDate"
            value={filters.startDate}
            onChange={handleFilterChange}
            min={today()}
          />
        </div>
        <div className="form-group">
          <label htmlFor="search-end">Salida</label>
          <DateInput
            id="search-end"
            invalid={dateError?.field === 'endDate'}
            describedBy={dateError?.field === 'endDate' ? 'search-date-error' : undefined}
            name="endDate"
            value={filters.endDate}
            onChange={handleFilterChange}
            min={filters.startDate || today()}
          />
        </div>
        <div className="form-group">
          <label id="search-category-label">Categoría</label>
          <CategorySelector
            id="search-category"
            labelId="search-category-label"
            name="categoryId"
            value={filters.categoryId}
            onChange={handleFilterChange}
            categories={categories}
          />
        </div>
        <div className="form-group">
          <label htmlFor="search-people">Habitaciones y huéspedes</label>
          <GuestSelector id="search-people" name="people" value={filters.people} onChange={handleFilterChange} max={largestCapacity(categories)} />
        </div>
        <button className="btn btn-primary" type="submit" disabled={loading}>
          {loading ? 'Buscando...' : 'Buscar'}
        </button>
        {dateError && <p id="search-date-error" className="stay-date-error" role="alert">{dateError.message}</p>}
      </form>

      <div className="room-results" aria-live="polite">
        <h3>{hasDates ? 'Disponibilidad para tu estadía' : 'Tipos de habitación'}</h3>
        {!hasDates && <p>Elegí tus fechas para consultar disponibilidad y reservar.</p>}
        {loading && <p>Buscando habitaciones…</p>}
      </div>
      <div className="room-grid" aria-busy={loading}>
        {groups.map((group) => {
          const quote = hasDates && quoteRequestId === query.id ? quoteByCategory.get(group.category.id) : null;
          return (
            <div className="room-card" key={group.category.id}>
              <ImageGallery images={group.category.imageUrls} alt={group.category.name} />
              <div className="room-card-body">
                <h4 className="room-card-title">{group.category.name}</h4>
                <p className="room-card-meta">
                  {hasDates
                    ? `${group.rooms.length} disponible${group.rooms.length === 1 ? '' : 's'} para esas fechas`
                    : `${group.rooms.length} ${group.rooms.length === 1 ? 'habitación' : 'habitaciones'} en total`}
                </p>
                <p className="room-card-meta">Hasta {group.category.capacity} personas</p>
                {group.category.description && <p className="room-card-meta">{group.category.description}</p>}
                {quote ? (
                  <>
                    <p className="room-card-price">
                      {formatPrice(quote.total)} por {quote.nights.length} {quote.nights.length === 1 ? 'noche' : 'noches'}
                    </p>
                    <p className="room-card-meta">
                      Promedio {formatPrice(quote.averagePerNight)} / noche
                      {quote.isAdjusted && ', con tarifa según ocupación y antelación'}
                    </p>
                  </>
                ) : (
                  <p className="room-card-price">{hasDates ? 'Tarifa base' : 'Desde'} {formatPrice(group.category.pricePerNight ?? 0)} / noche</p>
                )}
                {hasDates && (
                  <div className="room-card-footer">
                    <button className="btn btn-success" type="button" onClick={() => handleBook(group)}>
                      Reservar
                    </button>
                  </div>
                )}
              </div>
            </div>
          );
        })}
        {!loading && !roomRequest?.failed && groups.length === 0 && <p>No se encontraron habitaciones disponibles.</p>}
      </div>
    </div>
  );
}

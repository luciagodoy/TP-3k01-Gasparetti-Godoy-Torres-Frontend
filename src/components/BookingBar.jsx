import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { roomCategoryService } from '../services/resources';
import CategorySelector from './CategorySelector';
import DateInput from './DateInput';
import GuestSelector from './GuestSelector';
import { largestCapacity } from '../models';
import { validateStayDates } from '../utils/stayDates';
import '../styles/booking-bar.scss';

const emptyFilters = { startDate: '', endDate: '', categoryId: '', people: '' };

export default function BookingBar() {
  const navigate = useNavigate();
  const [dateError, setDateError] = useState(null);
  const [categories, setCategories] = useState([]);
  const [filters, setFilters] = useState(emptyFilters);

  useEffect(() => {
    roomCategoryService.list().then((data) => setCategories(data || [])).catch(() => {});
  }, []);

  const handleChange = (e) => {
    const { name, value } = e.target;
    if (name === 'startDate' || name === 'endDate') setDateError(null);
    setFilters((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const validation = validateStayDates(filters);
    setDateError(validation);
    if (validation) {
      const invalidId = validation.field === 'startDate' ? 'booking-start-date' : 'booking-end-date';
      e.currentTarget.elements.namedItem(invalidId)?.focus();
      return;
    }
    navigate('/search', { state: filters });
  };

  const today = new Date().toISOString().slice(0, 10);

  return (
    <form className="booking-bar" onSubmit={handleSubmit}>
      <div className="booking-bar-field">
        <label htmlFor="booking-start-date">Entrada</label>
        <DateInput
          id="booking-start-date"
          invalid={dateError?.field === 'startDate'}
          describedBy={dateError?.field === 'startDate' ? 'booking-date-error' : undefined}
          name="startDate"
          value={filters.startDate}
          onChange={handleChange}
          min={today}
        />
      </div>
      <div className="booking-bar-field">
        <label htmlFor="booking-end-date">Salida</label>
        <DateInput
          id="booking-end-date"
          invalid={dateError?.field === 'endDate'}
          describedBy={dateError?.field === 'endDate' ? 'booking-date-error' : undefined}
          name="endDate"
          value={filters.endDate}
          onChange={handleChange}
          min={filters.startDate || today}
        />
      </div>
      <div className="booking-bar-field">
        <label id="booking-category-label">Categoría</label>
        <CategorySelector
          id="booking-category"
          labelId="booking-category-label"
          name="categoryId"
          value={filters.categoryId}
          onChange={handleChange}
          categories={categories}
        />
      </div>
      <div className="booking-bar-field">
        <label htmlFor="booking-people">Habitaciones y huéspedes</label>
        <GuestSelector id="booking-people" name="people" value={filters.people} onChange={handleChange} max={largestCapacity(categories)} />
      </div>
      {dateError && <p id="booking-date-error" className="stay-date-error" role="alert">{dateError.message}</p>}
      <button type="submit" className="booking-bar-submit">Buscar Habitaciones</button>
    </form>
  );
}

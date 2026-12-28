import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { roomCategoryService } from '../services/resources';
import ImageGallery from './ImageGallery';
import { formatPrice } from '../utils/currency';
import '../styles/rooms.scss';

export default function CategoryShowcase() {
  const navigate = useNavigate();
  const [categories, setCategories] = useState([]);

  useEffect(() => {
    roomCategoryService.list().then((data) => setCategories(data || [])).catch(() => {});
  }, []);

  if (categories.length === 0) return null;

  const handleBook = (category) => {
    navigate('/search', { state: { categoryId: String(category.id) } });
  };

  return (
    <section className="category-showcase">
      <h2>Habitaciones y suites</h2>
      <ul className="category-list">
        {categories.map((category) => (
          <li className="category-row" key={category.id}>
            {category.imageUrls.length > 0 && <ImageGallery images={category.imageUrls} alt={category.name} />}
            <div className="category-row-body">
              <h3>{category.name}</h3>
              {category.description && <p>{category.description}</p>}
              <p>Hasta {category.capacity} personas</p>
              <p className="category-row-price">Desde {formatPrice(category.pricePerNight)} por noche</p>
              <button className="btn btn-success" onClick={() => handleBook(category)}>
                Reservar
              </button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

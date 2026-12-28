import { Link } from 'react-router-dom';
import { useAuth } from '../context/useAuth';
import HeroCarousel from '../components/HeroCarousel';
import BookingBar from '../components/BookingBar';
import CategoryShowcase from '../components/CategoryShowcase';
import heroSuite from '../assets/hero/hero-suite.jpg';
import heroResort from '../assets/hero/hero-resort.jpg';
import heroPool from '../assets/hero/hero-pool.jpg';
import '../styles/dashboard.scss';

const heroImages = [heroSuite, heroResort, heroPool];
const staffHeroImages = [heroResort];

export default function Dashboard() {
  const { user } = useAuth();
  const isStaff = Boolean(user?.isStaff);
  const isAdmin = Boolean(user?.isAdmin);

  const groups = [
    {
      title: 'Reservas y estadías',
      items: [
        ...(user
          ? [{ title: 'Mis Reservas', path: '/my-reservations', description: 'Ver y gestionar tus reservas' }]
          : []),
        ...(isStaff
          ? [
              { title: 'Reservas', path: '/reservations', description: 'Gestionar reservas' },
              { title: 'Ocupadas hoy', path: '/occupied-rooms', description: 'Habitaciones con estadía hoy y estado del check-in' },
              { title: 'Check-in/out', path: '/check-in', description: 'Entrada y salida' },
              { title: 'Huéspedes', path: '/guests', description: 'Gestionar huéspedes' },
            ]
          : []),
      ],
    },
    {
      title: 'Habitaciones y tarifas',
      items: isStaff
        ? [
            { title: 'Habitaciones', path: '/rooms', description: 'Administrar habitaciones' },
            { title: 'Categorías', path: '/room-categories', description: 'Categorías de habitación' },
            { title: 'Tarifas Dinámicas', path: '/pricing-rules', description: 'Precio según ocupación y antelación' },
          ]
        : [],
    },
    {
      title: 'Servicios',
      items: isStaff
        ? [
            { title: 'Servicios', path: '/amenities', description: 'Servicios adicionales del hotel' },
            { title: 'Cupos', path: '/amenity-quotas', description: 'Disponibilidad de los servicios' },
            { title: 'Precios de Servicios', path: '/amenity-prices', description: 'Vigencia y precio de cada servicio' },
            { title: 'Consumos de Servicio', path: '/reservation-amenities', description: 'Servicios agregados a una reserva' },
          ]
        : [],
    },
    {
      title: 'Administración',
      items: isAdmin
        ? [
            { title: 'Empleados', path: '/employees', description: 'Personal del hotel' },
            { title: 'Usuarios', path: '/users', description: 'Cuentas y roles de acceso' },
          ]
        : [],
    },
  ].filter((group) => group.items.length > 0);

  return (
    <div className="dashboard-page">
      <div className="hero">
        <div className={`dashboard-header${isStaff ? ' compact' : ''}`}>
          <HeroCarousel images={isStaff ? staffHeroImages : heroImages} />
          <div className="hero-content">
            <h2>{isStaff ? 'Panel de gestión' : 'Una estadía a tu manera'}</h2>
          </div>
        </div>

        <BookingBar />
      </div>

      {!isStaff && <CategoryShowcase />}

      {groups.length > 0 && (
        <div className="section-index">
          {groups.map((group) => (
            <section className="section-group" key={group.title}>
              <h3>{group.title}</h3>
              <ul>
                {group.items.map((item) => (
                  <li key={item.path}>
                    <Link to={item.path} className="section-link">
                      <span className="section-link-title">{item.title}</span>
                      <span className="section-link-description">{item.description}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}

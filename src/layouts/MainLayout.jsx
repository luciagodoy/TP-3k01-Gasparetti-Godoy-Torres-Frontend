import { Suspense, useEffect, useRef, useState } from 'react';
import { Outlet, NavLink, useNavigate, useLocation, Link } from 'react-router-dom';
import { useAuth } from '../context/useAuth';
import ErrorBoundary from '../components/ErrorBoundary';
import crestLogo from '../assets/crest-logo-simple.png';
import '../styles/layout.scss';

const MANAGEMENT_LINKS = [
  { to: '/reservations', label: 'Reservas' },
  { to: '/rooms', label: 'Habitaciones' },
  { to: '/occupied-rooms', label: 'Ocupadas hoy' },
  { to: '/guests', label: 'Huéspedes' },
  { to: '/room-categories', label: 'Categorías' },
  { to: '/check-in', label: 'Check-in/out' },
];

const navLinkClass = ({ isActive }) => `nav-link${isActive ? ' active' : ''}`;

export default function MainLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const isStaff = Boolean(user?.isStaff);

  const [navigationOpen, setNavigationOpen] = useState(false);
  const navigationTrigger = useRef(null);
  const [managementOpen, setManagementOpen] = useState(false);
  const managementRef = useRef(null);
  const triggerRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (managementRef.current && !managementRef.current.contains(e.target)) {
        setManagementOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const closeManagement = ({ returnFocus = false } = {}) => {
    setManagementOpen(false);
    if (returnFocus) triggerRef.current?.focus();
  };
  const handleManagementKeyDown = (e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      closeManagement({ returnFocus: true });
      return;
    }

    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    e.preventDefault();
    if (!managementOpen) {
      setManagementOpen(true);
      return;
    }

    const items = Array.from(managementRef.current?.querySelectorAll('.nav-dropdown-item') || []);
    if (items.length === 0) return;

    const current = items.indexOf(document.activeElement);
    const nextIndex =
      current === -1
        ? (e.key === 'ArrowDown' ? 0 : items.length - 1)
        : (current + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;

    items[nextIndex].focus();
  };

  const handleLogout = () => {
    setNavigationOpen(false);
    logout();
    navigate('/');
  };

  return (
    <div className="main-layout">
      <header className="navbar">
        <div className="navbar-container" onKeyDown={(event) => {
          if (event.key !== "Escape" || event.defaultPrevented || !navigationOpen) return;
          setNavigationOpen(false);
          navigationTrigger.current?.focus();
        }}>
          <Link to="/" className="navbar-brand" onClick={() => setNavigationOpen(false)}>
            <img src={crestLogo} alt="" className="navbar-crest" />
            <h1>Gestión Hotelera</h1>
          </Link>
          <button
            type="button"
            className="navbar-toggle"
            ref={navigationTrigger}
            aria-expanded={navigationOpen}
            aria-controls="navbar-links"
            onClick={() => setNavigationOpen((open) => !open)}
          >
            Menú
          </button>
          <div
            id="navbar-links"
            className={navigationOpen ? "navbar-links open" : "navbar-links"}
            onClick={(event) => {
              if (event.target.closest("a")) setNavigationOpen(false);
            }}
          >
            <nav className="navbar-menu" aria-label="Navegación principal">
              {!isStaff && (
                <NavLink to="/search" className={navLinkClass}>
                  Buscar Habitaciones
                </NavLink>
              )}

              {!isStaff && user && (
                <NavLink to="/my-reservations" className={navLinkClass}>
                  Mis Reservas
                </NavLink>
              )}

              {isStaff && (
                <div
                  className={`nav-dropdown${managementOpen ? ' open' : ''}`}
                  ref={managementRef}
                  onKeyDown={handleManagementKeyDown}
                >
                  <button
                    type="button"
                    ref={triggerRef}
                    className="nav-link nav-dropdown-trigger"
                    onClick={() => setManagementOpen((prev) => !prev)}
                    aria-expanded={managementOpen}
                    aria-haspopup="menu"
                  >
                    Gestión
                    <svg className="nav-dropdown-caret" viewBox="0 0 24 24" aria-hidden="true">
                      <path d="m6 9 6 6 6-6" />
                    </svg>
                  </button>
                  <div className="nav-dropdown-menu" role="menu">
                    {MANAGEMENT_LINKS.map((item) => (
                      <NavLink
                        key={item.to}
                        to={item.to}
                        role="menuitem"
                        onClick={() => closeManagement()}
                        className={({ isActive }) => `nav-dropdown-item${isActive ? ' active' : ''}`}
                      >
                        {item.label}
                      </NavLink>
                    ))}
                  </div>
                </div>
              )}
            </nav>
            <div className="navbar-auth">
              {user ? (
                <>
                  <span className="navbar-user">Hola, {user.username}</span>
                  <button className="nav-link" onClick={handleLogout}>Cerrar sesión</button>
                </>
              ) : (
                <>
                  <NavLink to="/register" className={navLinkClass}>
                    Registrarse
                  </NavLink>
                  <NavLink to="/login" className={navLinkClass}>
                    Iniciar sesión
                  </NavLink>
                </>
              )}
            </div>
          </div>
        </div>
      </header>

      <main className="main-content">
        {/* Usar la ruta como key del boundary lo vuelve a montar al navegar: si no,
            una vez que una página falla, el fallback queda fijo aunque se cambie de sección. */}
        <ErrorBoundary key={location.pathname}>
          <Suspense fallback={<div className="page-container">Cargando...</div>}>
            <Outlet />
          </Suspense>
        </ErrorBoundary>
      </main>

      <footer className="footer">
        <div className="footer-brand">
          <img src={crestLogo} alt="" className="footer-crest" />
          <span className="footer-wordmark">Gestión Hotelera</span>
        </div>

        <div className="footer-columns">
          <div className="footer-column">
            <h3>Explorar</h3>
            <Link to="/">Inicio</Link>
            <Link to="/search">Buscar Habitaciones</Link>
            <Link to="/room-categories">Categorías</Link>
          </div>

          <div className="footer-column">
            <h3>Cuenta</h3>
            {user ? (
              <Link to="/my-reservations">Mis Reservas</Link>
            ) : (
              <>
                <Link to="/login">Iniciar Sesión</Link>
                <Link to="/register">Crear Cuenta</Link>
              </>
            )}
          </div>

          <div className="footer-column">
            <h3>Contacto</h3>
            <a href="mailto:gestionhotelera2026@gmail.com">gestionhotelera2026@gmail.com</a>
            <span className="footer-address">Zeballos 1341, Rosario, Argentina</span>
          </div>
        </div>

        <div className="footer-bottom">
          <p>&copy; 2026 TP DSW - Hotel Management System</p>
        </div>
      </footer>
    </div>
  );
}

import { Link } from 'react-router-dom';
import '../styles/pages.scss';

export default function NotFound() {
  return (
    <div className="page-container">
      <div className="page-header">
        <h2>Página no encontrada</h2>
      </div>
      <p className="page-intro">La dirección que abriste no existe o cambió de lugar.</p>
      <Link to="/" className="btn btn-primary">Volver al inicio</Link>
    </div>
  );
}

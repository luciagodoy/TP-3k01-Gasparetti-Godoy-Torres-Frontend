import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import * as resources from '../services/resources';
import Amenities from './Amenities';
import AmenityPrices from './AmenityPrices';
import AmenityQuotas from './AmenityQuotas';
import Cities from './Cities';
import Employees from './Employees';
import Guests from './Guests';
import PricingRules from './PricingRules';
import Provinces from './Provinces';
import ReservationAmenities from './ReservationAmenities';
import Reservations from './Reservations';
import RoomCategories from './RoomCategories';
import Rooms from './Rooms';
import Users from './Users';

vi.mock('../services/resources', () => {
  const service = () => ({ list: vi.fn(), get: vi.fn(), create: vi.fn(), register: vi.fn(), update: vi.fn(), remove: vi.fn() });
  return {
    amenityService: service(),
    amenityPriceService: service(),
    amenityQuotaService: service(),
    cityService: service(),
    employeeService: service(),
    guestService: service(),
    pricingRuleService: service(),
    provinceService: service(),
    reservationAmenityService: service(),
    reservationService: service(),
    roomCategoryService: service(),
    roomService: service(),
    userService: service(),
  };
});
vi.mock('../context/useAuth', () => ({ useAuth: () => ({ user: { id: 99, isStaff: true, isAdmin: true } }) }));

const amenity = { id: 1, name: 'Spa', description: '' };
const province = { id: 1, name: 'Santa Fe' };
const city = { id: 1, name: 'Rosario', provinceId: 1, province };
const category = { id: 1, name: 'Estándar', description: '', capacity: 2, pricePerNight: 100, imageUrls: [] };
const user = { id: 1, username: 'ana', email: 'ana@example.com', role: 'huesped' };
const quota = { id: 1, quantity: 5, available: 5, amenityId: 1, amenity };
const room = { id: 1, number: 101, floor: 1, status: 'disponible', categoryId: 1, category };

const LISTS = {
  amenityService: [amenity],
  amenityPriceService: [{ id: 1, price: 10, validFrom: '2026-01-01', validTo: null, amenityId: 1, amenity }],
  amenityQuotaService: [quota],
  cityService: [city],
  employeeService: [{ id: 1, firstName: 'Luz', lastName: 'Gil', email: 'luz@hotel.com', phone: '', position: 'Limpieza', status: 'activo' }],
  guestService: [{ id: 1, phone: '', documentNumber: '30111222', cityId: 1, city, country: 'Argentina', userId: 1, user }],
  pricingRuleService: [{ id: 1, type: 'ocupacion', from: 0, to: 50, adjustmentType: 'porcentaje', value: 10, categoryId: null, active: true }],
  provinceService: [province],
  reservationAmenityService: [{ id: 1, quantity: 1, unitPrice: 50, totalAmount: 100, reservationId: 1, quotaId: 1, quota, amenityName: 'Spa' }],
  reservationService: [],
  roomCategoryService: [category],
  roomService: [room],
  userService: [user],
};

const invalid = (fields) => Object.assign(new Error('Datos inválidos'), { status: 400, fields });
const submit = () => fireEvent.click(screen.getByRole('button', { name: /^(Guardar|Actualizar)/ }));

beforeEach(() => {
  vi.resetAllMocks();
  for (const [name, list] of Object.entries(LISTS)) resources[name].list.mockResolvedValue(list);
  resources.cityService.get.mockResolvedValue(city);
});

// Por formulario: la página, su servicio, y el label de cada campo que el servidor puede rechazar.
const FORMS = [
  ['Servicios', Amenities, 'amenityService', { name: 'Nombre', description: 'Descripción' }],
  ['Precios', AmenityPrices, 'amenityPriceService', { amenityId: 'Servicio', price: 'Precio', validFrom: 'Vigente desde', validTo: 'Vigente hasta (opcional)' }],
  ['Cupos', AmenityQuotas, 'amenityQuotaService', { amenityId: 'Servicio', quantity: 'Cantidad total' }],
  ['Ciudades', Cities, 'cityService', { name: 'Nombre', provinceId: 'Provincia' }],
  ['Empleados', Employees, 'employeeService', { firstName: 'Nombre', lastName: 'Apellido', email: 'Email', phone: 'Teléfono', position: 'Puesto', status: 'Estado' }],
  ['Huéspedes', Guests, 'guestService', { phone: 'Teléfono', documentNumber: 'Documento de Identidad', cityId: 'Ciudad', country: 'País' }],
  ['Provincias', Provinces, 'provinceService', { name: 'Nombre' }],
  ['Consumos', ReservationAmenities, 'reservationAmenityService', { quantity: 'Cantidad por día', unitPrice: 'Precio unitario' }],
  ['Categorías', RoomCategories, 'roomCategoryService', { name: 'Denominación', description: 'Descripción', capacity: 'Capacidad de personas', imageUrls: 'URLs de imágenes (una por línea)', pricePerNight: 'Precio por noche' }],
  ['Habitaciones', Rooms, 'roomService', { number: 'Número de Habitación', floor: 'Piso', categoryId: 'Categoría', status: 'Estado' }],
  ['Usuarios', Users, 'userService', { username: 'Usuario', email: 'Email', password: 'Nueva contraseña (opcional)', role: 'Rol' }],
];

const form = () => within(document.querySelector('form'));

describe.each(FORMS)('Formulario de %s', (_name, Page, service, labels) => {
  const startEditing = async () => {
    render(<Page />);
    fireEvent.click(await screen.findByRole('button', { name: 'Editar' }));
    if (labels.cityId) await waitFor(() => expect(form().getByLabelText('Ciudad')).toHaveValue('Rosario'));
  };

  it('marca cada campo que rechaza el servidor y enfoca el primero', async () => {
    const fields = Object.fromEntries(Object.keys(labels).map((name) => [name, `Error en ${name}.`]));
    resources[service].update.mockRejectedValue(invalid(fields));
    await startEditing();
    submit();

    await screen.findByRole('alert');
    for (const [name, label] of Object.entries(labels)) {
      const control = form().getByLabelText(label);
      expect(control, label).toHaveAttribute('aria-invalid', 'true');
      expect(control).toHaveAccessibleDescription(`Error en ${name}.`);
    }
    expect(form().getByLabelText(Object.values(labels)[0])).toHaveFocus();
  });

  it('no deja marcas de un intento anterior al volver a editar', async () => {
    const [name, label] = Object.entries(labels)[0];
    resources[service].update.mockRejectedValue(invalid({ [name]: 'Mal.' }));
    await startEditing();
    submit();
    await screen.findByRole('alert');

    fireEvent.click(screen.getByRole('button', { name: 'Editar' }));

    expect(form().getByLabelText(label)).not.toHaveAttribute('aria-invalid', 'true');
  });
});

// Los campos obligatorios se marcan sin llamar al servidor.
describe.each([
  ['Servicios', Amenities, 'amenityService', ['Nombre']],
  ['Precios', AmenityPrices, 'amenityPriceService', ['Servicio', 'Precio', 'Vigente desde']],
  ['Cupos', AmenityQuotas, 'amenityQuotaService', ['Servicio']],
  ['Ciudades', Cities, 'cityService', ['Nombre', 'Provincia']],
  ['Empleados', Employees, 'employeeService', ['Nombre', 'Apellido', 'Email', 'Puesto']],
  ['Huéspedes', Guests, 'guestService', ['Usuario', 'Email', 'Contraseña', 'Documento de Identidad', 'Provincia']],
  ['Tarifas', PricingRules, 'pricingRuleService', [/^Desde/, /^Valor/]],
  ['Provincias', Provinces, 'provinceService', ['Nombre']],
  ['Consumos', ReservationAmenities, 'reservationAmenityService', ['Reserva', 'Cupo', 'Precio unitario']],
  ['Reservas', Reservations, 'reservationService', ['Habitación', 'Huésped', 'Fecha de Inicio', 'Fecha de Fin']],
  ['Categorías', RoomCategories, 'roomCategoryService', ['Denominación']],
  ['Habitaciones', Rooms, 'roomService', ['Número de Habitación', 'Piso', 'Categoría']],
  ['Usuarios', Users, 'userService', ['Usuario', 'Email', 'Contraseña']],
])('Alta vacía de %s', (_name, Page, service, required) => {
  it('marca los obligatorios, enfoca el primero y no llama al servidor', async () => {
    render(<Page />);
    const open = screen.queryByRole('button', { name: /^\+ Nuev/ });
    if (open) fireEvent.click(open);
    submit();

    const marked = [...document.querySelectorAll('form [aria-invalid="true"]')];
    expect(marked).toEqual(required.map((label) => form().getByLabelText(label)));
    for (const control of marked) expect(control).toHaveAccessibleDescription();
    expect(marked[0]).toHaveFocus();
    expect(screen.getByRole('alert')).toHaveTextContent('Revisá los campos marcados.');
    expect(resources[service].create).not.toHaveBeenCalled();
    expect(resources[service].register).not.toHaveBeenCalled();
  });
});

describe('Formularios del staff', () => {
  it('al corregir un campo se le va la marca y las demás quedan', () => {
    render(<Employees />);
    fireEvent.click(screen.getByRole('button', { name: /^\+ Nuev/ }));
    submit();
    fireEvent.change(form().getByLabelText('Nombre'), { target: { name: 'firstName', value: 'Luz' } });

    expect(form().getByLabelText('Nombre')).toHaveAttribute('aria-invalid', 'false');
    expect(form().getByLabelText('Apellido')).toHaveAttribute('aria-invalid', 'true');
  });

  it('un error que no es de un campo se muestra en el aviso, sin marcar nada', async () => {
    resources.amenityService.update.mockRejectedValue(new Error('No pudimos conectarnos con el servidor.'));
    render(<Amenities />);
    fireEvent.click(await screen.findByRole('button', { name: 'Editar' }));
    submit();

    expect(await screen.findByRole('alert')).toHaveTextContent('No pudimos conectarnos');
    expect(document.querySelector('form [aria-invalid="true"]')).toBeNull();
  });

  it('un número se puede borrar para escribir otro', () => {
    render(<RoomCategories />);
    const capacity = form().getByLabelText('Capacidad de personas');
    fireEvent.change(capacity, { target: { name: 'capacity', value: '' } });

    expect(capacity).toHaveValue(null);
  });
});

describe('Estado de una habitación', () => {
  const options = () => within(form().getByLabelText('Estado')).getAllByRole('option').map((option) => option.textContent);

  it('no ofrece "Ocupada": la pone el check-in', async () => {
    render(<Rooms />);
    fireEvent.click(screen.getByRole('button', { name: /^\+ Nuev/ }));
    expect(options()).toEqual(['Disponible', 'Mantenimiento']);
    expect(form().getByLabelText('Estado')).toHaveAccessibleDescription(/check-in/);

    fireEvent.click(await screen.findByRole('button', { name: 'Editar' }));
    expect(options()).toEqual(['Disponible', 'Mantenimiento']);
  });

  it('la muestra si ya está ocupada, para poder editar los demás campos', async () => {
    resources.roomService.list.mockResolvedValue([{ ...room, status: 'ocupada' }]);
    render(<Rooms />);
    fireEvent.click(await screen.findByRole('button', { name: 'Editar' }));

    expect(form().getByLabelText('Estado')).toHaveValue('ocupada');
    fireEvent.change(form().getByLabelText('Estado'), { target: { name: 'status', value: 'disponible' } });
    expect(options()).toContain('Ocupada');
  });
});

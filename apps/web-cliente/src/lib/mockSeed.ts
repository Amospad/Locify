export const mockSedes = Array.from({ length: 100 }, (_, i) => ({
  id: `sede-${i + 1}`,
  nombre: `Parqueadero ${i + 1}`,
  direccion: `Cra ${Math.floor(Math.random() * 80) + 1} # 10`,
  capacidadTotal: 50,
  disponibles: i === 0 ? 0 : Math.floor(Math.random() * 30),
  latitud: 6.2400 + (Math.random() * 0.02 - 0.01),
  longitud: -75.5700 + (Math.random() * 0.02 - 0.01),
  precioHora: 6000,
}));

export const mockConductores = [
  {
    id: 'cond-1',
    nombre: 'Juan Pérez',
    email: 'juan@demo.com',
    placa: 'ABC123',
  },
];

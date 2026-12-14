import { Injectable } from '@angular/core';
import { Observable, of, throwError } from 'rxjs';
import { delay } from 'rxjs/operators';
import { LocalStorageService } from '../../../shared/services/local-storage.service';

function formatearFechaLocal(fecha: Date): string {
  const year = fecha.getFullYear();
  const month = String(fecha.getMonth() + 1).padStart(2, '0');
  const day = String(fecha.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Fecha de salida (YYYY-MM-DD) de una reserva:
 * - 'reservar': fecha de ingreso + N días.
 * - 'hospedar': mismo día, salvo que la hora de salida pase de medianoche.
 */
export function calcularFechaSalidaReserva(reserva: {
  fecha: string;
  fecha_salida?: string;
  hora_entrada?: string;
  hora_salida?: string;
  tiempo?: string | number;
  tipo_registro?: string;
}): string {
  if (!reserva?.fecha) return '';
  if (reserva.fecha_salida) return reserva.fecha_salida;

  const [year, month, day] = reserva.fecha.split('-').map(Number);
  const salida = new Date(year, month - 1, day);

  if (reserva.tipo_registro === 'reservar') {
    salida.setDate(salida.getDate() + (Number(reserva.tiempo) || 1));
  } else if (reserva.hora_entrada && reserva.hora_salida && reserva.hora_salida < reserva.hora_entrada) {
    salida.setDate(salida.getDate() + 1);
  }

  return formatearFechaLocal(salida);
}

export interface Reserva {
  id_reserva: number;
  id_habitacion: number;
  id_cliente: number;
  fecha: string;
  fecha_salida?: string;
  hora_entrada: string;
  hora_salida: string;
  tiempo: string;
  tipo_registro?: 'hospedar' | 'reservar';
  descuento: number;
  total: number;
  total_descuento: number;
  estado: 'Pendiente' | 'Pagado' | 'Finalizada';
}

export interface CrearReservaRequest {
  id_habitacion: number;
  id_cliente: number;
  fecha: string;
  fecha_salida?: string;
  hora_entrada: string;
  hora_salida: string;
  tiempo: string;
  tipo_registro?: 'hospedar' | 'reservar';
  descuento?: number;
  total: number;
  total_descuento: number;
  estado?: 'Pendiente' | 'Pagado' | 'Finalizada';
}

@Injectable({
  providedIn: 'root'
})
export class ReservasService {
  
  constructor(private localStorageService: LocalStorageService) { }

  getReservas(): Observable<Reserva[]> {
    const reservas = this.localStorageService.getReservas();
    return of(reservas).pipe(delay(300)); // Simular delay de red
  }

  getReservaPorId(id: number): Observable<Reserva> {
    const reservas = this.localStorageService.getReservas();
    const reserva = reservas.find((r: any) => r.id_reserva === id);
    
    if (!reserva) {
      return throwError(() => new Error('Reserva no encontrada'));
    }
    
    return of(reserva).pipe(delay(200));
  }

  crearReserva(reserva: CrearReservaRequest): Observable<Reserva> {
    try {
      const nuevaReserva = this.localStorageService.guardarReserva(reserva);
      return of(nuevaReserva).pipe(delay(500));
    } catch (error) {
      return throwError(() => error);
    }
  }

  actualizarReserva(id: number, reserva: Partial<CrearReservaRequest>): Observable<Reserva> {
    try {
      // Para simplificar, actualizamos todo el arreglo
      const reservas = this.localStorageService.getReservas();
      const index = reservas.findIndex((r: any) => r.id_reserva === id);
      
      if (index === -1) {
        throw new Error('Reserva no encontrada');
      }
      
      reservas[index] = { ...reservas[index], ...reserva };
      this.localStorageService.setItem('hoteleria_reservas', reservas);
      
      return of(reservas[index]).pipe(delay(400));
    } catch (error) {
      return throwError(() => error);
    }
  }

  eliminarReserva(id: number): Observable<void> {
    try {
      const reservas = this.localStorageService.getReservas();
      const index = reservas.findIndex((r: any) => r.id_reserva === id);
      
      if (index === -1) {
        throw new Error('Reserva no encontrada');
      }
      
      reservas.splice(index, 1);
      this.localStorageService.setItem('hoteleria_reservas', reservas);
      
      return of(void 0).pipe(delay(300));
    } catch (error) {
      return throwError(() => error);
    }
  }

  getReservasPorCliente(idCliente: number): Observable<Reserva[]> {
    const reservas = this.localStorageService.getReservasPorCliente(idCliente);
    return of(reservas).pipe(delay(200));
  }

  getReservasPorHabitacion(idHabitacion: number): Observable<Reserva[]> {
    const reservas = this.localStorageService.getReservasPorHabitacion(idHabitacion);
    return of(reservas).pipe(delay(200));
  }

  getReservasPorFecha(fechaInicio: string, fechaFin: string): Observable<Reserva[]> {
    const reservas = this.localStorageService.getReservas();
    const filtradas = reservas.filter((r: any) => 
      r.fecha >= fechaInicio && r.fecha <= fechaFin
    );
    return of(filtradas).pipe(delay(200));
  }

  actualizarEstado(id: number, estado: 'Pendiente' | 'Pagado' | 'Finalizada'): Observable<Reserva> {
    return this.actualizarReserva(id, { estado });
  }

  verificarDisponibilidad(idHabitacion: number, fecha: string, horaEntrada: string, horaSalida: string): Observable<boolean> {
    const reservas = this.localStorageService.getReservas();
    const reservasHabitacion = reservas.filter((r: any) =>
      r.id_habitacion === idHabitacion &&
      r.estado !== 'Finalizada' && // Ignorar reservas finalizadas
      r.fecha === fecha // Solo verificar mismo día
    );

    // Verificar si hay conflicto de horarios
    const hayConflicto = reservasHabitacion.some((reserva: any) => {
      const entradaReserva = this.convertirHoraAMinutos(reserva.hora_entrada);
      const salidaReserva = this.convertirHoraAMinutos(reserva.hora_salida);
      const entradaNueva = this.convertirHoraAMinutos(horaEntrada);
      const salidaNueva = this.convertirHoraAMinutos(horaSalida);

      // Hay conflicto si los rangos de tiempo se superponen
      return (
        (entradaNueva >= entradaReserva && entradaNueva < salidaReserva) ||
        (salidaNueva > entradaReserva && salidaNueva <= salidaReserva) ||
        (entradaNueva <= entradaReserva && salidaNueva >= salidaReserva)
      );
    });

    return of(!hayConflicto).pipe(delay(200));
  }

  private convertirHoraAMinutos(hora: string): number {
    const [horas, minutos] = hora.split(':').map(Number);
    return horas * 60 + minutos;
  }

  finalizarReservasDeHabitacion(idHabitacion: number): Observable<void> {
    const reservas = this.localStorageService.getReservas();
    reservas.forEach((r: any) => {
      if (Number(r.id_habitacion) === Number(idHabitacion) && (r.estado === 'Pagado' || r.estado === 'Pendiente')) {
        r.estado = 'Finalizada';
      }
    });
    this.localStorageService.setItem('hoteleria_reservas', reservas);
    return of(void 0);
  }

  cancelarReservasExpiradas(): Observable<{ reservasCanceladas: Reserva[], habitacionesLiberadas: number[] }> {
    const reservas = this.localStorageService.getReservas();
    const habitaciones = this.localStorageService.getHabitaciones();
    const ahora = new Date();
    const reservasCanceladas: Reserva[] = [];
    const habitacionesLiberadas: number[] = [];

    // Sin margen: liberar habitación inmediatamente después de la hora de salida
    const margenMinutos = 0;

    reservas.forEach((reserva: any) => {
      // Solo procesar reservas que no estén finalizadas
      if (reserva.estado === 'Finalizada' || reserva.estado === 'Cancelada') return;

      // Verificar si la fecha y hora de salida + margen ya pasaron.
      const fechaSalidaStr = calcularFechaSalidaReserva(reserva);
      const horaSalidaStr = reserva.hora_salida || '23:59';
      const fechaSalida = new Date(`${fechaSalidaStr}T${horaSalidaStr}`);
      const fechaLimite = new Date(fechaSalida.getTime() + margenMinutos * 60000);

      if (fechaLimite < ahora) {
        // Finalizar reserva
        reserva.estado = 'Finalizada';
        reservasCanceladas.push(reserva);

        // Liberar la habitación solo si no tiene otra reserva vigente
        const tieneOtraReservaVigente = reservas.some((r: any) =>
          r !== reserva &&
          Number(r.id_habitacion) === Number(reserva.id_habitacion) &&
          (r.estado === 'Pagado' || r.estado === 'Pendiente')
        );
        const habitacionIndex = habitaciones.findIndex((h: any) => h.id_habitacion === reserva.id_habitacion);
        if (!tieneOtraReservaVigente && habitacionIndex !== -1 && habitaciones[habitacionIndex].estado !== 'disponible' && habitaciones[habitacionIndex].estado !== 'Disponible') {
          habitaciones[habitacionIndex].estado = 'Disponible';
          habitacionesLiberadas.push(reserva.id_habitacion);
        }
      }
    });

    // Guardar cambios si hubo cancelaciones
    if (reservasCanceladas.length > 0) {
      this.localStorageService.setItem('hoteleria_reservas', reservas);
      this.localStorageService.setItem('hoteleria_habitaciones', habitaciones);
      console.log('🔄 Reservas expiradas procesadas:', reservasCanceladas.length);
      console.log('🏨 Habitaciones liberadas:', habitacionesLiberadas);
    }

    return of({ reservasCanceladas, habitacionesLiberadas }).pipe(delay(200));
  }
}

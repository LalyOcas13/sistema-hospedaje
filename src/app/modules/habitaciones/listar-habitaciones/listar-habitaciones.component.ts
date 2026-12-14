import { Component, OnInit, OnDestroy, AfterViewChecked, ViewEncapsulation } from '@angular/core';
import { Router } from '@angular/router';
import { HabitacionesService, Habitacion } from '../services/habitaciones.service';
import { ReservasService } from '../../reservas/services/reservas.service';
import { map } from 'rxjs/operators';
import { MensajeFlotanteService } from '../../../shared/mensaje-flotante/mensaje-flotante.service';

interface HabitacionFrontend {
  id: number;
  id_habitacion: number;
  numero: string;
  tipo: string;
  precio: number;
  estado: 'disponible' | 'ocupada' | 'reservada' | 'mantenimiento' | 'Disponible' | 'Ocupado' | 'Reservado' | 'Mantenimiento';
  descripcion?: string;
  imagen?: string;
  capacidad?: number;
  piso?: number;
}

@Component({
  selector: 'app-listar-habitaciones',
  standalone: false,
  templateUrl: './listar-habitaciones.component.html',
  styleUrl: './listar-habitaciones.component.css',
  encapsulation: ViewEncapsulation.None
})
export class ListarHabitacionesComponent implements OnInit, OnDestroy, AfterViewChecked {
  private verificacionExpiradasTimer: any = null;
  habitaciones: HabitacionFrontend[] = [];
  habitacionesFiltradas: HabitacionFrontend[] = [];
  
  // Estados de carga y error
  cargando: boolean = false;
  error: string = '';
  
  // Paginación
  paginaActual: number = 1;
  elementosPorPagina: number = 12;
  totalHabitaciones: number = 0;
  totalPaginas: number = 0;
  startIndex: number = 0;
  endIndex: number = 0;

  constructor(
    private router: Router,
    private habitacionesService: HabitacionesService,
    private reservasService: ReservasService,
    private mensajeFlotanteService: MensajeFlotanteService
  ) { }

  ngOnInit(): void {
    try {
      // Cancelar automáticamente reservas pendientes con hora expirada
      this.reservasService.cancelarReservasExpiradas().subscribe({
        next: (resultado) => {
          if (resultado.reservasCanceladas.length > 0) {
            console.log(`Se cancelaron ${resultado.reservasCanceladas.length} reservas expiradas`);
            console.log(`Se liberaron ${resultado.habitacionesLiberadas.length} habitaciones`);
          }
        },
        error: (err) => {
          console.error('Error al cancelar reservas expiradas:', err);
        }
      });

      this.cargarHabitaciones();

      // Revisar cada minuto si alguna estadía terminó para liberar la habitación sin recargar
      this.verificacionExpiradasTimer = setInterval(() => {
        this.reservasService.cancelarReservasExpiradas().subscribe({
          next: (resultado) => {
            if (resultado.habitacionesLiberadas.length > 0) {
              this.cargarHabitaciones();
            }
          }
        });
      }, 60000);
    } catch (error) {
      this.error = 'Error al cargar las habitaciones';
      this.cargando = false;
      // Cargar datos de respaldo si hay error
      this.cargarHabitacionesSimuladas();
    }
  }

  ngOnDestroy(): void {
    if (this.verificacionExpiradasTimer) {
      clearInterval(this.verificacionExpiradasTimer);
    }
  }

  // Forzar recarga cuando el componente se vuelve activo
  ngAfterViewChecked(): void {
    // Verificar si hay cambios en localStorage y recargar si es necesario
    const habitacionesGuardadas = localStorage.getItem('hoteleria_habitaciones');
    if (habitacionesGuardadas && this.habitaciones.length > 0) {
      try {
        const habitacionesActuales = JSON.parse(habitacionesGuardadas);
        const hayCambios = habitacionesActuales.some((hab: any) => {
          const habitacionLocal = this.habitaciones.find(h => h.id_habitacion === hab.id_habitacion);
          return !habitacionLocal || habitacionLocal.estado !== hab.estado;
        });

        if (hayCambios) {
          this.cargarHabitacionesSimuladas();
        }
      } catch (error) {
      }
    }
  }

  cargarHabitaciones(): void {
    this.cargando = true;
    this.error = '';

    // Primero intentar cargar desde el backend
    this.habitacionesService.getHabitaciones().subscribe({
      next: (data) => {
        // Mapear datos del backend al formato del frontend
        this.habitaciones = data.map(hab => ({
          id: hab.id_habitacion,
          id_habitacion: hab.id_habitacion,
          numero: hab.numero,
          tipo: hab.tipo_habitacion,
          precio: hab.precio,
          estado: hab.estado.toLowerCase() as 'disponible' | 'ocupada' | 'reservada' | 'mantenimiento',
          descripcion: hab.descripcion,
          imagen: `https://images.unsplash.com/photo-1566073771259-6a8506099945?w=300&h=200&fit=crop`,
          capacidad: this.getCapacidadPorTipo(hab.tipo_habitacion),
          piso: Math.floor(hab.id_habitacion / 100) || 1
        }));
        console.log('🎨 Estados de habitaciones cargadas:', this.habitaciones.map(h => ({ numero: h.numero, estado: h.estado })));
        this.aplicarFiltros();
        this.cargando = false;
      },
      error: (err) => {
        // Usar datos simulados si el backend no está disponible
        this.cargarHabitacionesSimuladas();
      }
    });
  }

  private cargarHabitacionesSimuladas(): void {
    // Intentar cargar desde localStorage primero
    const habitacionesGuardadas = localStorage.getItem('hoteleria_habitaciones');
    let habitaciones: any[] = [];

    if (habitacionesGuardadas) {
      try {
        habitaciones = JSON.parse(habitacionesGuardadas);
        console.log('✅ Habitaciones cargadas desde localStorage:', habitaciones.length);
        console.log('📋 Estados de habitaciones:', habitaciones.map((h: any) => ({ numero: h.numero, estado: h.estado, estadoTipo: typeof h.estado })));
      } catch (error) {
        console.error('❌ Error al parsear habitaciones de localStorage:', error);
        habitaciones = [];
      }
    }

    // Si no hay datos en localStorage, usar datos por defecto
    if (habitaciones.length === 0) {
      console.log('📝 Usando habitaciones por defecto');
      habitaciones = [
        { id_habitacion: 101, numero: '101', tipo_habitacion: 'Individual', precio: 50, estado: 'disponible', capacidad: 1, piso: 1, descripcion: 'Habitación individual con vista a la calle' },
        { id_habitacion: 102, numero: '102', tipo_habitacion: 'Doble', precio: 80, estado: 'disponible', capacidad: 2, piso: 1, descripcion: 'Habitación doble con cama matrimonial' },
        { id_habitacion: 103, numero: '103', tipo_habitacion: 'doble', precio: 120, estado: 'ocupada', capacidad: 2, piso: 1, descripcion: 'Habitación matrimonial con balcón' },
        { id_habitacion: 201, numero: '201', tipo_habitacion: 'Doble', precio: 90, estado: 'ocupada', capacidad: 2, piso: 2, descripcion: 'Habitación doble en segundo piso' },
        { id_habitacion: 202, numero: '202', tipo_habitacion: 'Individual', precio: 55, estado: 'disponible', capacidad: 1, piso: 2, descripcion: 'Habitación individual tranquila' },
        { id_habitacion: 301, numero: '301', tipo_habitacion: 'Doble', precio: 150, estado: 'reservada', capacidad: 2, piso: 3, descripcion: 'Suite presidencial con jacuzzi' },
        { id_habitacion: 302, numero: '302', tipo_habitacion: 'Doble', precio: 100, estado: 'mantenimiento', capacidad: 2, piso: 3, descripcion: 'Habitación en mantenimiento' }
      ];
    }
    
    // Mapear al formato del frontend
    const habitacionesSimuladas: HabitacionFrontend[] = habitaciones.map(hab => {
      const estadoNormalizado = hab.estado.toLowerCase() as 'disponible' | 'ocupada' | 'reservada' | 'mantenimiento';
      console.log(`🔄 Habitación ${hab.numero}: estado original="${hab.estado}", estado normalizado="${estadoNormalizado}"`);
      return {
        id: hab.id_habitacion,
        id_habitacion: hab.id_habitacion,
        numero: hab.numero,
        tipo: hab.tipo_habitacion,
        precio: hab.precio,
        estado: estadoNormalizado,
        descripcion: hab.descripcion,
        imagen: `https://images.unsplash.com/photo-1566073771259-6a8506099945?w=300&h=200&fit=crop`,
        capacidad: hab.capacidad,
        piso: hab.piso
      };
    });

    console.log('🎨 Estados de habitaciones simuladas:', habitacionesSimuladas.map(h => ({ numero: h.numero, estado: h.estado })));

    this.habitaciones = habitacionesSimuladas;
    this.aplicarFiltros();
    this.cargando = false;
  }

  aplicarFiltros(): void {
    this.habitacionesFiltradas = this.habitaciones;
    this.actualizarPaginacion();
  }

  actualizarPaginacion(): void {
    this.totalHabitaciones = this.habitacionesFiltradas.length;
    this.totalPaginas = Math.ceil(this.totalHabitaciones / this.elementosPorPagina);
    this.startIndex = (this.paginaActual - 1) * this.elementosPorPagina;
    this.endIndex = Math.min(this.startIndex + this.elementosPorPagina, this.totalHabitaciones);
    
    // Aplicar paginación a la vista
    const inicio = (this.paginaActual - 1) * this.elementosPorPagina;
    const fin = inicio + this.elementosPorPagina;
    this.habitacionesFiltradas = this.habitacionesFiltradas.slice(inicio, fin);
  }

  paginaAnterior(): void {
    if (this.paginaActual > 1) {
      this.paginaActual--;
      this.aplicarFiltros();
    }
  }

  paginaSiguiente(): void {
    if (this.paginaActual < this.totalPaginas) {
      this.paginaActual++;
      this.aplicarFiltros();
    }
  }

  puedeIrAtras(): boolean {
    return this.paginaActual > 1;
  }

  puedeIrSiguiente(): boolean {
    return this.paginaActual < this.totalPaginas;
  }

  obtenerInfoPagina(): string {
    return `Mostrando ${this.startIndex + 1}-${this.endIndex} de ${this.totalHabitaciones} habitaciones`;
  }

  editarHabitacion(habitacion: HabitacionFrontend): void {
    // Navegar a la página de edición con el ID de la habitación
    this.router.navigate(['/habitaciones/editar', habitacion.id_habitacion]);
  }

  async eliminarHabitacion(habitacion: HabitacionFrontend): Promise<void> {
    let mensaje = `¿Estás seguro de que deseas eliminar la habitación "${habitacion.numero}"?`;
    
    if (habitacion.estado === 'ocupada' || habitacion.estado === 'reservada') {
      mensaje += `\n\n⚠️ Esta habitación está ${habitacion.estado.toUpperCase()} y tiene reservas asociadas. Al eliminarla, también se eliminarán las reservas.`;
    }
    
    const confirmado = await this.mensajeFlotanteService.mostrarConfirmacion(
      mensaje,
      'Eliminar Habitación'
    );
    
    if (confirmado) {
      this.habitacionesService.eliminarHabitacion(habitacion.id_habitacion).subscribe({
        next: () => {
          // Eliminar también las reservas asociadas a esta habitación
          this.eliminarReservasDeHabitacion(habitacion.id_habitacion);
          
          this.habitaciones = this.habitaciones.filter(h => h.id !== habitacion.id);
          this.aplicarFiltros();
          this.mensajeFlotanteService.mostrarInfo(
            `Habitación ${habitacion.numero} eliminada exitosamente`,
            'Éxito'
          );
        },
        error: (error) => {
          this.mensajeFlotanteService.mostrarError(
            'No se pudo eliminar la habitación. Intente nuevamente.',
            'Error'
          );
        }
      });
    }
  }

  private eliminarReservasDeHabitacion(idHabitacion: number): void {
    const reservas = JSON.parse(localStorage.getItem('hoteleria_reservas') || '[]');
    const reservasFiltradas = reservas.filter((r: any) => r.id_habitacion !== idHabitacion);
    localStorage.setItem('hoteleria_reservas', JSON.stringify(reservasFiltradas));
  }

  actualizarEstados(): void {
    // Simular actualización de estados
    this.cargando = true;
    setTimeout(() => {
      this.cargando = false;
    }, 2000);
  }

  abrirModalRegistro(): void {
    // Navegar a crear habitación
    this.router.navigate(['/habitaciones/crear']);
  }

  onHabitacionRegistrada(habitacion: HabitacionFrontend): void {
    // Manejar registro de nueva habitación
    this.habitaciones.push(habitacion);
    this.aplicarFiltros();
  }

  cerrarModal(): void {
    // Cerrar modal
  }

  trackByHabitacion(index: number, habitacion: HabitacionFrontend): number {
    return habitacion.id;
  }

  obtenerNombrePiso(piso: number): string {
    const nombresPisos = ['PRIMER PISO', 'SEGUNDO PISO', 'TERCER PISO'];
    return nombresPisos[piso - 1] || `Piso ${piso}`;
  }

  atras(): void {
    this.paginaAnterior();
  }

  siguiente(): void {
    this.paginaSiguiente();
  }

  async reservarHabitacion(habitacion: HabitacionFrontend): Promise<void> {
    
    if (habitacion.estado === 'disponible') {
      this.router.navigate(['/habitaciones/reservar', habitacion.id]);
    } else {
      // Habitación ocupada/reservada - mostrar opción de ver datos
      const mensaje = habitacion.estado === 'ocupada'
        ? `Esta habitación está OCUPADA.\n\n¿Deseas ver los datos del cliente que la está ocupando actualmente?`
        : `Esta habitación está ${habitacion.estado.toUpperCase()}.\n\n¿Deseas ver los datos del cliente asociado?`;

      const verDetalles = await this.mensajeFlotanteService.mostrarConfirmacion(
        mensaje,
        `Habitación ${habitacion.estado.toUpperCase()}`
      );
      
      if (verDetalles) {
        console.log('Navegando a ver detalles de reserva:', habitacion.id);
        this.router.navigate(['/habitaciones/detalle-reserva', habitacion.id]);
      }
    }
  }

  onImageError(event: Event, habitacion: HabitacionFrontend): void {
    // Asignar imagen de respaldo local cuando falle la carga
    const img = event.target as HTMLImageElement;
    img.src = 'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMzAwIiBoZWlnaHQ9IjIwMCIgdmlld0JveD0iMCAwIDMwMCAyMDAiIGZpbGw9Im5vbmUiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+CjxyZWN0IHdpZHRoPSIzMDAiIGhlaWdodD0iMjAwIiBmaWxsPSJ0cmFuc3BhcmVudCIvPgo8cmVjdCB4PSIxMDAiIHk9IjcwIiB3aWR0aD0iMTAwIiBoZWlnaHQ9IjYwIiBmaWxsPSIjZTBlMGUwIi8+CjxjaXJjbGUgY3g9IjE1MCIgY3k9IjEwMCIgcj0iMjAiIGZpbGw9IiNjMGMwYzAiLz4KPHRleHQgeD0iMTUwIiB5PSIxMDUiIGZvbnQtZmFtaWx5PSJBcmlhbCIgZm9udC1zaXplPSIxNCIgZmlsbD0iIzgwODA4MCIgdGV4dC1hbmNob3I9Im1pZGRsZSI+SW1hZ2VuIG5vIGRpc3BvbmlibGU8L3RleHQ+Cjwvc3ZnPg==';
  }

  private getCapacidadPorTipo(tipo: string): number {
    switch (tipo) {
      case 'Individual': return 1;
      case 'Doble': return 2;
      default: return 2;
    }
  }

  getEstadoColor(estado: string): any {
    const estadoNormalizado = estado.toLowerCase();
    switch (estadoNormalizado) {
      case 'ocupada':
      case 'ocupado':
        return { 'background-color': '#ff6b6b' };
      case 'disponible':
        return { 'background-color': '#4ecd72' };
      case 'reservada':
      case 'reservado':
        return { 'background-color': '#45b7d1' };
      case 'mantenimiento':
        return { 'background-color': '#ffa500' };
      default:
        return { 'background-color': '#4ecd72' };
    }
  }
}

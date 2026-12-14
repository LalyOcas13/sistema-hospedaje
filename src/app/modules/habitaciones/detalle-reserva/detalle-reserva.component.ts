
import { Component, OnDestroy, OnInit } from '@angular/core';
import { Subscription } from 'rxjs';
import { ActivatedRoute, Router } from '@angular/router';
import { HabitacionesService } from '../services/habitaciones.service';
import { ClientesService, Cliente } from '../../../clientes/services/clientes.service';
import { ReservasService, Reserva, calcularFechaSalidaReserva } from '../../reservas/services/reservas.service';
import { MensajeFlotanteService } from '../../../shared/mensaje-flotante/mensaje-flotante.service';
import { ComprobanteService } from '../../../facturacion/services/comprobante.service';
import { VentasService } from '../../../reportes/services/ventas.service';

interface HabitacionFrontend {
  id: number;
  numero: string;
  tipo: string;
  precio: number;
  estado: 'disponible' | 'ocupada' | 'reservada';
  descripcion?: string;
  capacidad?: number;
  piso?: number;
}

interface ReservaConCliente extends Reserva {
  cliente: Cliente;
  habitacion: HabitacionFrontend;
}

@Component({
  selector: 'app-detalle-reserva',
  standalone: false,
  templateUrl: './detalle-reserva.component.html',
  styleUrl: './detalle-reserva.component.css'
})
export class DetalleReservaComponent implements OnInit, OnDestroy {

  habitacion: HabitacionFrontend | null = null;
  reserva: ReservaConCliente | null = null;
  idHabitacion: number = 0;
  cargando: boolean = false;
  error: string = '';

  tipoComprobante: string = 'boleta';
  rucIngresado: string = '';

  comprasCliente: any[] = [];
  totalCompras: number = 0;

  mostrarModalPago: boolean = false;
  metodoPago: string = '';
  montoPagado: number = 0;
  private ventasSubscription?: Subscription;

  // Variables para editar reserva
  mostrarModalEditar: boolean = false;
  reservaEditada: any = {};
  fechaMinima: string = '';

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private habitacionesService: HabitacionesService,
    private clientesService: ClientesService,
    private reservasService: ReservasService,
    private mensajeFlotanteService: MensajeFlotanteService,
    private comprobanteService: ComprobanteService,
    private ventasService: VentasService
  ) {
    const hoy = new Date();
    this.fechaMinima = [
      hoy.getFullYear(),
      String(hoy.getMonth() + 1).padStart(2, '0'),
      String(hoy.getDate()).padStart(2, '0')
    ].join('-');
  }

  ngOnInit(): void {
    this.idHabitacion = Number(this.route.snapshot.paramMap.get('id'));

    const datosComprobante = this.comprobanteService.getDatosComprobante();

    if (datosComprobante && datosComprobante.tipoComprobante) {
      this.tipoComprobante = datosComprobante.tipoComprobante;
      this.rucIngresado = datosComprobante.rucIngresado || '';

      console.log(
        'Tipo de comprobante cargado:',
        this.tipoComprobante
      );
    }

    this.cargarDatos();

    this.ventasSubscription = this.ventasService.ventas$.subscribe(() => {
      this.cargarComprasCliente();
    });
  }

  ngOnDestroy(): void {
    this.ventasSubscription?.unsubscribe();
  }

  // ==========================================
  // CARGAR DATOS
  // ==========================================

  cargarDatos(): void {
    console.log(
      'Cargando datos de habitación:',
      this.idHabitacion
    );

    this.cargando = true;
    this.error = '';

    this.habitacionesService.getHabitacionPorId(this.idHabitacion).subscribe({
      next: (habitacionBackend) => {

        this.habitacion = {
          id: habitacionBackend.id_habitacion,
          numero: habitacionBackend.numero,
          tipo: habitacionBackend.tipo_habitacion,
          precio: habitacionBackend.precio,
          estado: habitacionBackend.estado.toLowerCase() as
            'disponible' | 'ocupada' | 'reservada',
          descripcion: habitacionBackend.descripcion,
          capacidad: this.getCapacidadPorTipo(
            habitacionBackend.tipo_habitacion
          ),
          piso: Math.floor(
            parseInt(habitacionBackend.numero) / 100
          ) || 1
        };

        this.buscarReservaActiva();
      },

      error: (err) => {
        console.error('Error al cargar habitación:', err);

        this.error =
          'No se pudo cargar la información de la habitación';

        this.cargando = false;
      }
    });
  }

  private buscarReservaActiva(): void {

    // Finalizar primero las reservas cuya fecha/hora de salida ya pasó
    this.reservasService.cancelarReservasExpiradas().subscribe({
      next: (resultado) => {
        if (
          this.habitacion &&
          resultado.habitacionesLiberadas.includes(this.idHabitacion)
        ) {
          this.habitacion.estado = 'disponible';
        }
        this.cargarReservaActiva();
      },
      error: () => this.cargarReservaActiva()
    });
  }

  private cargarReservaActiva(): void {

    this.reservasService.getReservas().subscribe({
      next: (reservas) => {

        // Tomar la reserva vigente más reciente de la habitación
        const reservaActiva = reservas
          .filter(r =>
            Number(r.id_habitacion) === Number(this.idHabitacion) &&
            (r.estado === 'Pagado' || r.estado === 'Pendiente')
          )
          .sort((a, b) => Number(b.id_reserva) - Number(a.id_reserva))[0];

        console.log('Reserva activa encontrada:', reservaActiva);

        if (reservaActiva) {

          this.clientesService
            .getClientePorId(reservaActiva.id_cliente)
            .subscribe({
              next: (cliente) => {

                this.reserva = {
                  ...reservaActiva,
                  cliente: cliente,
                  habitacion: this.habitacion!
                };

                this.cargando = false;

                this.cargarComprasCliente();
              },

              error: (err) => {
                console.error('Error al cargar cliente:', err);

                this.error =
                  'No se pudo cargar la información del cliente';

                this.cargando = false;
              }
            });

        } else {

          this.error =
            'Esta habitación no tiene una reserva activa';

          this.cargando = false;
        }
      },

      error: (err) => {
        console.error('Error al buscar reservas:', err);

        this.error =
          'No se pudo cargar la información de la reserva';

        this.cargando = false;
      }
    });
  }

  private getCapacidadPorTipo(tipo: string): number {
    switch (tipo) {
      case 'Individual':
        return 1;

      case 'Doble':
        return 2;

      default:
        return 2;
    }
  }

  // ==========================================
  // ESTADOS DE RESERVA
  // ==========================================

  getEstadoReservaClass(): string {
    if (!this.reserva) return '';

    switch (this.reserva.estado) {
      case 'Pagado':
        return 'estado-activa';

      case 'Pendiente':
        return 'estado-pendiente';

      case 'Finalizada':
        return 'estado-finalizada';

      default:
        return '';
    }
  }

  getEstadoReservaIcon(): string {
    if (!this.reserva) return '';

    switch (this.reserva.estado) {
      case 'Pagado':
        return 'fas fa-check-circle';

      case 'Pendiente':
        return 'fas fa-clock';

      case 'Finalizada':
        return 'fas fa-times-circle';

      default:
        return 'fas fa-question-circle';
    }
  }

  // ==========================================
  // FECHAS Y DURACIÓN
  // ==========================================

  formatearFecha(fecha: string): string {
    if (!fecha) return '';

    // 'YYYY-MM-DD' se interpreta como fecha local (new Date(str) usa UTC y resta un día en Perú)
    const [year, month, day] = fecha.split('T')[0].split('-').map(Number);
    const fechaObj = new Date(year, month - 1, day);

    return fechaObj.toLocaleDateString('es-ES', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric'
    });
  }

  getFechaSalida(): string {
    return this.reserva ? calcularFechaSalidaReserva(this.reserva) : '';
  }

  formatearHora(hora: string): string {
    if (!hora) return '';

    return hora.substring(0, 5);
  }

  calcularDuracion(): string {
    if (!this.reserva) return '';

    const tipoRegistro =
      this.reserva.tipo_registro || 'hospedar';

    if (tipoRegistro === 'reservar') {

      const dias = Number(this.reserva.tiempo);

      return `${dias} día${dias > 1 ? 's' : ''}`;

    } else {

      const horaEntrada = this.reserva.hora_entrada;
      const horaSalida = this.reserva.hora_salida;

      if (!horaEntrada || !horaSalida) return '';

      const [h1, m1] = horaEntrada.split(':').map(Number);
      const [h2, m2] = horaSalida.split(':').map(Number);

      const totalMinutos =
        (h2 * 60 + m2) - (h1 * 60 + m1);

      const horas = Math.floor(totalMinutos / 60);
      const minutos = totalMinutos % 60;

      return `${horas}h ${minutos}m`;
    }
  }

  // ==========================================
  // FINALIZAR RESERVA
  // ==========================================

  async finalizarReserva(): Promise<void> {

    if (!this.reserva) return;

    // Verificar que el alojamiento esté pagado
    if (this.reserva.estado !== 'Pagado') {

      this.mensajeFlotanteService.mostrarAdvertencia(
        'El alojamiento todavía está pendiente de pago.',
        'Pago Pendiente'
      );

      return;
    }

    // Verificar que todos los productos estén pagados
    const hayComprasPendientes = this.comprasCliente.some(
      compra => compra.estado !== 'pagado'
    );

    if (hayComprasPendientes) {

      this.mensajeFlotanteService.mostrarAdvertencia(
        'Existen compras de productos pendientes de pago.',
        'Compras Pendientes'
      );

      return;
    }

    const confirmado =
      await this.mensajeFlotanteService.mostrarConfirmacion(
        '¿Estás seguro de que deseas finalizar esta reserva? La habitación quedará disponible.',
        'Finalizar Reserva'
      );

    if (!confirmado) return;

    this.reservasService
      .actualizarEstado(this.reserva.id_reserva, 'Finalizada')
      .subscribe({

        next: () => {

          this.habitacionesService
            .actualizarEstado(this.idHabitacion, 'Disponible')
            .subscribe({

              next: () => {

                this.mensajeFlotanteService.mostrarInfo(
                  'Reserva finalizada correctamente. La habitación ahora está disponible.',
                  'Reserva Finalizada'
                );

                this.router.navigate(['/habitaciones']);
              },

              error: (err) => {
                console.error(
                  'Error al actualizar estado de habitación:',
                  err
                );

                this.mensajeFlotanteService.mostrarAdvertencia(
                  'La reserva fue finalizada pero hubo un error al actualizar la habitación.',
                  'Advertencia'
                );
              }
            });
        },

        error: (err) => {
          console.error('Error al finalizar reserva:', err);

          this.mensajeFlotanteService.mostrarError(
            'Error al finalizar la reserva',
            'Error'
          );
        }
      });
  }

  // ==========================================
  // COMPROBANTES
  // ==========================================

  imprimirComprobante(): void {

    if (!this.reserva || !this.habitacion) {

      this.mensajeFlotanteService.mostrarError(
        'No hay información de reserva disponible',
        'Error'
      );

      return;
    }

    if (this.tipoComprobante === 'factura') {

      const rucAUsar =
        this.rucIngresado ||
        this.reserva.cliente.nro_documento;

      if (!rucAUsar || rucAUsar.length !== 11) {

        this.mensajeFlotanteService.mostrarAdvertencia(
          'Para emitir FACTURA se requiere RUC de 11 dígitos.',
          'Documento Inválido'
        );

        return;
      }

      if (!this.validarRUC(
        rucAUsar,
        this.reserva.cliente.nro_documento
      )) {
        return;
      }

    } else {

      if (
        !this.reserva.cliente.nro_documento ||
        this.reserva.cliente.nro_documento.length !== 8
      ) {

        this.mensajeFlotanteService.mostrarAdvertencia(
          'Para emitir BOLETA se requiere DNI de 8 dígitos. El cliente actual no tiene DNI registrado.',
          'Documento Inválido'
        );

        return;
      }
    }

    const datosComprobante = {
      reserva: this.reserva,
      habitacion: this.habitacion,
      cliente: this.reserva.cliente,
      total: this.reserva.total,
      descuento: this.reserva.total_descuento || 0,
      fecha: this.reserva.fecha,
      horaEntrada: this.reserva.hora_entrada,
      horaSalida: this.reserva.hora_salida,
      tiempo: this.reserva.tiempo,
      tipoComprobante: this.tipoComprobante,
      rucIngresado: this.rucIngresado
    };

    console.log(
      'Enviando datos de comprobante:',
      datosComprobante
    );

    this.comprobanteService.setDatosComprobante(
      datosComprobante
    );

    this.router.navigate([
      '/facturacion/comprobante'
    ]);
  }

  validarRUC(ruc: string, dniCliente: string): boolean {

    if (ruc.length !== 11) {

      this.mensajeFlotanteService.mostrarAdvertencia(
        'El RUC debe tener 11 dígitos.',
        'RUC Inválido'
      );

      return false;
    }

    const primerosDigitos = ruc.substring(0, 2);

    if (
      primerosDigitos !== '10' &&
      primerosDigitos !== '20'
    ) {

      this.mensajeFlotanteService.mostrarAdvertencia(
        'El RUC debe empezar con 10 (persona natural) o 20 (persona jurídica).',
        'RUC Inválido'
      );

      return false;
    }

    if (primerosDigitos === '10') {

      const dniDelRUC = ruc.substring(2, 10);

      if (dniDelRUC !== dniCliente) {

        this.mensajeFlotanteService.mostrarAdvertencia(
          `El RUC ingresado no coincide con el DNI del cliente (${dniCliente}). Para persona natural, el RUC debe ser: 10 + DNI + dígito verificador.`,
          'RUC Inválido'
        );

        return false;
      }
    }

    return true;
  }

  // ==========================================
  // NAVEGACIÓN
  // ==========================================

  volver(): void {
    this.router.navigate(['/habitaciones']);
  }

  async liberarHabitacion(): Promise<void> {

    const confirmado =
      await this.mensajeFlotanteService.mostrarConfirmacion(
        '¿Estás seguro de que deseas liberar esta habitación? Se cambiará su estado a "Disponible".',
        'Liberar Habitación'
      );

    if (!confirmado) return;

    // Cerrar reservas vigentes para que no queden "colgadas" en la habitación
    this.reservasService.finalizarReservasDeHabitacion(this.idHabitacion).subscribe();

    this.habitacionesService
      .actualizarEstado(this.idHabitacion, 'Disponible')
      .subscribe({

        next: () => {

          this.mensajeFlotanteService.mostrarInfo(
            'Habitación liberada correctamente. Ahora está disponible.',
            'Habitación Liberada'
          );

          this.router.navigate(['/habitaciones']);
        },

        error: (err) => {
          console.error('Error al liberar habitación:', err);

          this.mensajeFlotanteService.mostrarError(
            'Error al liberar la habitación',
            'Error'
          );
        }
      });
  }

  // ==========================================
  // COMPRAS DEL CLIENTE
  // ==========================================

  private cargarComprasCliente(): void {

    if (!this.reserva) {
      this.comprasCliente = [];
      this.totalCompras = 0;
      return;
    }

    const idReserva = this.reserva.id_reserva;

    this.ventasService.vincularComprasLegacyReserva(
      idReserva,
      this.reserva.id_cliente,
      this.reserva.cliente.nombres_apellidos,
      this.habitacion?.numero || ''
    );

    // Buscar compras únicamente por el ID de reserva
    this.comprasCliente =
      this.ventasService.obtenerVentas().filter(
        venta =>
          venta.tipo === 'productos' &&
          (
            Number(venta.id_reserva) === Number(idReserva) ||
            (
              venta.id_reserva == null &&
              String(venta.habitacion || '').trim() === String(this.habitacion?.numero || '').trim() &&
              (
                (
                  (venta as any).idCliente != null &&
                  Number((venta as any).idCliente) === Number(this.reserva?.id_cliente)
                ) ||
                (
                  typeof venta.cliente === 'string'
                    ? venta.cliente.trim().toLowerCase()
                    : String((venta.cliente as any)?.nombresApellidos ||
                        (venta.cliente as any)?.nombres_apellidos || '').trim().toLowerCase()
                ) === this.reserva!.cliente.nombres_apellidos.trim().toLowerCase()
              )
            )
          )
      );

    // Calcular total de compras
    this.totalCompras = this.comprasCliente.reduce(
      (sum, venta) =>
        sum + Number(venta.total || 0),
      0
    );

    console.log('ID de reserva:', idReserva);
    console.log('Compras de esta reserva:', this.comprasCliente);
    console.log('Total de compras:', this.totalCompras);
  }

  // Devuelve los productos con su cantidad: "Agua Life (x2), Shampoo (x1)"
  formatearProductos(compra: any): string {
    const items = this.obtenerItems(compra);

    if (items.length > 0) {
      return items
        .map(item => `${item.nombre} (x${item.cantidad})`)
        .join(', ');
    }

    const productos = Array.isArray(compra.productos)
      ? compra.productos
      : [];

    return productos
      .map((p: any) => (typeof p === 'string' ? p : p?.nombre || 'Producto'))
      .join(', ');
  }

  // Devuelve las cantidades de cada producto: "2" o "2, 1"
  obtenerCantidadesTexto(compra: any): string {
    const items = this.obtenerItems(compra);

    if (items.length > 0) {
      return items.map(item => String(item.cantidad)).join(', ');
    }

    // Ventas antiguas sin items: cantidad = número de productos listados
    const productos = Array.isArray(compra.productos)
      ? compra.productos
      : [];

    const total = productos.length > 0 ? productos.length : 1;

    return String(total);
  }

  private obtenerItems(compra: any): Array<{ nombre: string; cantidad: number }> {
    if (!compra || !Array.isArray(compra.items)) {
      return [];
    }

    return compra.items.map((item: any) => ({
      nombre: item?.nombre || 'Producto',
      cantidad: Number(item?.cantidad) || 1
    }));
  }

  // ==========================================
  // MODAL DE PAGO
  // ==========================================

  abrirModalPago(): void {

    if (!this.reserva) return;

    this.mostrarModalPago = true;
    this.metodoPago = '';

    this.montoPagado =
      Number(this.reserva.total) + this.totalCompras;
  }

  cerrarModalPago(): void {
    this.mostrarModalPago = false;
    this.metodoPago = '';
  }

  // ==========================================
  // PROCESAR PAGO
  // ==========================================

  procesarPago(): void {

    if (!this.reserva || !this.habitacion) return;

    if (!this.metodoPago) {

      this.mensajeFlotanteService.mostrarAdvertencia(
        'Seleccione un método de pago',
        'Método Requerido'
      );

      return;
    }

    const totalDeuda =
      Number(this.reserva.total) + this.totalCompras;

    if (Number(this.montoPagado) < totalDeuda) {

      this.mensajeFlotanteService.mostrarAdvertencia(
        `El monto ingresado es insuficiente. El total a pagar es S/ ${totalDeuda.toFixed(2)}.`,
        'Monto Insuficiente'
      );

      return;
    }

    const idReserva = this.reserva.id_reserva;

    const hoy = new Date();

    const fechaLocal = [
      hoy.getFullYear(),
      String(hoy.getMonth() + 1).padStart(2, '0'),
      String(hoy.getDate()).padStart(2, '0')
    ].join('-');

    // Esta función registra los pagos después de confirmar
    // que la reserva fue actualizada correctamente.
    const registrarPagos = (): void => {

      const ventasExistentes =
        this.ventasService.obtenerVentas();

      // Verificar si ya existe el pago de habitación
      const existePagoHabitacion =
        ventasExistentes.some(
          venta =>
            venta.tipo === 'habitacion' &&
            Number(venta.id_reserva) === Number(idReserva)
        );

      // Registrar el pago de habitación una sola vez
      if (!existePagoHabitacion) {

        const ventaHabitacion = {
          id: Date.now(),
          id_reserva: idReserva,
          tipo: 'habitacion',
          cliente: this.reserva!.cliente.nombres_apellidos,
          habitacion: this.habitacion!.numero,
          productos: [
            'Habitación - ' + this.habitacion!.tipo
          ],
          total: Number(this.reserva!.total),
          fecha: fechaLocal,
          estado: 'pagado' as 'pagado',
          metodoPago: this.metodoPago
        };

        this.ventasService.agregarVenta(
          ventaHabitacion
        );
      }

      // Marcar como pagados únicamente los productos
      // pertenecientes a esta reserva.
      const comprasActualizadas =
        this.ventasService.actualizarEstadoPorReserva(
          idReserva,
          'pagado',
          'productos',
          {
            idCliente: this.reserva!.id_cliente,
            habitacion: this.habitacion!.numero
          }
        );

      // Actualizar estado de habitación
      this.habitacionesService
        .actualizarEstado(this.habitacion!.id, 'Ocupado')
        .subscribe({

          next: () => {

            console.log(
              'Habitación actualizada a Ocupado'
            );

            this.mensajeFlotanteService.mostrarInfo(
              `Pago registrado correctamente. ${comprasActualizadas} compras actualizadas a pagado.`,
              'Pago Exitoso'
            );

            this.cerrarModalPago();
            this.cargarDatos();
          },

          error: (err) => {

            console.error(
              'Error al actualizar habitación:',
              err
            );

            this.mensajeFlotanteService.mostrarAdvertencia(
              'El pago se registró, pero no se pudo actualizar el estado de la habitación.',
              'Advertencia'
            );

            this.cerrarModalPago();
            this.cargarDatos();
          }
        });
    };

    // Si la reserva está pendiente, actualizar primero
    if (this.reserva.estado === 'Pendiente') {

      this.reservasService
        .actualizarEstado(idReserva, 'Pagado')
        .subscribe({

          next: () => {

            console.log(
              'Reserva actualizada a Pagado'
            );

            this.reserva = {
              ...this.reserva!,
              estado: 'Pagado'
            };

            registrarPagos();
          },

          error: (err) => {

            console.error(
              'Error al actualizar reserva:',
              err
            );

            this.mensajeFlotanteService.mostrarError(
              'No se pudo actualizar el estado de la reserva. No se registraron los pagos.',
              'Error'
            );
          }
        });

    } else {

      registrarPagos();
    }
  }

  // ==========================================
  // EDITAR RESERVA
  // ==========================================

  abrirModalEditar(): void {

    if (!this.reserva) return;

    this.reservaEditada = {
      fecha: this.reserva.fecha,
      hora_entrada: this.reserva.hora_entrada,
      hora_salida: this.reserva.hora_salida,
      tiempo: this.reserva.tiempo,
      descuento: this.reserva.total_descuento || 0
    };

    this.mostrarModalEditar = true;
  }

  cerrarModalEditar(): void {
    this.mostrarModalEditar = false;
    this.reservaEditada = {};
  }

  guardarModificacion(): void {

    if (!this.reserva || !this.habitacion) return;

    // Validar horario
    const entradaMinutos =
      this.convertirHoraAMinutos(
        this.reservaEditada.hora_entrada
      );

    const salidaMinutos =
      this.convertirHoraAMinutos(
        this.reservaEditada.hora_salida
      );

    if (salidaMinutos <= entradaMinutos) {

      this.mensajeFlotanteService.mostrarError(
        'La hora de salida debe ser mayor que la hora de entrada',
        'Horario Inválido'
      );

      return;
    }

    // Verificar disponibilidad
    this.reservasService.verificarDisponibilidad(
      this.idHabitacion,
      this.reservaEditada.fecha,
      this.reservaEditada.hora_entrada,
      this.reservaEditada.hora_salida
    ).subscribe({

      next: (disponible) => {

        if (!disponible) {

          this.mensajeFlotanteService.mostrarError(
            'La habitación ya está reservada en el horario seleccionado. Por favor, elija otro horario.',
            'Habitación No Disponible'
          );

          return;
        }

        // Calcular nuevo total
        const precioPorMinuto =
          this.habitacion!.precio / 60;

        const nuevoSubtotal =
          precioPorMinuto *
          Number(this.reservaEditada.tiempo);

        const descuentoDecimal =
          this.reservaEditada.descuento / 100;

        const nuevoTotal =
          nuevoSubtotal * (1 - descuentoDecimal);

        const montoDescuento =
          nuevoSubtotal * descuentoDecimal;

        // Actualizar reserva
        this.reservasService.actualizarReserva(
          this.reserva!.id_reserva,
          {
            fecha: this.reservaEditada.fecha,
            fecha_salida: calcularFechaSalidaReserva({
              fecha: this.reservaEditada.fecha,
              hora_entrada: this.reservaEditada.hora_entrada,
              hora_salida: this.reservaEditada.hora_salida,
              tiempo: this.reservaEditada.tiempo,
              tipo_registro: this.reserva!.tipo_registro
            }),
            hora_entrada: this.reservaEditada.hora_entrada,
            hora_salida: this.reservaEditada.hora_salida,
            tiempo: this.reservaEditada.tiempo.toString(),
            descuento: this.reservaEditada.descuento,
            total: nuevoTotal,
            total_descuento: montoDescuento
          }
        ).subscribe({

          next: () => {

            this.mensajeFlotanteService.mostrarInfo(
              'Reserva modificada correctamente',
              'Modificación Exitosa'
            );

            this.cerrarModalEditar();
            this.cargarDatos();
          },

          error: (err) => {

            console.error(
              'Error al modificar reserva:',
              err
            );

            this.mensajeFlotanteService.mostrarError(
              'Error al modificar la reserva',
              'Error'
            );
          }
        });
      },

      error: (err) => {

        console.error(
          'Error al verificar disponibilidad:',
          err
        );

        this.mensajeFlotanteService.mostrarError(
          'Error al verificar disponibilidad',
          'Error'
        );
      }
    });
  }

  private convertirHoraAMinutos(hora: string): number {
    const [horas, minutos] = hora.split(':').map(Number);

    return horas * 60 + minutos;
  }
}

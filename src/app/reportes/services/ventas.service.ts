
import { Injectable } from '@angular/core';
import { Subject } from 'rxjs';

interface ItemVenta {
  nombre: string;
  cantidad: number;
  precio: number;
  subtotal: number;
}

interface Venta {
  id: number;
  id_reserva?: number;
  idCliente?: number;
  tipo?: string;
  cliente: any;
  habitacion: string;
  productos: any[];
  items?: ItemVenta[];
  total: number;
  fecha: string;
  estado: 'pagado' | 'pendiente' | 'parcial';
  metodoPago?: string;
}

@Injectable({
  providedIn: 'root'
})
export class VentasService {

  private ventas: Venta[] = [];

  private ventasSubject = new Subject<Venta[]>();
  ventas$ = this.ventasSubject.asObservable();

  constructor() {
    this.cargarVentas();
    this.regenerarIdsVentas();
  }

  // REGISTRAR UNA VENTA
  agregarVenta(venta: Venta): void {

    if (!venta.id || venta.id === 0) {
      venta.id = this.generarId();
    }

    if (venta.tipo === 'habitacion' && venta.id_reserva !== undefined) {
      const pagoExistente = this.ventas.some(v =>
        v.tipo === 'habitacion' &&
        Number(v.id_reserva) === Number(venta.id_reserva)
      );

      if (pagoExistente) {
        return;
      }
    }

    const existe = this.ventas.some(
      v => Number(v.id) === Number(venta.id)
    );

    if (existe) {
      console.warn('La venta ya existe:', venta.id);
      return;
    }

    this.ventas.push({ ...venta });

    this.guardarVentas();
    this.notificarCambios();

    console.log('Venta registrada correctamente:', venta);
  }

  // OBTENER TODAS LAS VENTAS
  obtenerVentas(): Venta[] {
    return [...this.ventas];
  }

  // OBTENER VENTAS DE UNA RESERVA ESPECÍFICA
  obtenerVentasPorReserva(idReserva: number): Venta[] {

    return this.ventas.filter(venta =>
      Number(venta.id_reserva) === Number(idReserva) &&
      venta.tipo === 'productos'
    );
  }

  vincularComprasLegacyReserva(
    idReserva: number,
    idCliente: number,
    nombreCliente: string,
    habitacion: string
  ): number {

    let vinculadas = 0;

    this.ventas = this.ventas.map(venta => {
      if (venta.tipo !== 'productos' || venta.id_reserva != null) {
        return venta;
      }

      const mismoClientePorId =
        (venta as any).idCliente != null &&
        Number((venta as any).idCliente) === Number(idCliente);

      const nombreVenta =
        typeof venta.cliente === 'string'
          ? venta.cliente
          : String(venta.cliente?.nombresApellidos || venta.cliente?.nombres_apellidos || '');

      const mismoClientePorNombre =
        nombreCliente &&
        nombreVenta &&
        nombreVenta.trim().toLowerCase() === nombreCliente.trim().toLowerCase();

      const mismaHabitacion =
        String(venta.habitacion || '').trim() === String(habitacion).trim();

      if (mismaHabitacion && (mismoClientePorId || mismoClientePorNombre)) {
        vinculadas++;
        return {
          ...venta,
          id_reserva: idReserva,
          idCliente
        };
      }

      return venta;
    });

    if (vinculadas > 0) {
      this.guardarVentas();
      this.notificarCambios();
    }

    return vinculadas;
  }

  // ACTUALIZAR ESTADO DE VENTAS POR RESERVA
  actualizarEstadoPorReserva(
    idReserva: number,
    estado: 'pagado' | 'pendiente' | 'parcial',
    tipo?: string,
    contexto?: { idCliente?: number; habitacion?: string }
  ): number {

    let actualizadas = 0;

    this.ventas = this.ventas.map(venta => {

      const mismaReserva =
        venta.id_reserva !== undefined &&
        Number(venta.id_reserva) === Number(idReserva);

      const mismaCompraLegacy =
        venta.id_reserva == null &&
        venta.tipo === 'productos' &&
        (
          contexto?.idCliente !== undefined &&
          Number((venta as any).idCliente) === Number(contexto.idCliente)
        ) &&
        (
          !contexto?.habitacion ||
          String(venta.habitacion) === String(contexto.habitacion)
        );

      const mismoTipo = !tipo || venta.tipo === tipo;

      if ((mismaReserva || mismaCompraLegacy) && mismoTipo && venta.estado !== estado) {
        actualizadas++;

        return {
          ...venta,
          estado,
          id_reserva: idReserva
        };
      }

      return venta;
    });

    if (actualizadas > 0) {
      this.guardarVentas();
      this.notificarCambios();
    }

    console.log(
      `Ventas actualizadas para la reserva ${idReserva}:`,
      actualizadas
    );

    return actualizadas;
  }

  // OBTENER VENTAS POR FECHA
  obtenerVentasPorFecha(fecha: string): Venta[] {

    return this.ventas.filter(
      venta => venta.fecha === fecha
    );
  }

  // OBTENER VENTAS POR MES Y AÑO
  obtenerVentasPorPeriodo(mes: number, anio: number): Venta[] {

    return this.ventas.filter(venta => {

      const partes = venta.fecha.split('-');

      if (partes.length < 2) {
        return false;
      }

      const anioVenta = Number(partes[0]);
      const mesVenta = Number(partes[1]) - 1;

      return mesVenta === mes && anioVenta === anio;
    });
  }

  // GENERAR ID ÚNICO
  private generarId(): number {

    if (this.ventas.length === 0) {
      return 1;
    }

    const ids = this.ventas.map(venta => Number(venta.id) || 0);

    return Math.max(...ids) + 1;
  }

  // GUARDAR VENTAS
  private guardarVentas(): void {

    localStorage.setItem(
      'hoteleria_ventas',
      JSON.stringify(this.ventas)
    );
  }

  // CARGAR VENTAS
  private cargarVentas(): void {

    const ventasGuardadas = localStorage.getItem('hoteleria_ventas');

    if (!ventasGuardadas) {
      this.ventas = [];
      return;
    }

    try {
      const datos = JSON.parse(ventasGuardadas);

      if (Array.isArray(datos)) {

        // IDs de los registros con formato estándar
        const idsEstandar = new Set(
          datos
            .filter(v => v && v.id !== undefined && v.id !== null)
            .map(v => Number(v.id))
        );

        // Recolectar detalle de items (nombre+cantidad+precio) de
        // cualquier registro que guarde productos como objetos de
        // carrito o ya tenga items; permite recuperar cantidades en
        // ventas antiguas que solo guardaban nombres
        const itemsPorVenta = new Map<number, ItemVenta[]>();
        datos.forEach((venta: any) => {
          if (!venta) return;
          const id = venta.id !== undefined && venta.id !== null
            ? Number(venta.id)
            : (venta.id_venta !== undefined ? Number(venta.id_venta) : NaN);
          const items = this.extraerItems(venta);
          if (!isNaN(id) && items && !itemsPorVenta.has(id)) {
            itemsPorVenta.set(id, items);
          }
        });

        // Normalizar registros: formato antiguo o sin tipo/estado
        const normalizadas: Venta[] = [];

        datos.forEach((venta: any) => {
          if (!venta) return;

          // Registro en formato antiguo duplicado (guardado directo,
          // sin pasar por VentasService): usa id_venta y cliente objeto
          if (venta.id === undefined && venta.id_venta !== undefined) {
            if (idsEstandar.has(Number(venta.id_venta))) {
              return; // ya existe la versión correcta de esta venta
            }
            normalizadas.push(this.normalizarVentaAntigua(venta));
            return;
          }

          const idVenta = Number(venta.id);
          const items = itemsPorVenta.get(idVenta);
          normalizadas.push({
            ...venta,
            tipo: venta.tipo || 'productos',
            estado: venta.estado || 'pendiente',
            ...(items ? { items } : {})
          });
        });

        const ventasUnicas = new Map<string, Venta>();

        normalizadas.forEach((venta: Venta) => {
          const clave = venta.tipo === 'habitacion' && venta.id_reserva !== undefined
            ? `habitacion-${venta.id_reserva}`
            : `venta-${venta.id}-${venta.tipo}-${venta.fecha}`;

          if (!ventasUnicas.has(clave)) {
            ventasUnicas.set(clave, venta);
          }
        });

        this.ventas = Array.from(ventasUnicas.values());

        // Persistir la versión normalizada (elimina duplicados antiguos)
        this.guardarVentas();
      } else {
        this.ventas = [];
      }

    } catch (error) {

      console.error('Error al cargar las ventas:', error);
      this.ventas = [];
    }
  }

  // CONVERTIR VENTA DEL FORMATO ANTIGUO AL FORMATO ESTÁNDAR
  private normalizarVentaAntigua(venta: any): Venta {

    const clienteObj =
      venta.cliente && typeof venta.cliente === 'object'
        ? venta.cliente
        : null;

    const nombreCliente = clienteObj
      ? clienteObj.nombresApellidos || clienteObj.nombres_apellidos || 'Cliente'
      : venta.cliente || 'Cliente';

    const productos = Array.isArray(venta.productos)
      ? venta.productos.map((p: any) =>
          typeof p === 'string' ? p : p?.nombre || 'Producto'
        )
      : [];

    const items = this.extraerItems(venta);

    return {
      id: Number(venta.id_venta),
      id_reserva: venta.id_reserva ?? undefined,
      tipo: 'productos',
      cliente: nombreCliente,
      habitacion:
        clienteObj?.numeroHabitacion || venta.habitacion || 'Sin habitación',
      productos,
      ...(items ? { items } : {}),
      total: Number(venta.total) || 0,
      fecha: this.normalizarFecha(venta.fecha),
      estado: venta.estado || 'pendiente'
    };
  }

  // EXTRAER ITEMS CON CANTIDAD/PRECIO DE UN REGISTRO DE VENTA
  // Soporta: venta.items ya guardado o venta.productos como objetos
  // de carrito (formato antiguo de venta de productos)
  private extraerItems(venta: any): ItemVenta[] | undefined {

    const fuente =
      Array.isArray(venta.items) && venta.items.length > 0
        ? venta.items
        : (Array.isArray(venta.productos) &&
           venta.productos.length > 0 &&
           typeof venta.productos[0] === 'object'
            ? venta.productos
            : null);

    if (!fuente) {
      return undefined;
    }

    return fuente.map((p: any) => {
      const cantidad = Number(p.cantidad) || 1;
      const precio = Number(p.precio) || 0;
      const subtotal = Number(p.subtotal) || precio * cantidad;
      return {
        nombre: p.nombre || 'Producto',
        cantidad,
        precio,
        subtotal
      };
    });
  }

  // CONVERTIR FECHA ISO A FORMATO LOCAL YYYY-MM-DD
  private normalizarFecha(fecha: any): string {

    if (!fecha) {
      const hoy = new Date();
      return this.fechaLocalString(hoy);
    }

    const texto = String(fecha);

    if (/^\d{4}-\d{2}-\d{2}$/.test(texto)) {
      return texto;
    }

    const date = new Date(texto);

    if (isNaN(date.getTime())) {
      return texto.slice(0, 10);
    }

    return this.fechaLocalString(date);
  }

  private fechaLocalString(date: Date): string {
    return [
      date.getFullYear(),
      String(date.getMonth() + 1).padStart(2, '0'),
      String(date.getDate()).padStart(2, '0')
    ].join('-');
  }

  // NOTIFICAR CAMBIOS
  private notificarCambios(): void {
    this.ventasSubject.next([...this.ventas]);
  }

  // ELIMINAR TODAS LAS VENTAS
  limpiarVentas(): void {

    this.ventas = [];

    localStorage.removeItem('hoteleria_ventas');

    this.notificarCambios();
  }

  // REGENERAR IDs QUE NO SEAN VÁLIDOS
  regenerarIdsVentas(): void {

    const necesitaRegeneracion = this.ventas.some(
      venta => !venta.id || venta.id === 0
    );

    if (necesitaRegeneracion) {

      let siguienteId = this.generarId();

      this.ventas = this.ventas.map(venta => {

        if (!venta.id || venta.id === 0) {
          return {
            ...venta,
            id: siguienteId++
          };
        }

        return venta;
      });

      this.guardarVentas();
      this.notificarCambios();
    }
  }
}

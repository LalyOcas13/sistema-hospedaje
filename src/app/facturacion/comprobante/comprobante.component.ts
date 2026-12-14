import { Component, OnInit } from '@angular/core';
import { Router, NavigationEnd } from '@angular/router';
import { MensajeFlotanteService } from '../../shared/mensaje-flotante/mensaje-flotante.service';
import { ComprobanteService } from '../services/comprobante.service';
import { VentasService } from '../../reportes/services/ventas.service';
import { calcularFechaSalidaReserva } from '../../modules/reservas/services/reservas.service';

interface Cliente {
  tipoDocumento: string;
  numeroDocumento: string;
  nombresApellidos: string;
  telefono: string;
  email: string;
  direccion: string;
  tipoHabitacion: string;
  numeroHabitacion: string;
  fechaIngreso: string;
  fechaSalida: string;
  estado: string;
}

interface Producto {
  id: number;
  nombre: string;
  detalle: string;
  precio: number;
  cantidad: number;
  stock: number;
  subtotal: number;
  estado: string;
  codigoBarras?: string;
}

interface DatosBoleta {
  reserva: any;
  habitacion: any;
  cliente: any;
  total: number;
  descuento: number;
  fecha: string;
  horaEntrada: string;
  horaSalida: string;
  tiempo: string;
  tipoComprobante: string;
  rucIngresado?: string;
}

@Component({
  selector: 'app-comprobante',
  standalone: false,
  templateUrl: './comprobante.component.html',
  styleUrl: './comprobante.component.css'
})
export class ComprobanteComponent implements OnInit {
  currentUser = {
    name: 'Laly Melissa Ocas Vasquez'
  };

  // Datos de la empresa para boleta
  empresa = {
    razonSocial: 'HOSPEDAJE LAY',
    ruc: '10609451522',
    telefono: '987654321',
    email: 'info@hospedajelay.com',
    direccion: 'JIRON FRANCISCO PIZARRO 627',
    departamento: 'La Libertad',
    provincia: 'Trujillo',
    distrito: 'La Esperanza',
    codigoPais: 'PE'
  };

  // Cliente de la boleta
  clienteBoleta: Cliente | null = null;
  documentoBusqueda: string = '';
  
  // Datos de la reserva recibida
  datosReserva: DatosBoleta | null = null;
  tipoComprobanteActual: string = 'boleta'; // 'boleta' o 'factura'

  constructor(
    private router: Router,
    private mensajeFlotanteService: MensajeFlotanteService,
    private comprobanteService: ComprobanteService,
    private ventasService: VentasService
  ) {
    this.generarNumeroBoleta();
  }

  ngOnInit(): void {
    console.log('🚀 ngOnInit iniciado');
    // Obtener datos de la reserva del servicio
    this.datosReserva = this.comprobanteService.getDatosComprobante();
    console.log('📋 Datos de reserva recibidos del servicio:', this.datosReserva);
    console.log('📋 Tipo de comprobante recibido:', this.datosReserva?.tipoComprobante);

    if (this.datosReserva) {
      // Determinar tipo de comprobante
      this.tipoComprobanteActual = this.datosReserva?.tipoComprobante || 'boleta';
      console.log('📋 Tipo de comprobante actual establecido:', this.tipoComprobanteActual);
      console.log('📋 datosReserva es null?', this.datosReserva === null);
      console.log('📋 tipoComprobanteActual:', this.tipoComprobanteActual);
      
      // Configurar según tipo de comprobante
      if (this.tipoComprobanteActual === 'factura') {
        // Factura: usar RUC y serie F001
        this.serieBoleta = 'F001';
        this.numeroBoleta = '45678';
      } else {
        // Boleta: usar DNI y serie B001
        this.serieBoleta = 'B001';
        this.numeroBoleta = this.numeroBoleta || '';
      }
      
      // Convertir datos de reserva al formato de cliente de boleta
      if (this.datosReserva) {
        const tipoDoc = this.tipoComprobanteActual === 'factura' ? 'RUC' : 'DNI';
        const numeroDoc = this.tipoComprobanteActual === 'factura'
          ? (this.datosReserva.rucIngresado || this.datosReserva.cliente.nro_documento)
          : this.datosReserva.cliente.nro_documento;

        const fechaSalida = calcularFechaSalidaReserva({
          ...this.datosReserva.reserva,
          fecha: this.datosReserva.reserva?.fecha || this.datosReserva.fecha
        });

        this.clienteBoleta = {
          tipoDocumento: tipoDoc,
          numeroDocumento: numeroDoc,
          nombresApellidos: this.datosReserva.cliente.nombres_apellidos,
          telefono: this.datosReserva.cliente.telefono || '',
          email: '',
          direccion: 'Cliente del hotel',
          tipoHabitacion: this.datosReserva.habitacion.tipo,
          numeroHabitacion: this.datosReserva.habitacion.numero,
          fechaIngreso: this.datosReserva.fecha,
          fechaSalida: fechaSalida,
          estado: this.datosReserva.reserva.estado
        };

        // Incluir siempre el servicio de hospedaje en el comprobante
        // (sea la reserva Pendiente o Pagado, la boleta refleja lo cobrado)
        const descuentoReserva = Number(this.datosReserva.descuento) || 0;
        this.itemsBoleta = [{
          id: Date.now(),
          idBoleta: Date.now(),
          nombre: 'Servicio de Hospedaje',
          detalle: `Habitación ${this.datosReserva.habitacion.tipo} - ${this.datosReserva.habitacion.numero}`,
          precio: this.datosReserva.total + descuentoReserva,
          cantidad: 1,
          stock: 1,
          descuento: descuentoReserva,
          subtotal: this.datosReserva.total,
          estado: 'Activo'
        }];

        // Cargar ventas del cliente y agregarlas al comprobante (solo productos adicionales, no la habitación)
        const todasLasVentas = this.ventasService.obtenerVentas();
        const documentoCliente = this.datosReserva.cliente.nro_documento;

        console.log('📊 Buscando ventas del cliente con documento:', documentoCliente);
        console.log('📊 Total ventas en sistema:', todasLasVentas.length);
        console.log('📊 Todas las ventas:', todasLasVentas);

        // Filtrar ventas: solo incluir productos que NO sean de tipo 'habitacion'
        // y que coincidan con el cliente o la habitación
        const ventasCliente = todasLasVentas.filter(venta => {
          // Primero verificar si es venta de habitación (excluir estas)
          const ventaTipo = (venta as any).tipo;
          const esVentaHabitacion = ventaTipo === 'habitacion';

          console.log(`🔍 Venta: ${venta.productos}, tipo: ${ventaTipo}, esHabitacion: ${esVentaHabitacion}`);

          if (esVentaHabitacion) {
            return false; // Excluir ventas de habitación
          }

          // Excluir ventas que contengan "Habitación" en los productos
          const productos = venta.productos || [];
          const contieneHabitacion = productos.some((p: any) => {
            const nombreProducto = typeof p === 'string' ? p : (p.nombre || p.descripcion || '');
            return nombreProducto.toLowerCase().includes('habitación') || nombreProducto.toLowerCase().includes('habitacion');
          });

          if (contieneHabitacion) {
            console.log('🔍 Excluyendo venta que contiene "Habitación":', venta);
            return false;
          }

          // Manejar caso donde cliente es un objeto o string
          let nombreVenta = '';
          if (typeof venta.cliente === 'string') {
            nombreVenta = venta.cliente;
          } else if (venta.cliente && typeof venta.cliente === 'object') {
            nombreVenta = (venta.cliente as any).nombresApellidos || (venta.cliente as any).nombres_apellidos || '';
          }

          // Coincidir por reserva; ventas sin id_reserva usan nombre/habitación (legacy)
          const idReservaActual = this.datosReserva?.reserva?.id_reserva;
          const coincideReserva =
            venta.id_reserva != null &&
            idReservaActual != null &&
            Number(venta.id_reserva) === Number(idReservaActual);

          const coincideNombre = this.datosReserva?.cliente?.nombres_apellidos &&
            nombreVenta.includes(this.datosReserva.cliente.nombres_apellidos);
          const coincideHabitacion = venta.habitacion && this.datosReserva?.habitacion &&
            String(venta.habitacion) === String(this.datosReserva.habitacion.numero);

          return coincideReserva || (venta.id_reserva == null && (coincideNombre || coincideHabitacion));
        });

        console.log('📊 Ventas encontradas del cliente (solo productos adicionales):', ventasCliente);

        // Agrupar productos por nombre para evitar duplicados
        const productosAgrupados: { [key: string]: { total: number, cantidad: number } } = {};
        
        ventasCliente.forEach(venta => {
          // Preferir el detalle de items guardado (cantidad y precio reales)
          const items = (venta as any).items;

          if (Array.isArray(items) && items.length > 0) {
            items.forEach((item: any) => {
              const nombreProducto = item.nombre || 'Producto';
              const cantidadItem = Number(item.cantidad) || 1;
              const subtotalItem = Number(item.subtotal) || (Number(item.precio) || 0) * cantidadItem;

              if (!productosAgrupados[nombreProducto]) {
                productosAgrupados[nombreProducto] = { total: 0, cantidad: 0 };
              }
              productosAgrupados[nombreProducto].total += subtotalItem;
              productosAgrupados[nombreProducto].cantidad += cantidadItem;
            });
            return;
          }

          // Fallback para ventas antiguas que solo guardaron nombres
          const productos = venta.productos || [];
          const cantidadItems = productos.length;
          const precioUnitario = cantidadItems > 0 ? venta.total / cantidadItems : venta.total;
          
          productos.forEach((producto: any) => {
            const nombreProducto = typeof producto === 'string' ? producto : (producto.nombre || producto.descripcion || 'Producto');
            
            if (!productosAgrupados[nombreProducto]) {
              productosAgrupados[nombreProducto] = { total: 0, cantidad: 0 };
            }
            productosAgrupados[nombreProducto].total += precioUnitario;
            productosAgrupados[nombreProducto].cantidad += 1;
          });
        });

        // Agregar productos agrupados a la boleta
        Object.entries(productosAgrupados).forEach(([nombre, datos], index) => {
          const precioUnitario = datos.total / datos.cantidad;
          this.itemsBoleta.push({
            id: Date.now() + index,
            idBoleta: Date.now(),
            nombre: nombre,
            detalle: '',
            precio: precioUnitario,
            cantidad: datos.cantidad,
            stock: 1,
            descuento: 0,
            subtotal: datos.total,
            estado: 'Activo'
          });
        });

        // Recalcular total: hospedaje + productos
        const totalProductos = ventasCliente.reduce((sum, v) => sum + v.total, 0);
        const nuevoTotal = this.datosReserva.total + totalProductos;

        console.log('💰 datosReserva.total:', this.datosReserva.total);
        console.log('💰 totalProductos:', totalProductos);
        console.log('💰 nuevoTotal:', nuevoTotal);

        // Actualizar el total
        this.estadoPago.total = nuevoTotal;
        this.estadoPago.pagado = nuevoTotal;
        this.estadoPago.pendiente = 0;

        console.log('📊 Items del comprobante:', this.itemsBoleta);
        console.log('📊 estadoPago.total:', this.estadoPago.total);
        console.log('📊 totalBoleta getter:', this.totalBoleta);
      }
    }
  }
  mostrarDetallesCliente: boolean = false;

  // Productos de la boleta (los mismos del registro-consumo)
  productos: Producto[] = [
    { id: 1, nombre: 'Agua Life', detalle: '250 ML', precio: 3.0, cantidad: 0, stock: 30, subtotal: 0, estado: 'Activo', codigoBarras: '7501051234567' },
    { id: 2, nombre: 'Cigarrillos', detalle: '10 UNID', precio: 3.5, cantidad: 0, stock: 40, subtotal: 0, estado: 'Activo', codigoBarras: '7798123456789' },
    { id: 3, nombre: 'Shammpo GH', detalle: '200 ML', precio: 2.5, cantidad: 0, stock: 20, subtotal: 0, estado: 'Activo', codigoBarras: '7702030456789' },
    { id: 4, nombre: 'Refresco Pocmas', detalle: '350 ML', precio: 1.5, cantidad: 0, stock: 18, subtotal: 0, estado: 'Activo', codigoBarras: '7756078901234' }
  ];

  itemsBoleta: any[] = [];
  estadoPago = { pagado: 0, pendiente: 0, total: 0 };

  // Variables para el lector de código de barras
  codigoEscaneado: string = '';
  productoEncontrado: Producto | null = null;

  // Datos de la boleta
  serieBoleta = 'B001';
  numeroBoleta = '';
  fechaEmision = new Date().toISOString().split('T')[0];
  horaEmision = new Date().toTimeString().split(' ')[0].substring(0, 5);
  condicionPago = 'Contado';
  moneda = 'PEN';
  tipoCambio = 3.85;

  // Datos adicionales para factura
  trabajadorNombre = 'Ruth Melissa Cruzado Vasquez';
  metodoPago = 'Efectivo';
  estadoPagoFactura = 'PAGADO';

  generarNumeroBoleta(): void {
    const timestamp = Date.now();
    this.numeroBoleta = timestamp.toString().slice(-8);
  }

  buscarCliente(): void {
    if (this.documentoBusqueda.length >= 8) {
      this.clienteBoleta = {
        tipoDocumento: 'DNI',
        numeroDocumento: this.documentoBusqueda,
        nombresApellidos: 'Juan Pérez García',
        telefono: '987654321',
        email: 'juan.perez@email.com',
        direccion: 'Av. Principal 123',
        tipoHabitacion: 'Suite',
        numeroHabitacion: '201',
        fechaIngreso: '2024-01-15',
        fechaSalida: '2024-01-18',
        estado: 'Activo'
      };
      this.mostrarDetallesCliente = true;
    }
  }

  actualizarCantidad(producto: Producto, event: any): void {
    producto.cantidad = parseInt(event.target.value) || 0;
    producto.subtotal = producto.cantidad * producto.precio;
  }

  agregarABoleta(producto: Producto): void {
    if (producto.cantidad > 0) {
      const itemBoleta = {
        ...producto,
        idBoleta: Date.now()
      };
      this.itemsBoleta.push(itemBoleta);
      this.calcularTotales();
      
      // Resetear producto
      producto.cantidad = 0;
      producto.subtotal = 0;
    }
  }

  eliminarDeBoleta(item: any): void {
    this.itemsBoleta = this.itemsBoleta.filter(i => i.idBoleta !== item.idBoleta);
    this.calcularTotales();
  }

  calcularTotales(): void {
    this.estadoPago.total = this.itemsBoleta.reduce((sum, item) => sum + item.subtotal, 0);
    this.estadoPago.pagado = this.estadoPago.total;
    this.estadoPago.pendiente = 0;
  }

  actualizarPago(tipo: string, event: any): void {
    const monto = parseFloat(event.target.value) || 0;
    if (tipo === 'pagado') {
      this.estadoPago.pagado = monto;
      this.estadoPago.pendiente = this.estadoPago.total - monto;
    }
  }

  get gravada(): number {
    return this.estadoPago.total / 1.18;
  }

  get igv(): number {
    return this.estadoPago.total - this.gravada;
  }

  get totalBoleta(): number {
    return this.estadoPago.total;
  }

  get totalEnLetras(): string {
    // Simulación de conversión a letras
    return `SON ${this.totalBoleta.toFixed(2)} SOLES`;
  }

  imprimirBoleta(): void {
    // Si viene de una reserva, permitir imprimir aunque no haya productos
    if (this.itemsBoleta.length === 0 && !this.datosReserva) {
      this.mensajeFlotanteService.mostrarAdvertencia(
        'Debe agregar items a la boleta',
        'Boleta Vacía'
      );
      return;
    }
    
    // Si viene de reserva y no hay productos, agregar el servicio de habitación
    if (this.datosReserva && this.itemsBoleta.length === 0) {
      const itemHabitacion = {
        id: Date.now(),
        idBoleta: Date.now(),
        nombre: `Hospedaje - Habitación ${this.datosReserva.habitacion.tipo}`,
        detalle: `Habitación ${this.datosReserva.habitacion.numero}`,
        precio: this.datosReserva.habitacion.precio,
        cantidad: 1,
        descuento: 0,
        subtotal: this.datosReserva.total,
        stock: 1
      };
      this.itemsBoleta.push(itemHabitacion);
      this.calcularTotales();
    }
    
    // Generar contenido HTML para las 2 copias
    const boletaHTMLCliente = this.generarHTMLBoleta('CLIENTE');
    const boletaHTMLEmpresa = this.generarHTMLBoleta('EMPRESA');
    
    // Primera copia - PARA EL CLIENTE
    const printWindowCliente = window.open('', '_blank');
    if (!printWindowCliente) {
      this.mensajeFlotanteService.mostrarError(
        'No se pudo abrir la ventana de impresión. Por favor, permita las ventanas emergentes.',
        'Error de Impresión'
      );
      return;
    }
    
    // Escribir el contenido en la primera ventana
    printWindowCliente.document.write(boletaHTMLCliente);
    printWindowCliente.document.close();
    
    // Esperar a que se cargue el contenido y luego imprimir la primera copia
    printWindowCliente.onload = () => {
      setTimeout(() => {
        printWindowCliente.print();
        printWindowCliente.close();
        
        // Segunda copia - PARA LA EMPRESA
        setTimeout(() => {
          const printWindowEmpresa = window.open('', '_blank');
          if (printWindowEmpresa) {
            printWindowEmpresa.document.write(boletaHTMLEmpresa);
            printWindowEmpresa.document.close();
            printWindowEmpresa.onload = () => {
              setTimeout(() => {
                printWindowEmpresa.print();
                printWindowEmpresa.close();
              }, 500);
            };
          }
        }, 1000);
      }, 500);
    };
  }

  generarHTMLBoleta(tipoCopia: string = 'CLIENTE'): string {
    const ahora = new Date();
    const fecha = ahora.toISOString().split('T')[0];
    const hora = ahora.toTimeString().split(' ')[0].substring(0, 5);
    const codigoHash = this.generarCodigoHash();
    const copiaLabel = tipoCopia === 'CLIENTE' ? 'ORIGINAL' : 'DUPLICADO';

    const esFactura = this.tipoComprobanteActual === 'factura';
    const tituloDocumento = esFactura ? 'FACTURA ELECTRÓNICA' : 'BOLETA DE VENTA ELECTRÓNICA';
    const serieDocumento = esFactura ? 'F001' : 'B001';
    const tipoDocLabel = esFactura ? 'RUC' : 'DNI';

    let itemsHTML = '';
    this.itemsBoleta.forEach(item => {
      itemsHTML += `
        <tr>
          <td style="text-align: center; padding: 8px;">${item.cantidad}</td>
          <td style="padding: 8px;">${item.nombre} - ${item.detalle || ''}</td>
          <td style="text-align: right; padding: 8px;">S/. ${item.precio.toFixed(2)}</td>
          <td style="text-align: right; padding: 8px;">${(item.descuento || 0).toFixed(2)}</td>
          <td style="text-align: right; padding: 8px;">S/. ${item.subtotal.toFixed(2)}</td>
        </tr>
      `;
    });

    return `
      <!DOCTYPE html>
      <html>
      <head>
        <title>${tituloDocumento}</title>
        <style>
          body {
            font-family: Arial, sans-serif;
            font-size: 12px;
            margin: 0;
            padding: 20px;
          }
          .boleta {
            max-width: 700px;
            margin: 0 auto;
          }
          .header {
            text-align: center;
            margin-bottom: 20px;
            border-bottom: 1px solid #000;
            padding-bottom: 15px;
          }
          .nombre {
            font-size: 20px;
            font-weight: bold;
            margin-bottom: 5px;
          }
          .datos-empresa {
            font-size: 11px;
            line-height: 1.4;
          }
          .titulo {
            text-align: center;
            margin: 20px 0;
            border: 1px solid #000;
            padding: 10px;
            font-weight: bold;
            font-size: 14px;
          }
          .info {
            margin: 15px 0;
            padding: 10px;
            border: 1px solid #000;
          }
          .info-row {
            display: flex;
            justify-content: space-between;
            margin: 5px 0;
          }
          table {
            width: 100%;
            border-collapse: collapse;
            margin: 15px 0;
            border: 1px solid #000;
          }
          th {
            background: #000;
            color: #fff;
            padding: 8px;
            text-align: left;
            font-size: 11px;
          }
          td {
            padding: 8px;
            border: 1px solid #000;
            font-size: 11px;
          }
          .totales {
            margin: 15px 0;
            padding: 10px;
            border: 1px solid #000;
          }
          .total-row {
            display: flex;
            justify-content: space-between;
            margin: 5px 0;
          }
          .total-row.final {
            border-top: 1px solid #000;
            padding-top: 10px;
            margin-top: 10px;
            font-weight: bold;
            font-size: 14px;
          }
          .footer {
            margin-top: 20px;
            padding-top: 10px;
            border-top: 1px solid #000;
            text-align: center;
            font-size: 10px;
          }
          @media print {
            body { margin: 0; padding: 10px; }
          }
        </style>
      </head>
      <body>
        <div class="boleta">
          <div class="header">
            <div class="nombre">HOSPEDAJE LAY</div>
            <div class="datos-empresa">
              <p>RUC: 20609451522</p>
              <p>Jr. Francisco Pizarro 627, Trujillo</p>
              <p>Tel: 987654321</p>
            </div>
          </div>

          <div class="titulo">
            ${tituloDocumento}<br>
            <span style="font-size: 11px; font-weight: normal;">${copiaLabel}</span>
          </div>

          <div class="info">
            <div class="info-row">
              <span>N°: ${serieDocumento}-${this.numeroBoleta}</span>
              <span>Fecha: ${fecha}</span>
              <span>Hora: ${hora}</span>
            </div>
          </div>

          <div class="info">
            <strong>CLIENTE:</strong><br>
            Nombre: ${this.clienteBoleta?.nombresApellidos || '-'}<br>
            ${tipoDocLabel}: ${this.clienteBoleta?.numeroDocumento || '-'}<br>
            Tel: ${this.clienteBoleta?.telefono || '-'}
          </div>

          <table>
            <thead>
              <tr>
                <th>CANT</th>
                <th>DESCRIPCIÓN</th>
                <th>P. UNIT</th>
                <th>DESC</th>
                <th>IMPORTE</th>
              </tr>
            </thead>
            <tbody>
              ${itemsHTML}
            </tbody>
          </table>

          <div class="totales">
            <div class="total-row">
              <span>Op. Gravada:</span>
              <span>S/. ${this.gravada.toFixed(2)}</span>
            </div>
            <div class="total-row">
              <span>IGV (18%):</span>
              <span>S/. ${this.igv.toFixed(2)}</span>
            </div>
            <div class="total-row final">
              <span>TOTAL:</span>
              <span>S/. ${this.totalBoleta.toFixed(2)}</span>
            </div>
          </div>

          <div class="info">
            SON: ${this.totalEnLetras}
          </div>

          <div class="footer">
            <p>${esFactura ? 'Representación impresa de Factura Electrónica' : 'Representación impresa de Boleta Electrónica'}</p>
            <p>www.sunat.gob.pe</p>
            <p>Hash: ${codigoHash}</p>
          </div>
        </div>
      </body>
      </html>
    `;
  }

  generarCodigoHash(): string {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    let hash = '';
    for (let i = 0; i < 20; i++) {
      hash += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return hash;
  }

  finalizarBoleta(): void {
    if (this.itemsBoleta.length === 0 || !this.clienteBoleta) {
      this.mensajeFlotanteService.mostrarAdvertencia(
        'Complete todos los datos requeridos',
        'Datos Incompletos'
      );
      return;
    }
    
    // Crear objeto de boleta
    const boleta = {
      id_boleta: Date.now(),
      serie: this.serieBoleta,
      numero: this.numeroBoleta,
      cliente: this.clienteBoleta,
      items: this.itemsBoleta,
      total: this.totalBoleta,
      pago: this.estadoPago,
      fecha: this.fechaEmision,
      hora: this.horaEmision,
      empresa: this.empresa
    };
    
    // Guardar boleta en localStorage
    this.guardarBoletaEnLocalStorage(boleta);
    
    console.log('Boleta finalizada:', boleta);
    
    this.mensajeFlotanteService.mostrarInfo(
      'Boleta procesada correctamente',
      'Boleta Procesada'
    );
    this.resetearFormulario();
  }

  private guardarBoletaEnLocalStorage(boleta: any): void {
    try {
      const boletas = JSON.parse(localStorage.getItem('hoteleria_boletas') || '[]');
      boletas.push(boleta);
      localStorage.setItem('hoteleria_boletas', JSON.stringify(boletas));
      console.log('✅ Boleta guardada en localStorage:', boleta.id_boleta);
    } catch (error) {
      console.error('❌ Error al guardar boleta en localStorage:', error);
      this.mensajeFlotanteService.mostrarError(
        'No se pudo guardar la boleta en el almacenamiento local',
        'Error de Guardado'
      );
    }
  }

  resetearFormulario(): void {
    this.itemsBoleta = [];
    this.estadoPago = { pagado: 0, pendiente: 0, total: 0 };
    this.clienteBoleta = null;
    this.mostrarDetallesCliente = false;
    this.documentoBusqueda = '';
  }

  // Métodos para el lector de código de barras
  buscarProductoPorCodigo(): void {
    if (!this.codigoEscaneado.trim()) {
      return;
    }

    const producto = this.productos.find(p => p.codigoBarras === this.codigoEscaneado.trim());
    
    if (producto) {
      this.productoEncontrado = producto;
      this.agregarDirectamenteABoleta(producto);
      this.codigoEscaneado = '';
      
      this.mensajeFlotanteService.mostrarInfo(
        `Producto "${producto.nombre}" agregado a la boleta`,
        'Producto Agregado'
      );
    } else {
      this.mensajeFlotanteService.mostrarError(
        'Producto no encontrado. Verifique el código de barras.',
        'Error de Búsqueda'
      );
      this.codigoEscaneado = '';
    }
  }

  agregarDirectamenteABoleta(producto: Producto): void {
    if (producto.stock > 0) {
      const itemBoleta = {
        ...producto,
        cantidad: 1,
        subtotal: producto.precio,
        idBoleta: Date.now()
      };
      this.itemsBoleta.push(itemBoleta);
      this.calcularTotales();
      
      // Reducir stock del producto
      const productoIndex = this.productos.findIndex(p => p.id === producto.id);
      if (productoIndex > -1) {
        this.productos[productoIndex].stock--;
      }
    } else {
      this.mensajeFlotanteService.mostrarAdvertencia(
        `El producto "${producto.nombre}" no tiene stock disponible`,
        'Stock Agotado'
      );
    }
  }

  activarScanner(): void {
    // Por ahora, solo mostramos un mensaje
    // En el futuro, aquí se integraría con la API de cámara del dispositivo
    this.mensajeFlotanteService.mostrarInfo(
      'Función de escáner en desarrollo. Use el teclado para ingresar el código.',
      'Escáner'
    );
  }

  volver(): void {
    this.comprobanteService.limpiarDatos();

    // Si viene de una reserva, volver al detalle de la reserva usando el id_habitacion
    if (this.datosReserva && this.datosReserva.reserva && this.datosReserva.reserva.id_habitacion) {
      const idHabitacion = this.datosReserva.reserva.id_habitacion;
      this.router.navigate(['/habitaciones/detalle-reserva', idHabitacion]);
    } else if (this.datosReserva && this.datosReserva.habitacion && this.datosReserva.habitacion.id) {
      // Si no tiene ID de reserva, ir al detalle de la habitación
      const idHabitacion = this.datosReserva.habitacion.id;
      this.router.navigate(['/habitaciones/detalle', idHabitacion]);
    } else {
      // Si no viene de reserva, ir a habitaciones
      this.router.navigate(['/habitaciones']);
    }
  }
}

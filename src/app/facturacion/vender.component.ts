import { Component, HostListener, OnDestroy } from '@angular/core';
import { MensajeFlotanteService } from '../shared/mensaje-flotante/mensaje-flotante.service';
import { VentasService } from '../reportes/services/ventas.service';
import { ReservasService } from '../modules/reservas/services/reservas.service';
import { AuthService } from '../auth/auth.service';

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

interface ItemCarrito extends Producto {
  idCarrito: number;
}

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

@Component({
  selector: 'app-vender',
  standalone: false,
  templateUrl: './vender.component.html',
  styleUrl: './vender.component.css'
})
export class VenderComponent implements OnDestroy {
  currentUser = {
    name: 'Laly Melissa Ocas Vasquez'
  };

  constructor(
    private mensajeFlotanteService: MensajeFlotanteService,
    private ventasService: VentasService,
    private reservasService: ReservasService,
    private authService: AuthService
  ) {
    this.loadCurrentUser();
    this.cargarProductosDesdeRegistro();
    this.cargarListaClientes();
  }

  loadCurrentUser(): void {
    const user = this.authService.getCurrentUser();
    if (user && user.name) {
      this.currentUser.name = user.name;
    }
  }

  // Formulario de búsqueda de cliente
  documentoBusqueda: string = '';
  clienteEncontrado: Cliente | null = null;
  mostrarDetallesCliente: boolean = false;

  // Lista de clientes para el selector
  listaClientes: any[] = [];
  clienteSeleccionado: any = null;
  mostrarSelectorClientes: boolean = false;
  clienteTieneReserva: boolean = false;
  idReservaActiva: number | null = null;

  // Control de visibilidad de secciones
  mostrarProductosSection: boolean = false;
  mostrarPagoSection: boolean = false;

  // Productos disponibles para vender (se cargarán desde registro-consumo)
  productos: Producto[] = [];
  
  // Cargar lista de clientes para el selector
  cargarListaClientes(): void {
    try {
      const clientes = JSON.parse(localStorage.getItem('hoteleria_clientes') || '[]');
      this.listaClientes = clientes;
      console.log('✅ Clientes cargados:', this.listaClientes.length, 'clientes');
    } catch (error) {
      console.error('❌ Error al cargar clientes:', error);
    }
  }

  // Seleccionar cliente del dropdown
  seleccionarClienteDropdown(cliente: any): void {
    if (!cliente) return;
    
    this.clienteSeleccionado = cliente;
    this.documentoBusqueda = cliente.nro_documento;
    
    // Buscar reserva activa del cliente para obtener habitación
    this.reservasService.getReservas().subscribe({
      next: (reservas) => {
        const reservaActiva = reservas.find(r =>
          r.id_cliente === cliente.id_cliente &&
          (r.estado === 'Pagado' || r.estado === 'Pendiente')
        );

        const numeroHabitacion = reservaActiva ? this.obtenerNumeroHabitacion(reservaActiva.id_habitacion) : 'Sin habitación';
        this.idReservaActiva = reservaActiva ? Number(reservaActiva.id_reserva) : null;
        
        // Validar si el cliente tiene reserva activa
        if (!reservaActiva) {
          this.clienteTieneReserva = false;
          this.mensajeFlotanteService.mostrarAdvertencia(
            ' Este cliente no tiene una reserva activa. Solo se pueden vender productos a huéspedes con habitación ocupada.',
            'Cliente Sin Reserva'
          );
          this.clienteEncontrado = null;
          this.mostrarDetallesCliente = false;
          this.clienteSeleccionado = null;
          return;
        }

        this.clienteTieneReserva = true;

        // Mapear datos del cliente al formato que usa el componente
        this.clienteEncontrado = {
          tipoDocumento: cliente.tipo_documento,
          numeroDocumento: cliente.nro_documento,
          nombresApellidos: cliente.nombres_apellidos,
          telefono: cliente.telefono,
          email: cliente.email || '',
          direccion: cliente.direccion || '',
          tipoHabitacion: '',
          numeroHabitacion: numeroHabitacion,
          fechaIngreso: reservaActiva ? reservaActiva.fecha : '',
          fechaSalida: reservaActiva ? reservaActiva.fecha : '',
          estado: cliente.estado
        };
        this.mostrarDetallesCliente = true;
        console.log('✅ Cliente seleccionado del dropdown:', this.clienteEncontrado.nombresApellidos);
        console.log('🏠 Habitación:', numeroHabitacion);
      },
      error: (err) => {
        console.error('❌ Error al buscar reserva:', err);
        this.clienteTieneReserva = false;
        this.mensajeFlotanteService.mostrarError(
          'Error al verificar la reserva del cliente',
          'Error de Sistema'
        );
        this.clienteEncontrado = null;
        this.mostrarDetallesCliente = false;
        this.clienteSeleccionado = null;
      }
    });
  }

  // Cargar productos desde el registro de consumo
  cargarProductosDesdeRegistro(): void {
    try {
      // Intentar cargar desde localStorage o usar datos de ejemplo
      const productosGuardados = localStorage.getItem('hoteleria_productos');
      
      if (productosGuardados) {
        this.productos = JSON.parse(productosGuardados).map((producto: Producto) => ({
          ...producto,
          cantidad: 0,
          stock: typeof producto.stock === 'number'
            ? producto.stock
            : (typeof producto.cantidad === 'number' ? producto.cantidad : 0),
          subtotal: 0
        }));
      } else {
        // Usar datos de ejemplo si no hay nada guardado (solo los 4 productos del registro)
        this.productos = [
          { id: 1, nombre: 'Agua Life', detalle: '250 ML', precio: 3.0, cantidad: 0, stock: 30, subtotal: 0, estado: 'Activo', codigoBarras: '7501051234567' },
          { id: 2, nombre: 'Cigarrillos', detalle: '10 UNID', precio: 3.5, cantidad: 0, stock: 40, subtotal: 0, estado: 'Activo', codigoBarras: '7798123456789' },
          { id: 3, nombre: 'Shammpo GH', detalle: '200 ML', precio: 2.5, cantidad: 0, stock: 20, subtotal: 0, estado: 'Activo', codigoBarras: '7702030456789' },
          { id: 4, nombre: 'Refresco Pocmas', detalle: '350 ML', precio: 1.5, cantidad: 0, stock: 18, subtotal: 0, estado: 'Activo', codigoBarras: '7756078901234' }
        ];
      }
      console.log('✅ Productos cargados:', this.productos.length, 'productos');
    } catch (error) {
      console.error('❌ Error al cargar productos:', error);
      this.mensajeFlotanteService.mostrarError(
        'No se pudieron cargar los productos',
        'Error de Carga'
      );
    }
  }
  
  // Obtener productos con stock disponible
  get productosConStock(): Producto[] {
    return this.productos.filter(producto => producto.stock > 0 && producto.estado === 'Activo');
  }

  // Productos agregados al carrito
  carrito: ItemCarrito[] = [];
  totalVenta = 0;

  // Variables para el lector de código de barras
  codigoEscaneado: string = '';
  productoEncontrado: Producto | null = null;

  // Variables para el selector rápido de productos
  productoSeleccionadoSelector: Producto | null = null;
  cantidadSelector: number = 1;
  
  // Variables para detectar escaneo por teclado
  bufferEscaneo: string = '';
  tiempoUltimaTecla: number = 0;
  escaneoActivo: boolean = false;


  buscarCliente(): void {
    if (this.documentoBusqueda.length >= 8) {
      try {
        // Obtener clientes del localStorage
        const clientes = JSON.parse(localStorage.getItem('hoteleria_clientes') || '[]');
        
        // Buscar cliente por DNI
        const cliente = clientes.find((c: any) => 
          c.nro_documento === this.documentoBusqueda
        );
        
        if (cliente) {
          this.clienteSeleccionado = cliente;
          // Buscar reserva activa del cliente para obtener habitación
          this.reservasService.getReservas().subscribe({
            next: (reservas) => {
              const reservaActiva = reservas.find(r =>
                r.id_cliente === cliente.id_cliente &&
                (r.estado === 'Pagado' || r.estado === 'Pendiente')
              );

              const numeroHabitacion = reservaActiva ? this.obtenerNumeroHabitacion(reservaActiva.id_habitacion) : 'Sin habitación';
              this.idReservaActiva = reservaActiva ? Number(reservaActiva.id_reserva) : null;

              // Mapear datos del cliente al formato que usa el componente
              this.clienteEncontrado = {
                tipoDocumento: cliente.tipo_documento,
                numeroDocumento: cliente.nro_documento,
                nombresApellidos: cliente.nombres_apellidos,
                telefono: cliente.telefono,
                email: cliente.email || '',
                direccion: cliente.direccion || '',
                tipoHabitacion: '',
                numeroHabitacion: numeroHabitacion,
                fechaIngreso: reservaActiva ? reservaActiva.fecha : '',
                fechaSalida: reservaActiva ? reservaActiva.fecha : '',
                estado: cliente.estado
              };
              this.mostrarDetallesCliente = true;
              console.log('✅ Cliente encontrado:', this.clienteEncontrado.nombresApellidos);
              console.log('🏠 Habitación:', numeroHabitacion);
            },
            error: (err) => {
              console.error('❌ Error al buscar reserva:', err);
              this.idReservaActiva = null;
              // Si hay error al buscar reserva, usar datos del cliente sin habitación
              this.clienteEncontrado = {
                tipoDocumento: cliente.tipo_documento,
                numeroDocumento: cliente.nro_documento,
                nombresApellidos: cliente.nombres_apellidos,
                telefono: cliente.telefono,
                email: cliente.email || '',
                direccion: cliente.direccion || '',
                tipoHabitacion: '',
                numeroHabitacion: 'Sin habitación',
                fechaIngreso: '',
                fechaSalida: '',
                estado: cliente.estado
              };
              this.mostrarDetallesCliente = true;
              console.log('✅ Cliente encontrado (sin reserva):', this.clienteEncontrado.nombresApellidos);
            }
          });
        } else {
          this.mensajeFlotanteService.mostrarAdvertencia(
            'No se encontró un cliente con ese DNI',
            'Cliente No Encontrado'
          );
          this.clienteEncontrado = null;
          this.mostrarDetallesCliente = false;
          this.idReservaActiva = null;
        }
      } catch (error) {
        console.error('❌ Error al buscar cliente:', error);
        this.mensajeFlotanteService.mostrarError(
          'Error al buscar cliente en el sistema',
          'Error de Búsqueda'
        );
      }
    } else {
      this.mensajeFlotanteService.mostrarAdvertencia(
        'Ingrese un DNI válido (mínimo 8 dígitos)',
        'DNI Inválido'
      );
    }
  }

  actualizarCantidad(producto: Producto, event: any): void {
    let nuevaCantidad = parseInt(event.target.value) || 0;
    
    // Validar que no exceda el stock disponible
    if (nuevaCantidad > producto.stock) {
      nuevaCantidad = producto.stock;
      this.mensajeFlotanteService.mostrarAdvertencia(
        `No puede solicitar más de ${producto.stock} unidades de este producto`,
        'Stock Insuficiente'
      );
    }
    
    producto.cantidad = nuevaCantidad;
    producto.subtotal = producto.cantidad * producto.precio;
  }

  agregarAlCarrito(producto: Producto): void {
    if (producto.cantidad <= 0) {
      this.mensajeFlotanteService.mostrarAdvertencia(
        'Debe especificar una cantidad válida',
        'Cantidad Inválida'
      );
      return;
    }
    
    if (producto.cantidad > producto.stock) {
      this.mensajeFlotanteService.mostrarAdvertencia(
        `Stock insuficiente. Solo hay ${producto.stock} unidades disponibles`,
        'Stock Insuficiente'
      );
      return;
    }
    
    const itemCarrito: ItemCarrito = {
      ...producto,
      idCarrito: Date.now()
    };
    this.carrito.push(itemCarrito);
    
    // Reducir el stock disponible
    const productoOriginal = this.productos.find(p => p.id === producto.id);
    if (productoOriginal) {
      productoOriginal.stock -= producto.cantidad;
      this.persistirProductos();
    }
    
    this.calcularTotal();
    
    // Resetear producto
    producto.cantidad = 0;
    producto.subtotal = 0;
    
    this.mensajeFlotanteService.mostrarInfo(
      `Producto agregado correctamente. Stock actualizado: ${productoOriginal?.stock || 0}`,
      'Producto Agregado'
    );
  }

  calcularTotal(): void {
    this.totalVenta = this.carrito.reduce((sum, item) => sum + item.subtotal, 0);
  }

  eliminarDelCarrito(item: ItemCarrito): void {
    // Devolver el stock al eliminar
    const productoOriginal = this.productos.find(p => p.id === item.id);
    if (productoOriginal) {
      productoOriginal.stock += item.cantidad;
      this.persistirProductos();
    }
    
    this.carrito = this.carrito.filter(i => i.idCarrito !== item.idCarrito);
    this.calcularTotal();
    
    this.mensajeFlotanteService.mostrarInfo(
      `Producto eliminado. Stock restaurado: ${productoOriginal?.stock || 0}`,
      'Producto Eliminado'
    );
  }

  finalizarVenta(): void {
    console.log('🛒 Iniciando finalizarVenta()');
    console.log('🛒 Carrito:', this.carrito);
    console.log('🛒 Cliente encontrado:', this.clienteEncontrado);

    if (this.carrito.length === 0) {
      this.mensajeFlotanteService.mostrarAdvertencia(
        'Debe agregar productos al carrito',
        'Carrito Vacío'
      );
      return;
    }

    if (!this.idReservaActiva) {
      this.mensajeFlotanteService.mostrarAdvertencia(
        'El cliente no tiene una reserva activa. No se puede registrar la compra de productos.',
        'Reserva Requerida'
      );
      return;
    }

    // Crear objeto de venta
    const venta = {
      id_venta: Date.now(),
      id_reserva: this.idReservaActiva,
      cliente: this.clienteEncontrado,
      productos: this.carrito,
      total: this.totalVenta,
      fecha: new Date().toISOString(),
      tipo: 'productos'
    };

    console.log('🛒 Venta creada:', venta);

    // Guardar venta en el servicio de reportes (almacenamiento central)
    const hoy = new Date();
    const year = hoy.getFullYear();
    const month = String(hoy.getMonth() + 1).padStart(2, '0');
    const day = String(hoy.getDate()).padStart(2, '0');
    const fechaLocal = `${year}-${month}-${day}`;

    const ventaParaReporte = {
      id: venta.id_venta,
      id_reserva: this.idReservaActiva || undefined,
      tipo: 'productos',
      cliente: this.clienteEncontrado?.nombresApellidos || 'Cliente',
      habitacion: this.clienteEncontrado?.numeroHabitacion || 'Sin habitación',
      productos: this.carrito.map(p => p.nombre),
      items: this.carrito.map(p => ({
        nombre: p.nombre,
        cantidad: p.cantidad,
        precio: p.precio,
        subtotal: p.subtotal
      })),
      total: this.totalVenta,
      fecha: fechaLocal,
      estado: 'pendiente' as 'pendiente',
      idCliente: this.clienteSeleccionado?.id_cliente || null
    };

    console.log('📊 Guardando venta en reportes:', ventaParaReporte);
    console.log('📊 Número de habitación guardado:', this.clienteEncontrado?.numeroHabitacion);
    console.log('📊 Tipo de número de habitación:', typeof this.clienteEncontrado?.numeroHabitacion);
    this.ventasService.agregarVenta(ventaParaReporte);

    console.log('Venta finalizada:', venta);

    this.mensajeFlotanteService.mostrarInfo(
      'Venta procesada correctamente. Puede seguir agregando productos para este cliente.',
      'Venta Exitosa'
    );

    // Solo resetear el carrito, mantener el cliente para seguir comprando
    this.carrito = [];
    this.totalVenta = 0;
  }

  // Obtener el número real de la habitación a partir de su ID
  private obtenerNumeroHabitacion(idHabitacion: number): string {
    try {
      const habitaciones = JSON.parse(localStorage.getItem('hoteleria_habitaciones') || '[]');
      const habitacion = habitaciones.find((h: any) => Number(h.id_habitacion) === Number(idHabitacion));
      return habitacion?.numero ? String(habitacion.numero) : String(idHabitacion);
    } catch {
      return String(idHabitacion);
    }
  }

  private persistirProductos(): void {
    const productosParaRegistro = this.productos.map(producto => ({
      ...producto,
      cantidad: producto.stock,
      stock: producto.stock,
      subtotal: 0
    }));
    localStorage.setItem('hoteleria_productos', JSON.stringify(productosParaRegistro));
  }

  // Métodos para controlar la visibilidad de secciones
  mostrarComprarProductos(): void {
    this.mostrarProductosSection = true;
    this.mostrarPagoSection = false;
  }

  mostrarPagarServicio(): void {
    this.mostrarProductosSection = false;
    this.mostrarPagoSection = true;
    // Calcular total del servicio (habitación)
    this.calcularTotalServicio();
  }

  calcularTotalServicio(): void {
    // Lógica para calcular el costo de la habitación/servicio
    this.totalVenta = 150.00; // Ejemplo: $150 por noche
  }

  // Métodos para el lector de código de barras
  buscarProductoPorCodigo(): void {
    if (!this.codigoEscaneado.trim()) {
      return;
    }

    // VALIDACIÓN: Primero debe buscar cliente
    if (!this.clienteEncontrado) {
      this.mensajeFlotanteService.mostrarAdvertencia(
        '⚠️ Primero debe buscar un cliente antes de escanear productos',
        'Cliente Requerido'
      );
      return;
    }

    const producto = this.productos.find(p => p.codigoBarras === this.codigoEscaneado.trim());
    
    if (producto) {
      this.productoEncontrado = producto;
      this.agregarDirectamenteAlCarrito(producto);
      this.codigoEscaneado = '';
      
      this.mensajeFlotanteService.mostrarInfo(
        `✅ Producto "${producto.nombre}" agregado para ${this.clienteEncontrado.nombresApellidos}`,
        'Producto Asociado al Cliente'
      );
    } else {
      this.mensajeFlotanteService.mostrarError(
        '❌ Producto no encontrado. Verifique el código de barras.',
        'Error de Búsqueda'
      );
      this.codigoEscaneado = '';
    }
  }

  // Selector rápido de productos (alternativa al lector de barras)
  seleccionarProductoDropdown(producto: Producto | null): void {
    if (!producto) {
      this.productoEncontrado = null;
      return;
    }

    if (!this.clienteEncontrado) {
      this.mensajeFlotanteService.mostrarAdvertencia(
        '⚠️ Primero debe buscar un cliente antes de seleccionar productos',
        'Cliente Requerido'
      );
      this.productoSeleccionadoSelector = null;
      return;
    }

    this.productoEncontrado = producto;
    this.cantidadSelector = 1;
  }

  agregarProductoSeleccionado(): void {
    const producto = this.productoEncontrado;
    if (!producto) return;

    const cantidad = Math.floor(Number(this.cantidadSelector));

    if (!cantidad || cantidad <= 0) {
      this.mensajeFlotanteService.mostrarAdvertencia(
        'Debe especificar una cantidad válida',
        'Cantidad Inválida'
      );
      return;
    }

    if (cantidad > producto.stock) {
      this.mensajeFlotanteService.mostrarAdvertencia(
        `Stock insuficiente. Solo hay ${producto.stock} unidades disponibles`,
        'Stock Insuficiente'
      );
      return;
    }

    // agregarAlCarrito descuenta el stock y persiste los productos
    producto.cantidad = cantidad;
    producto.subtotal = cantidad * producto.precio;
    this.agregarAlCarrito(producto);

    this.mensajeFlotanteService.mostrarInfo(
      `✅ ${cantidad} x "${producto.nombre}" agregado para ${this.clienteEncontrado?.nombresApellidos}`,
      'Producto Agregado'
    );

    this.cancelarSeleccionProducto();
  }

  cancelarSeleccionProducto(): void {
    this.productoEncontrado = null;
    this.productoSeleccionadoSelector = null;
    this.cantidadSelector = 1;
  }

  agregarDirectamenteAlCarrito(producto: Producto): void {
    if (producto.stock > 0) {
      // Agregar cantidad por defecto de 1
      producto.cantidad = 1;
      producto.subtotal = producto.precio;
      
      this.agregarAlCarrito(producto);
      
      // Limpiar búsqueda
      this.codigoEscaneado = '';
      this.productoEncontrado = null;
    } else {
      this.mensajeFlotanteService.mostrarAdvertencia(
        `El producto "${producto.nombre}" no tiene stock disponible`,
        'Stock Agotado'
      );
    }
  }

  cambiarCliente(): void {
    // Si se cambia de cliente, devolver al inventario los productos del carrito actual
    for (const item of this.carrito) {
      const productoOriginal = this.productos.find(p => p.id === item.id);
      if (productoOriginal) {
        productoOriginal.stock += item.cantidad;
      }
    }
    this.persistirProductos();

    // Limpiar cliente actual
    this.clienteEncontrado = null;
    this.mostrarDetallesCliente = false;
    this.documentoBusqueda = '';
    this.clienteSeleccionado = null;
    this.idReservaActiva = null;
    this.codigoEscaneado = '';
    this.productoEncontrado = null;
    
    // Limpiar carrito también
    this.carrito = [];
    this.totalVenta = 0;
    
    this.mensajeFlotanteService.mostrarInfo(
      'Cliente cambiado. Puede buscar un nuevo cliente.',
      'Cliente Cambiado'
    );
  }

  // Listener para detectar escaneo de código de barras por teclado
  @HostListener('window:keydown', ['$event'])
  handleKeyDown(event: KeyboardEvent): void {
    const ahora = Date.now();
    
    // Si pasa mucho tiempo entre teclas, limpiar el buffer (no es escaneo)
    if (ahora - this.tiempoUltimaTecla > 100) {
      this.bufferEscaneo = '';
    }
    
    this.tiempoUltimaTecla = ahora;
    
    // Si es Enter, procesar el código escaneado
    if (event.key === 'Enter' && this.bufferEscaneo.length > 0) {
      event.preventDefault();
      this.procesarCodigoEscaneado(this.bufferEscaneo);
      this.bufferEscaneo = '';
      return;
    }
    
    // Ignorar teclas especiales, solo capturar caracteres
    if (event.key.length === 1 && !event.ctrlKey && !event.altKey && !event.metaKey) {
      this.bufferEscaneo += event.key;
    }
  }

  procesarCodigoEscaneado(codigo: string): void {
    console.log('📷 Código escaneado:', codigo);
    
    // Verificar si es un código de barras de producto
    const producto = this.productos.find(p => p.codigoBarras === codigo);
    
    if (producto) {
      console.log('📷 Producto encontrado:', producto.nombre);
      
      // Si no hay cliente, mostrar advertencia
      if (!this.clienteEncontrado) {
        this.mensajeFlotanteService.mostrarAdvertencia(
          '⚠️ Primero debe buscar y seleccionar un cliente antes de escanear productos',
          'Cliente Requerido'
        );
        return;
      }
      
      this.agregarDirectamenteAlCarrito(producto);
      this.mensajeFlotanteService.mostrarInfo(
        `✅ Producto "${producto.nombre}" agregado para ${this.clienteEncontrado.nombresApellidos}`,
        'Producto Escaneado'
      );
    } else {
      this.mensajeFlotanteService.mostrarError(
        `❌ Código de producto no encontrado: ${codigo}. Verifique que el producto exista en el inventario.`,
        'Producto No Encontrado'
      );
    }
  }

  ngOnDestroy(): void {
    // Limpieza si es necesaria
    console.log('Componente destruido');
  }
}

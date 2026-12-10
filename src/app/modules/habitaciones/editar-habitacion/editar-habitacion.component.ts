import { Component, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { Router, ActivatedRoute } from '@angular/router';
import { MensajeFlotanteService } from '../../../shared/mensaje-flotante/mensaje-flotante.service';
import { HabitacionesService } from '../services/habitaciones.service';

export interface Habitacion {
  id: number;
  numero: string;
  tipo: string;
  precio: number;
  estado: 'disponible' | 'ocupada' | 'reservada' | 'mantenimiento';
  capacidad?: number;
  descripcion?: string;
  piso?: number;
}

@Component({
  selector: 'app-editar-habitacion',
  standalone: false,
  templateUrl: './editar-habitacion.component.html',
  styleUrl: './editar-habitacion.component.css'
})
export class EditarHabitacionComponent implements OnInit {
  habitacionForm: FormGroup;
  cargando: boolean = false;
  habitacionId: number | null = null;
  habitacionActual: Habitacion | null = null;

  constructor(
    private fb: FormBuilder,
    private router: Router,
    private route: ActivatedRoute,
    private mensajeFlotanteService: MensajeFlotanteService,
    private habitacionesService: HabitacionesService
  ) {
    this.habitacionForm = this.fb.group({
      numero: ['', [Validators.required, Validators.pattern(/^[0-9]+$/)]],
      tipo: ['', Validators.required],
      piso: ['', Validators.required],
      capacidad: [2, [Validators.required, Validators.min(1), Validators.max(10)]],
      precio: [0, [Validators.required, Validators.min(0.01)]],
      estado: ['disponible', Validators.required],
      descripcion: ['']
    });
  }

  ngOnInit(): void {
    // Obtener el ID de la habitación de la ruta
    this.route.paramMap.subscribe(params => {
      const id = params.get('id');
      if (id) {
        this.habitacionId = Number(id);
        this.cargarHabitacion();
      }
    });
  }

  cargarHabitacion(): void {
    this.habitacionesService.getHabitacionPorId(this.habitacionId!).subscribe({
      next: (habitacion) => {
        // Convertir al formato del formulario
        const estadoFormateado = habitacion.estado.toLowerCase() as 'disponible' | 'ocupada' | 'reservada' | 'mantenimiento';

        const habitacionFormateada = {
          id: habitacion.id_habitacion,
          numero: habitacion.numero,
          tipo: habitacion.tipo_habitacion,
          precio: habitacion.precio,
          estado: estadoFormateado,
          capacidad: habitacion.capacidad || 2,
          piso: habitacion.piso || 1,
          descripcion: habitacion.descripcion
        };

        this.habitacionActual = habitacionFormateada;
        this.habitacionForm.patchValue(habitacionFormateada);
      },
      error: (error) => {
        this.mensajeFlotanteService.mostrarError(
          'Habitación no encontrada en el sistema',
          'Error de Búsqueda'
        );
        this.router.navigate(['/habitaciones']);
      }
    });
  }

  actualizarHabitacion(): void {
    if (this.habitacionForm.invalid) {
      this.habitacionForm.markAllAsTouched();
      return;
    }

    this.cargando = true;

    // Mapear el tipo del formulario al tipo del servicio
    const tipoHabitacion: 'Individual' | 'Doble' = this.habitacionForm.value.tipo === 'Individual' ? 'Individual' : 'Doble';

    const datosActualizados = {
      tipo_habitacion: tipoHabitacion,
      precio: this.habitacionForm.value.precio,
      estado: this.habitacionForm.value.estado.charAt(0).toUpperCase() + this.habitacionForm.value.estado.slice(1),
      capacidad: this.habitacionForm.value.capacidad,
      piso: Number(this.habitacionForm.value.piso),
      descripcion: this.habitacionForm.value.descripcion
    };

    this.habitacionesService.actualizarHabitacion(this.habitacionId!, datosActualizados).subscribe({
      next: (habitacionActualizada) => {
        this.mensajeFlotanteService.mostrarInfo(
          '¡Habitación actualizada exitosamente!',
          'Actualización Completada'
        );
        this.cargando = false;
        this.router.navigate(['/habitaciones']);
      },
      error: (error) => {
        this.mensajeFlotanteService.mostrarError(
          error.message || 'Error al actualizar la habitación',
          'Error'
        );
        this.cargando = false;
      }
    });
  }

  volver(): void {
    this.router.navigate(['/habitaciones']);
  }

  // Getters para validaciones
  get numero() { return this.habitacionForm.get('numero'); }
  get tipo() { return this.habitacionForm.get('tipo'); }
  get piso() { return this.habitacionForm.get('piso'); }
  get capacidad() { return this.habitacionForm.get('capacidad'); }
  get precio() { return this.habitacionForm.get('precio'); }
  get estado() { return this.habitacionForm.get('estado'); }
  get descripcion() { return this.habitacionForm.get('descripcion'); }
}

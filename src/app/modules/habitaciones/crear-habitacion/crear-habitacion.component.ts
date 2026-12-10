import { Component, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { Router } from '@angular/router';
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
  selector: 'app-crear-habitacion',
  standalone: false,
  templateUrl: './crear-habitacion.component.html',
  styleUrl: './crear-habitacion.component.css'
})
export class CrearHabitacionComponent implements OnInit {
  habitacionForm: FormGroup;
  cargando: boolean = false;

  constructor(
    private fb: FormBuilder,
    private router: Router,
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
    // Inicialización si es necesaria
  }

  guardarHabitacion(): void {
    if (this.habitacionForm.invalid) {
      this.habitacionForm.markAllAsTouched();
      return;
    }

    this.cargando = true;

    // Mapear el tipo del formulario al tipo del servicio
    const tipoHabitacion: 'Individual' | 'Doble' = this.habitacionForm.value.tipo === 'Individual' ? 'Individual' : 'Doble';

    const habitacionData = {
      numero: this.habitacionForm.value.numero,
      tipo_habitacion: tipoHabitacion,
      descripcion: this.habitacionForm.value.descripcion,
      precio: this.habitacionForm.value.precio,
      estado: this.habitacionForm.value.estado.charAt(0).toUpperCase() + this.habitacionForm.value.estado.slice(1),
      piso: Number(this.habitacionForm.value.piso)
    };

    this.habitacionesService.crearHabitacion(habitacionData).subscribe({
      next: (habitacionCreada) => {
        console.log('Nueva habitación creada:', habitacionCreada);
        this.mensajeFlotanteService.mostrarInfo(
          '¡Habitación creada exitosamente!',
          'Creación Completada'
        );
        this.cargando = false;
        this.router.navigate(['/habitaciones']);
      },
      error: (error) => {
        console.error('Error al crear habitación:', error);
        this.mensajeFlotanteService.mostrarError(
          error.message || 'Error al crear la habitación',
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

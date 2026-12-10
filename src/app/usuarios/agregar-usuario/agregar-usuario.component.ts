import { Component, EventEmitter, Input, Output, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { User } from '../models/user.model';
import { ConsultaDniService } from '../../clientes/services/consulta-dni.service';

@Component({
  selector: 'app-agregar-usuario',
  standalone: false,
  templateUrl: './agregar-usuario.component.html',
  styleUrl: './agregar-usuario.component.css'
})
export class AgregarUsuarioComponent implements OnInit {
  
  @Input() isVisible: boolean = false;
  @Output() closeModalEvent = new EventEmitter<void>();
  @Output() usuarioGuardado = new EventEmitter<User>();

  usuarioForm!: FormGroup;
  submitted: boolean = false;
  isLoading: boolean = false;
  isLoadingDni: boolean = false;

  constructor(private fb: FormBuilder, private consultaDniService: ConsultaDniService) {}

  ngOnInit(): void {
    console.log('AgregarUsuarioComponent inicializado, isVisible:', this.isVisible);
    this.initializeForm();
  }

  ngOnChanges(): void {
    console.log('Cambios en AgregarUsuarioComponent, isVisible:', this.isVisible);
  }

  private initializeForm(): void {
    this.usuarioForm = this.fb.group({
      nombre_usuario: ['', [Validators.required]],
      password: ['', [Validators.required, Validators.minLength(6)]],
      dni: ['', [Validators.pattern('^[0-9]{8}$')]],
      nombres: [''],
      apellidos: [''],
      email: ['', [Validators.required, Validators.email]],
      rol: ['', [Validators.required]],
      estado: ['Activo', [Validators.required]]
    });
  }

  get f() {
    return this.usuarioForm.controls;
  }

  consultarDni(): void {
    const dni = this.usuarioForm.get('dni')?.value;

    if (!dni || dni.length !== 8) {
      return;
    }

    this.isLoadingDni = true;

    this.consultaDniService.consultarDNI(dni).subscribe({
      next: (datos) => {
        if (datos.error) {
          console.log('DNI no encontrado');
        } else {
          // Autocompletar el formulario con los datos del DNI
          this.usuarioForm.patchValue({
            nombres: datos.nombres,
            apellidos: `${datos.apellido_paterno} ${datos.apellido_materno}`
          });
        }
        this.isLoadingDni = false;
      },
      error: (err) => {
        console.error('Error al consultar DNI:', err);
        this.isLoadingDni = false;
      }
    });
  }

  onSubmit(): void {
    this.submitted = true;

    if (this.usuarioForm.invalid) {
      return;
    }

    this.isLoading = true;

    // Simular guardado
    setTimeout(() => {
      const nuevoUsuario: User = {
        id: Date.now(), // ID temporal
        dni: this.usuarioForm.value.dni,
        name: this.usuarioForm.value.nombre_usuario,
        nombres: this.usuarioForm.value.nombres,
        apellidos: this.usuarioForm.value.apellidos,
        email: this.usuarioForm.value.email,
        password: this.usuarioForm.value.password,
        role: this.usuarioForm.value.rol,
        status: this.usuarioForm.value.estado
      };

      this.usuarioGuardado.emit(nuevoUsuario);
      this.isLoading = false;
      this.closeModal();
      this.resetForm();
    }, 1500);
  }

  closeModal(): void {
    this.isVisible = false;
    this.closeModalEvent.emit();
    this.resetForm();
  }

  onOverlayClick(event: MouseEvent): void {
    // Cerrar modal solo si se hace clic en el overlay, no en el contenido
    if (event.target === event.currentTarget) {
      this.closeModal();
    }
  }

  private resetForm(): void {
    this.submitted = false;
    this.usuarioForm.reset({
      nombre_usuario: '',
      password: '',
      dni: '',
      nombres: '',
      apellidos: '',
      email: '',
      rol: '',
      estado: 'Activo'
    });
  }
}

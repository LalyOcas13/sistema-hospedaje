import { Component, EventEmitter, Input, Output, OnInit, OnChanges } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { User } from '../models/user.model';

@Component({
  selector: 'app-editar-usuario',
  standalone: false,
  templateUrl: './editar-usuario.component.html',
  styleUrl: './editar-usuario.component.css'
})
export class EditarUsuarioComponent implements OnInit, OnChanges {
  
  @Input() isVisible: boolean = false;
  private _usuario: User | null = null;
  @Input() set usuario(value: User | null) {
    this._usuario = value;
    console.log('=== Setter usuario llamado ===');
    console.log('Usuario recibido en setter:', JSON.stringify(value, null, 2));
    console.log('Formulario existe:', !!this.usuarioForm);
    if (value && this.usuarioForm) {
      this.cargarDatosUsuario();
    }
  }
  get usuario(): User | null {
    return this._usuario;
  }
  @Output() closeModalEvent = new EventEmitter<void>();
  @Output() usuarioActualizado = new EventEmitter<User>();

  usuarioForm!: FormGroup;
  submitted: boolean = false;
  isLoading: boolean = false;

  constructor(private fb: FormBuilder) {}

  ngOnInit(): void {
    console.log('EditarUsuarioComponent inicializado');
    this.initializeForm();
    // Cargar datos si el usuario ya está disponible
    if (this._usuario) {
      this.cargarDatosUsuario();
    }
  }

  ngOnChanges(): void {
    console.log('=== ngOnChanges llamado ===');
    console.log('Usuario recibido:', JSON.stringify(this.usuario, null, 2));
    console.log('isVisible:', this.isVisible);
    if (this.usuario && this.usuarioForm) {
      this.cargarDatosUsuario();
    }
  }

  private initializeForm(): void {
    this.usuarioForm = this.fb.group({
      dni: [''],
      name: ['', [Validators.required]],
      nombres: [''],
      apellidos: [''],
      email: ['', [Validators.required, Validators.email]],
      password: ['', [Validators.minLength(6)]],
      role: ['', [Validators.required]],
      status: ['Activo', [Validators.required]]
    });
  }

  private cargarDatosUsuario(): void {
    console.log('cargarDatosUsuario llamado con usuario:', this.usuario);
    if (this.usuario) {
      console.log('Datos a cargar:', {
        dni: this.usuario.dni,
        name: this.usuario.name,
        nombres: this.usuario.nombres,
        apellidos: this.usuario.apellidos,
        email: this.usuario.email,
        role: this.usuario.role,
        status: this.usuario.status
      });
      // Reiniciar el formulario antes de cargar datos
      this.usuarioForm.reset();
      this.usuarioForm.patchValue({
        dni: this.usuario.dni || '',
        name: this.usuario.name,
        nombres: this.usuario.nombres || '',
        apellidos: this.usuario.apellidos || '',
        email: this.usuario.email,
        password: '', // No mostrar la contraseña actual por seguridad
        role: this.usuario.role,
        status: this.usuario.status
      });
      console.log('Formulario después de patchValue:', this.usuarioForm.value);
    }
  }

  get f() {
    return this.usuarioForm.controls;
  }

  onSubmit(): void {
    this.submitted = true;

    if (this.usuarioForm.invalid) {
      return;
    }

    this.isLoading = true;

    // Simular actualización
    setTimeout(() => {
      const usuarioActualizado: User = {
        id: this.usuario!.id,
        ...this.usuarioForm.value
      };

      this.usuarioActualizado.emit(usuarioActualizado);
      this.isLoading = false;
      this.closeModal();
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
    if (this.usuarioForm) {
      this.usuarioForm.reset({
        dni: '',
        name: '',
        nombres: '',
        apellidos: '',
        email: '',
        password: '',
        role: '',
        status: 'Activo'
      });
    }
  }
}

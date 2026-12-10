import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable } from 'rxjs';
import { map, catchError, switchMap } from 'rxjs/operators';
import { of } from 'rxjs';

export interface DatosDNI {
  dni: string;
  nombre_completo: string;
  nombres: string;
  apellido_paterno: string;
  apellido_materno: string;
  error?: string;
}

@Injectable({
  providedIn: 'root'
})
export class ConsultaDniService {
  // Token de JSON.pe
  private tokenJsonPe = '45e80bab5d9c90480eb724ab645dc2c388514062d0c324b33fd9017d6ede';

  // Endpoint de JSON.pe
  private apiUrlJsonPe = 'https://api.json.pe/api/dni';

  constructor(private http: HttpClient) {}

  consultarDNI(dni: string): Observable<DatosDNI> {
    console.log('🔍 Consultando DNI con JSON.pe:', dni);

    const headers = new HttpHeaders({
      'Authorization': `Bearer ${this.tokenJsonPe}`,
      'Content-Type': 'application/json'
    });

    const body = { dni: dni };

    return this.http.post<any>(this.apiUrlJsonPe, body, { headers }).pipe(
      map(response => {
        console.log('📥 Respuesta JSON.pe:', JSON.stringify(response, null, 2));

        // La API de JSON.pe devuelve { success: true, data: { ... } }
        if (response && response.success === true && response.data) {
          console.log('✅ DNI encontrado en JSON.pe:', response.data.nombre_completo);
          return {
            dni: dni,
            nombre_completo: response.data.nombre_completo || '',
            nombres: response.data.nombres || '',
            apellido_paterno: response.data.apellido_paterno || '',
            apellido_materno: response.data.apellido_materno || ''
          };
        } else {
          console.log('❌ JSON.pe no encontró datos');
          return {
            dni: dni,
            nombre_completo: '',
            nombres: '',
            apellido_paterno: '',
            apellido_materno: '',
            error: 'No encontrado'
          };
        }
      }),
      catchError(error => {
        console.log('❌ Error en JSON.pe:', error);
        return of({
          dni: dni,
          nombre_completo: '',
          nombres: '',
          apellido_paterno: '',
          apellido_materno: '',
          error: 'No encontrado'
        });
      })
    );
  }
}

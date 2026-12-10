import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';

@Injectable({
  providedIn: 'root'
})
export class DniService {
  private apiUrl = 'https://dniruc.apisperu.com/api/v1/dni/';
  private token = '2bb2ae3320d9607e3b90e871714ce6bb';

  constructor(private http: HttpClient) {}

  consultarDni(dni: string): Observable<any> {
    return this.http.get(`${this.apiUrl}${dni}?token=${this.token}`).pipe(
      map((response: any) => {
        console.log('Respuesta de API DNI (usuarios):', JSON.stringify(response, null, 2));
        return response;
      })
    );
  }
}

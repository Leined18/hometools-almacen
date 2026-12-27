import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, Observable } from 'rxjs';

/** NONE: ni lo tiene ni lo ha pedido. GRANTED: ya lo tiene, pero su sesión es de antes. */
export type AccessStatus = 'NONE' | 'PENDING' | 'GRANTED';

/** Administración, en el mismo servidor que esta app cuando va detrás del gateway (/apps/admin/). */
export const ADMIN_API = '../admin/api/';

/** Alguien de VitaTools que también tiene acceso a HomeTools. */
export interface Person {
  /** La señala ante esta app sin decir quién es en Auth0. */
  key: string;
  name: string;
}

/** Pregunta a Administración a quién se puede invitar. */
@Injectable({ providedIn: 'root' })
export class PeopleApi {
  private readonly http = inject(HttpClient);

  others(): Observable<Person[]> {
    return this.http.get<Person[]>(`${ADMIN_API}v1/people`);
  }
}

/** Pide a Administración el rol que da acceso a Almacén. */
@Injectable({ providedIn: 'root' })
export class AccessApi {
  private readonly http = inject(HttpClient);
  private readonly url = `${ADMIN_API}v1/me/access/HOGAR`;

  status(): Observable<AccessStatus> {
    return this.http.get<{ status: AccessStatus }>(this.url).pipe(map((r) => r.status));
  }

  request(): Observable<AccessStatus> {
    return this.http.put<{ status: AccessStatus }>(this.url, null).pipe(map((r) => r.status));
  }
}

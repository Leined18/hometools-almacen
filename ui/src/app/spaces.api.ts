import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { toBlob } from './picture';

export type SpaceKind = 'HOME' | 'BUSINESS';
export type MemberRole = 'OWNER' | 'MEMBER';
export type FieldType = 'TEXT' | 'NUMBER' | 'DATE';

export interface Space {
  id: string;
  name: string;
  kind: SpaceKind;
  /** Mi rol en el espacio. */
  role: MemberRole;
}

export interface Member {
  id: string;
  name: string;
  role: MemberRole;
  me: boolean;
  /** La misma clave que da Administración. */
  person: string;
}

export interface Invitation {
  code: string;
  expiresAt: string;
}

/** A una persona concreta, que aún no ha contestado. */
export interface SentInvitation {
  id: string;
  person: string;
  name: string;
  expiresAt: string;
}

/** Me invitan a un espacio. */
export interface ReceivedInvitation {
  id: string;
  space: string;
  kind: SpaceKind;
  invitedBy: string;
  expiresAt: string;
}

/** Campo propio que un espacio añade a sus objetos. */
export interface CustomField {
  id: string;
  name: string;
  type: FieldType;
}

/** Los dibujos que puede llevar un lugar sin foto. */
export type PlacePicture = 'BOX' | 'SHELF' | 'FRIDGE' | 'SAFE' | 'WARDROBE' | 'DRAWER';

/** Dónde se guardan las cosas: cocina, baño... */
export interface Place {
  id: string;
  name: string;
  picture: PlacePicture;
  /** La foto que se ve en vez del dibujo. */
  photoId: string | null;
  /** Todas sus fotos, también la que se ve. */
  photos: string[];
}

/** Cómo se ve un lugar: con un dibujo o con una de sus fotos. */
export type PlaceLook = { picture: PlacePicture } | { photoId: string };

/** Cliente de la API de espacios. Rutas relativas: funciona sola y detrás del gateway. */
@Injectable({ providedIn: 'root' })
export class SpacesApi {
  private readonly http = inject(HttpClient);
  private readonly base = 'api/v1/spaces';

  mine(): Observable<Space[]> {
    return this.http.get<Space[]>(this.base);
  }

  create(name: string, kind: SpaceKind, memberName: string): Observable<Space> {
    return this.http.post<Space>(this.base, { name, kind, memberName });
  }

  join(code: string, memberName: string): Observable<Space> {
    return this.http.post<Space>(`${this.base}/join`, { code, memberName });
  }

  edit(spaceId: string, name: string, kind: SpaceKind): Observable<Space> {
    return this.http.put<Space>(`${this.base}/${spaceId}`, { name, kind });
  }

  delete(spaceId: string): Observable<void> {
    return this.http.delete<void>(`${this.base}/${spaceId}`);
  }

  invite(spaceId: string): Observable<Invitation> {
    return this.http.post<Invitation>(`${this.base}/${spaceId}/invitations`, null);
  }

  sentInvitations(spaceId: string): Observable<SentInvitation[]> {
    return this.http.get<SentInvitation[]>(`${this.base}/${spaceId}/person-invitations`);
  }

  invitePerson(spaceId: string, person: string, name: string): Observable<SentInvitation> {
    return this.http.post<SentInvitation>(`${this.base}/${spaceId}/person-invitations`, {
      person,
      name,
    });
  }

  cancelInvitation(spaceId: string, id: string): Observable<void> {
    return this.http.delete<void>(`${this.base}/${spaceId}/person-invitations/${id}`);
  }

  receivedInvitations(): Observable<ReceivedInvitation[]> {
    return this.http.get<ReceivedInvitation[]>('api/v1/invitations');
  }

  acceptInvitation(id: string, memberName: string): Observable<Space> {
    return this.http.post<Space>(`api/v1/invitations/${id}/accept`, { memberName });
  }

  declineInvitation(id: string): Observable<void> {
    return this.http.delete<void>(`api/v1/invitations/${id}`);
  }

  members(spaceId: string): Observable<Member[]> {
    return this.http.get<Member[]>(`${this.base}/${spaceId}/members`);
  }

  changeRole(spaceId: string, memberId: string, role: MemberRole): Observable<void> {
    return this.http.put<void>(`${this.base}/${spaceId}/members/${memberId}`, { role });
  }

  removeMember(spaceId: string, memberId: string): Observable<void> {
    return this.http.delete<void>(`${this.base}/${spaceId}/members/${memberId}`);
  }

  places(spaceId: string): Observable<Place[]> {
    return this.http.get<Place[]>(`${this.base}/${spaceId}/places`);
  }

  addPlace(spaceId: string, name: string, picture: PlacePicture): Observable<Place> {
    return this.http.post<Place>(`${this.base}/${spaceId}/places`, { name, picture });
  }

  editPlace(spaceId: string, placeId: string, name: string, look: PlaceLook): Observable<Place> {
    return this.http.put<Place>(`${this.base}/${spaceId}/places/${placeId}`, { name, ...look });
  }

  /** Una dirección `data:` en JPEG. Pasa a ser la que se ve. */
  addPlacePhoto(spaceId: string, placeId: string, picture: string): Observable<Place> {
    const form = new FormData();
    form.append('file', toBlob(picture), 'foto.jpg');
    return this.http.post<Place>(`${this.base}/${spaceId}/places/${placeId}/photos`, form);
  }

  removePlacePhoto(spaceId: string, placeId: string, photoId: string): Observable<Place> {
    return this.http.delete<Place>(`${this.base}/${spaceId}/places/${placeId}/photos/${photoId}`);
  }

  /** @param moveTo lugar al que pasan sus cosas; `null` para dejarlas sin colocar */
  deletePlace(spaceId: string, placeId: string, moveTo: string | null): Observable<void> {
    const params = moveTo ? new HttpParams().set('moveTo', moveTo) : undefined;
    return this.http.delete<void>(`${this.base}/${spaceId}/places/${placeId}`, { params });
  }

  fields(spaceId: string): Observable<CustomField[]> {
    return this.http.get<CustomField[]>(`${this.base}/${spaceId}/fields`);
  }

  addField(spaceId: string, name: string, type: FieldType): Observable<CustomField> {
    return this.http.post<CustomField>(`${this.base}/${spaceId}/fields`, { name, type });
  }

  deleteField(spaceId: string, fieldId: string): Observable<void> {
    return this.http.delete<void>(`${this.base}/${spaceId}/fields/${fieldId}`);
  }
}

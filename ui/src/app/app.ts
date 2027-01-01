import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { AccessRequest } from './access-request';
import { Almacen } from './almacen';
import { Cover } from './cover';
import { OwnApp } from './own-app';
import { SessionService } from './session.service';

/** Marco de la app: cabecera, sesión y almacén. */
@Component({
  selector: 'ht-root',
  imports: [AccessRequest, Almacen, Cover, OwnApp],
  templateUrl: './app.html',
  styleUrl: './app.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class App {
  protected readonly session = inject(SessionService);

  protected initials(name: string | undefined | null): string {
    return (name ?? '?')
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0]!.toUpperCase())
      .join('');
  }
}

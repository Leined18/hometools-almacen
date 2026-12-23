import { computed, inject, Injectable, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { AuthService } from '@auth0/auth0-angular';
import { filter, from, map, Observable, switchMap, take } from 'rxjs';
import { appBaseUrl, AUTH0_CONFIG, isEmbedded } from './auth.config';
import { PortalBridge } from './portal-bridge';
import { canEdit, rolesFromAccessToken } from './roles';

/**
 * Estado de sesión para la vista: quién está dentro y qué puede hacer.
 *
 * Sola, la app inicia sesión con Auth0. Dentro del portal, usa la sesión del portal (PortalBridge):
 * sin login propio ni ventanas emergentes.
 */
@Injectable({ providedIn: 'root' })
export class SessionService {
  private readonly auth = inject(AuthService);
  private readonly bridge = new PortalBridge();

  readonly embedded = isEmbedded();
  readonly roles = signal<string[]>([]);
  readonly canEdit = computed(() => canEdit(this.roles()));
  readonly error = signal<string | null>(null);

  private readonly portalLoading = signal(true);
  private readonly portalAuthenticated = signal(false);
  private readonly portalName = signal<string | null>(null);
  private readonly auth0Loading = toSignal(this.auth.isLoading$, { initialValue: true });
  private readonly auth0Authenticated = toSignal(this.auth.isAuthenticated$, {
    initialValue: false,
  });
  private readonly auth0User = toSignal(this.auth.user$, { initialValue: null });

  readonly loading = computed(() => (this.embedded ? this.portalLoading() : this.auth0Loading()));
  readonly authenticated = computed(() =>
    this.embedded ? this.portalAuthenticated() : this.auth0Authenticated(),
  );
  readonly user = computed(() =>
    this.embedded ? { name: this.portalName() ?? undefined } : this.auth0User(),
  );

  constructor() {
    if (this.embedded) {
      this.loadPortalSession();
      return;
    }
    this.auth.isAuthenticated$
      .pipe(
        filter(Boolean),
        switchMap(() => this.auth.getAccessTokenSilently()),
      )
      .subscribe({
        next: (token) => this.roles.set(rolesFromAccessToken(token ?? '', AUTH0_CONFIG.rolesClaim)),
        error: () => this.roles.set([]),
      });
  }

  /** Token para la API propia, venga de Auth0 o del portal. */
  accessToken(): Observable<string> {
    if (!this.embedded) {
      return this.auth.getAccessTokenSilently().pipe(
        take(1),
        map((token) => token ?? ''),
      );
    }
    return from(this.bridge.session()).pipe(
      map((session) => {
        if (!session.accessToken) {
          throw new Error('Sin sesión en el portal');
        }
        return session.accessToken;
      }),
    );
  }

  /** Dentro del portal inicia sesión el portal, en la ventana principal. */
  login(): void {
    this.error.set(null);
    if (this.embedded) {
      this.bridge.requestLogin();
      return;
    }
    this.auth.loginWithRedirect().subscribe({
      error: () => this.error.set('No se pudo iniciar sesión. Inténtalo de nuevo.'),
    });
  }

  logout(): void {
    this.auth.logout({ logoutParams: { returnTo: appBaseUrl() } }).subscribe();
  }

  private loadPortalSession(): void {
    this.bridge
      .session()
      .then((session) => {
        this.portalAuthenticated.set(session.accessToken !== null);
        this.portalName.set(session.name);
        this.roles.set(rolesFromAccessToken(session.accessToken ?? '', AUTH0_CONFIG.rolesClaim));
      })
      .catch(() => this.error.set('No se pudo recuperar la sesión del portal. Recarga la página.'))
      .finally(() => this.portalLoading.set(false));
  }
}

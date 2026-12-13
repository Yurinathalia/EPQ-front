import { RenderMode, ServerRoute } from '@angular/ssr';

// La autenticacion vive en localStorage (no disponible en el servidor).
// Renderizar en el cliente evita que un recargue de una ruta protegida
// redirija a /login aunque el usuario tenga sesion valida.
export const serverRoutes: ServerRoute[] = [
  { path: '**', renderMode: RenderMode.Client }
];

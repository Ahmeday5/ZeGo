import { Routes } from '@angular/router';

export const DRIVERS_MAP_ROUTES: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('./components/drivers-map-page/drivers-map-page.component').then(
        (m) => m.DriversMapPageComponent,
      ),
  },
];

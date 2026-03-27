import { Routes } from '@angular/router';

export const routes: Routes = [
  { path: '', redirectTo: 'auctions', pathMatch: 'full' },
  {
    path: 'auctions',
    loadComponent: () =>
      import('./features/auction-catalog/auction-catalog.component').then(m => m.AuctionCatalogComponent)
  },
  {
    path: 'auctions/:id',
    loadComponent: () =>
      import('./features/auction-detail/auction-detail.component').then(m => m.AuctionDetailComponent)
  },
  {
    path: 'my-bids',
    loadComponent: () =>
      import('./features/my-bids/my-bids.component').then(m => m.MyBidsComponent)
  },
  { path: '**', redirectTo: 'auctions' }
];

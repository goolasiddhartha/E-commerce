import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, shareReplay } from 'rxjs';
import { Category, Paged, Product, ProductQuery, Review } from './models';

export type ProductInput = Omit<Product, '_id' | 'slug' | 'category' | 'rating' | 'numReviews' | 'reviews' | 'createdAt'> & {
  category: string;
};

@Injectable({ providedIn: 'root' })
export class CatalogService {
  private http = inject(HttpClient);
  private categories$?: Observable<Category[]>;

  products(query: ProductQuery = {}): Observable<Paged<Product>> {
    let params = new HttpParams();
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== null && value !== '' && value !== false) params = params.set(key, String(value));
    }
    return this.http.get<Paged<Product>>('/api/products', { params });
  }

  product(idOrSlug: string): Observable<Product> {
    return this.http.get<Product>(`/api/products/${encodeURIComponent(idOrSlug)}`);
  }

  categories(refresh = false): Observable<Category[]> {
    if (!this.categories$ || refresh) {
      this.categories$ = this.http.get<Category[]>('/api/categories').pipe(shareReplay({ bufferSize: 1, refCount: false }));
    }
    return this.categories$;
  }

  addReview(productId: string, rating: number, comment: string) {
    return this.http.post<{ rating: number; numReviews: number; reviews: Review[] }>(`/api/products/${productId}/reviews`, {
      rating,
      comment,
    });
  }

  deleteReview(productId: string, reviewId: string) {
    return this.http.delete<void>(`/api/products/${productId}/reviews/${reviewId}`);
  }

  // Admin
  createProduct(body: ProductInput) {
    return this.http.post<Product>('/api/products', body);
  }

  updateProduct(id: string, body: Partial<ProductInput>) {
    return this.http.put<Product>(`/api/products/${id}`, body);
  }

  deleteProduct(id: string) {
    return this.http.delete<void>(`/api/products/${id}`);
  }

  createCategory(body: Pick<Category, 'name' | 'description' | 'image'>) {
    return this.http.post<Category>('/api/categories', body);
  }

  updateCategory(id: string, body: Pick<Category, 'name' | 'description' | 'image'>) {
    return this.http.put<Category>(`/api/categories/${id}`, body);
  }

  deleteCategory(id: string) {
    return this.http.delete<void>(`/api/categories/${id}`);
  }

  uploadImage(file: File) {
    const form = new FormData();
    form.append('image', file);
    return this.http.post<{ url: string }>('/api/upload', form);
  }
}

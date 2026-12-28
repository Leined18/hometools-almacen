import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Item, ItemsApi } from './items.api';

describe('ItemsApi', () => {
  let api: ItemsApi;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    api = TestBed.inject(ItemsApi);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('uses relative URLs and only sends the filters in use', () => {
    api
      .search('s1', {
        q: ' taladro ',
        category: '',
        location: 'Garaje',
        unplaced: false,
        uncategorized: false,
        low: false,
        expiring: false,
        page: 2,
        size: 24,
      })
      .subscribe();
    const { params } = http.expectOne((r) => r.url === 'api/v1/spaces/s1/items').request;
    expect(params.toString()).toBe('page=2&size=24&q=taladro&location=Garaje');
  });

  it('deletes a category by its name, whatever it contains', () => {
    api.deleteCategory('s1', 'Té & café').subscribe();
    const { method, params } = http.expectOne(
      (r) => r.url === 'api/v1/spaces/s1/categories',
    ).request;
    expect(method).toBe('DELETE');
    expect(params.get('name')).toBe('Té & café');
  });

  it('sends the version it edited, so nobody overwrites changes from others', () => {
    api.update({ id: 'i1', version: 3 } as Item, {} as Item).subscribe();
    expect(http.expectOne('api/v1/items/i1').request.headers.get('If-Match')).toBe('"3"');
  });
});

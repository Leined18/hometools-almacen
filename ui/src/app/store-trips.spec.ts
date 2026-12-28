import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { ShoppingApi, ShoppingEntry } from './shopping.api';
import { StoreTrips } from './store-trips';

const entry = (id: string) =>
  ({ id, name: id, category: null, quantity: 1, estimate: 2, location: 'Cocina' }) as ShoppingEntry;
const failure = (status: number) => throwError(() => new HttpErrorResponse({ status }));

describe('StoreTrips', () => {
  const purchase = vi.fn();
  const start = () => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [{ provide: ShoppingApi, useValue: { purchase } }],
    });
    const trips = TestBed.inject(StoreTrips);
    trips.load('s1');
    return trips;
  };
  const waiting = (trips: StoreTrips) => trips.waiting().map(({ id }) => id);

  beforeEach(() => {
    localStorage.clear();
    purchase.mockReset();
  });

  it('keeps what was bought without coverage, even after closing the app, and sends it later', async () => {
    let trips = start();
    trips.keepCart('s1', ['Leche']);
    purchase.mockReturnValue(failure(0));
    trips.finish('s1', [entry('Leche'), entry('Pan')]);
    expect(await trips.send('s1')).toEqual([]);
    expect(purchase).toHaveBeenCalledTimes(1);

    trips = start();
    expect(waiting(trips)).toEqual(['Leche', 'Pan']);
    expect(trips.cart('s1')).toEqual([]);
    purchase.mockReturnValue(of({}));
    await trips.send('s1');
    expect(purchase).toHaveBeenLastCalledWith(entry('Pan'), {
      quantity: 1,
      total: 2,
      location: 'Cocina',
      expiresOn: null,
    });
    expect(waiting(trips)).toEqual([]);
    expect(waiting(start())).toEqual([]);
  });

  it('does not insist on what was already bought and says what was rejected', async () => {
    const trips = start();
    trips.finish('s1', [entry('Leche'), entry('Pan'), entry('Sal')]);
    purchase
      .mockReturnValueOnce(failure(404))
      .mockReturnValueOnce(failure(400))
      .mockReturnValueOnce(of({}));
    expect(await trips.send('s1')).toEqual([entry('Pan')]);
    expect(waiting(trips)).toEqual([]);
  });
});

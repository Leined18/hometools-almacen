import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Swipe } from './swipe';

@Component({
  imports: [Swipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<div htSwipe [before]="before()" (turned)="turns.push($event)">
    <button (click)="clicks = clicks + 1">x</button><input />
  </div>`,
})
class Page {
  readonly before = signal(true);
  turns: number[] = [];
  clicks = 0;
}

describe('Swipe', () => {
  let fixture: ComponentFixture<Page>;
  const send = (target: EventTarget, type: string, x: number, y = 0, pointerType = 'touch') =>
    target.dispatchEvent(
      Object.assign(new MouseEvent(type, { clientX: x, clientY: y, bubbles: true }), {
        pointerId: 1,
        isPrimary: true,
        pointerType,
      }),
    );
  const button = () => fixture.nativeElement.querySelector('button') as HTMLElement;
  function swipe(to: number, y = 0, from: HTMLElement = button(), kind = 'touch'): void {
    send(from, 'pointerdown', 200, 0, kind);
    send(window, 'pointermove', 200 + to / 2, y, kind);
    send(window, 'pointermove', 200 + to, y, kind);
    send(window, 'pointerup', 200 + to, y, kind);
  }

  beforeEach(async () => {
    fixture = TestBed.createComponent(Page);
    await fixture.whenStable();
  });

  it('turns to the next page to the left and back to the right, without pressing what is under', () => {
    swipe(-120);
    button().click();
    swipe(120);
    expect(fixture.componentInstance.turns).toEqual([1, -1]);
    expect(fixture.componentInstance.clicks).toBe(0);
    // Un toque normal sigue funcionando.
    send(button(), 'pointerdown', 200);
    send(window, 'pointerup', 200);
    button().click();
    expect(fixture.componentInstance.clicks).toBe(1);
  });

  it('leaves alone going down the page, short moves, text fields and the mouse', async () => {
    swipe(-120, 90);
    swipe(-40);
    swipe(-120, 0, fixture.nativeElement.querySelector('input'));
    swipe(-120, 0, button(), 'mouse');
    fixture.componentInstance.before.set(false);
    await fixture.whenStable();
    swipe(120);
    expect(fixture.componentInstance.turns).toEqual([]);
  });
});

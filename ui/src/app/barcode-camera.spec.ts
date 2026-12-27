import { TestBed } from '@angular/core/testing';
import { BarcodeCamera } from './barcode-camera';
import { BarcodeReader } from './barcode-reader';

describe('BarcodeCamera', () => {
  const MILK = { format: 'EAN13', text: '8480000109019' };
  const readFrame = vi.fn();
  const stop = vi.fn();
  const getUserMedia = vi.fn();
  let found: string[];
  let failed: string[];

  beforeEach(() => {
    vi.useFakeTimers();
    vi.resetAllMocks();
    getUserMedia.mockResolvedValue({ getTracks: () => [{ stop }] });
    Object.defineProperty(navigator, 'mediaDevices', {
      value: { getUserMedia },
      configurable: true,
    });
    HTMLMediaElement.prototype.play = vi.fn().mockResolvedValue(undefined);
    TestBed.configureTestingModule({
      providers: [{ provide: BarcodeReader, useValue: { readFrame } }],
    });
    found = [];
    failed = [];
  });

  afterEach(() => vi.useRealTimers());

  async function open() {
    const fixture = TestBed.createComponent(BarcodeCamera);
    fixture.componentInstance.found.subscribe((code) => found.push(code));
    fixture.componentInstance.failed.subscribe((reason) => failed.push(reason));
    fixture.detectChanges();
    await vi.advanceTimersByTimeAsync(0);
    return fixture;
  }

  it('counts a product once while it stays in view, and again when it comes back', async () => {
    readFrame.mockResolvedValue([MILK]);
    const fixture = await open();
    expect(found).toEqual([]); // Una sola lectura puede ser un error.
    await vi.advanceTimersByTimeAsync(5000);
    expect(found).toEqual([MILK.text]);

    readFrame.mockResolvedValue([]);
    await vi.advanceTimersByTimeAsync(2000);
    readFrame.mockResolvedValue([MILK]);
    await vi.advanceTimersByTimeAsync(500);
    expect(found).toEqual([MILK.text, MILK.text]);
    fixture.destroy();
  });

  it('turns the camera off when it closes', async () => {
    readFrame.mockResolvedValue([]);
    const fixture = await open();
    fixture.destroy();
    expect(stop).toHaveBeenCalled();
    readFrame.mockClear();
    await vi.advanceTimersByTimeAsync(1000);
    expect(readFrame).not.toHaveBeenCalled();
  });

  it('turns it off too when it closes before the permission arrives', async () => {
    let allow: (stream: unknown) => void = () => undefined;
    getUserMedia.mockReturnValue(new Promise((done) => (allow = done)));
    const fixture = await open();
    fixture.destroy();
    allow({ getTracks: () => [{ stop }] });
    await vi.advanceTimersByTimeAsync(0);
    expect(stop).toHaveBeenCalled();
  });

  it('says why it cannot be used', async () => {
    getUserMedia.mockRejectedValue(new DOMException('no', 'NotAllowedError'));
    await open();
    expect(failed[0]).toContain('bloqueada');
  });
});

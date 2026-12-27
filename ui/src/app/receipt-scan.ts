import { CurrencyPipe, DatePipe } from '@angular/common';
import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { catchError, firstValueFrom, map, of, switchMap } from 'rxjs';
import { fingerprint, productsIn, ReceiptCode, receiptCodeIn } from './barcode';
import { BarcodeCamera } from './barcode-camera';
import { BarcodeReader } from './barcode-reader';
import { BudgetApi } from './budget.api';
import { Dialog } from './dialog';
import { Icon } from './icon';
import { ItemsApi } from './items.api';
import { toUiProblem } from './problem';
import { sumOf } from './receipt-parser';
import { ReceiptReader } from './receipt-reader';
import { ReceiptsApi } from './receipts.api';
import { today } from './shopping-list';
import { BoughtLine, Purchase, ShoppingApi } from './shopping.api';
import {
  INPUT_UNIT_KEYS,
  INPUT_UNITS,
  InputUnit,
  inputUnitFor,
  parseAmount,
  parsePrice,
  PRICE_PATTERN,
  toPrice,
} from './units';

/** Una línea del tique tal como está escrita en la pantalla. */
interface Row {
  id: number;
  name: string;
  amount: string;
  unit: InputUnit;
  total: string;
  service: boolean;
  barcode: string | null;
}

const MONTH = new Intl.DateTimeFormat('es', { month: 'long', year: 'numeric', timeZone: 'UTC' });

/** Los que caben en una petición; de sobra como sugerencias al corregir un nombre. */
const SUGGESTIONS = 100;

/**
 * Apuntar de una vez lo que hay en un tique o los productos que se escanean: foto, revisión y qué hacer con ello. Se abre
 * al crearse.
 */
@Component({
  selector: 'ht-receipt-scan',
  imports: [BarcodeCamera, CurrencyPipe, DatePipe, Dialog, Icon],
  templateUrl: './receipt-scan.html',
  styleUrl: './receipt-scan.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ReceiptScan {
  readonly spaceId = input.required<string>();
  /** Hay compras nuevas: hay que volver a leer lo que se ve. */
  readonly saved = output<void>();
  readonly closed = output<void>();

  private readonly reader = inject(ReceiptReader);
  private readonly codes = inject(BarcodeReader);
  private readonly shopping = inject(ShoppingApi);
  private readonly receipts = inject(ReceiptsApi);
  private readonly items = inject(ItemsApi);
  private readonly budget = inject(BudgetApi);
  private readonly dialog = viewChild.required(Dialog);
  private nextId = 0;
  /** Cambia al empezar de nuevo: la lectura de una foto anterior ya no interesa. */
  private attempt = 0;
  /** Lo que ve la cámara se apunta de uno en uno: si se repite antes de saber su nombre, tiene que sumar. */
  private adding = Promise.resolve();

  protected readonly units = INPUT_UNITS;
  protected readonly unitKeys = INPUT_UNIT_KEYS;
  protected today = today();
  /** Por qué no se puede usar la cámara. */
  protected readonly cameraProblem = signal<string | null>(null);
  protected readonly step = signal<'pick' | 'camera' | 'reading' | 'review' | 'done'>('pick');
  protected readonly file = signal<File | null>(null);
  protected readonly photo = signal<string | null>(null);
  protected readonly rows = signal<Row[]>([]);
  protected readonly total = signal<number | null>(null);
  protected readonly day = signal(this.today);
  protected readonly counted = signal(true);
  protected readonly keep = signal(true);
  protected readonly merchant = signal('');
  protected readonly merchants = signal<string[]>([]);
  protected readonly names = signal<string[]>([]);
  /** Huella del código del tique. */
  private readonly code = signal<string | null>(null);
  /** Una compra de este mismo tique, si ya se había apuntado. */
  protected readonly repeated = signal<Purchase | null>(null);
  protected readonly scanning = signal(false);
  protected readonly notice = signal('');
  protected readonly busy = signal(false);
  protected readonly problem = signal<string | null>(null);
  protected readonly errors = signal<Record<string, string>>({});
  protected readonly result = signal('');

  protected readonly month = computed(() => MONTH.format(new Date(this.day())));
  protected readonly sum = computed(() =>
    sumOf(
      this.rows().map(({ total }) => (PRICE_PATTERN.test(total.trim()) ? parsePrice(total) : null)),
    ),
  );

  constructor() {
    inject(DestroyRef).onDestroy(() => this.reset());
    afterNextRender(() => this.open());
  }

  private open(): void {
    this.budget
      .merchants(this.spaceId())
      .pipe(catchError(() => of([])))
      .subscribe((merchants) => this.merchants.set(merchants.map(({ name }) => name)));
    this.items
      .search(this.spaceId(), {
        q: '',
        category: '',
        location: '',
        unplaced: false,
        low: false,
        expiring: false,
        page: 0,
        size: SUGGESTIONS,
      })
      .pipe(
        map((page) => page.items.map((item) => item.name)),
        catchError(() => of([])),
      )
      .subscribe((names) => this.names.set(names));
    this.dialog().open();
  }

  protected choose(event: Event): void {
    const picker = event.target as HTMLInputElement;
    const file = picker.files?.[0];
    picker.value = '';
    if (file) void this.read(file);
  }

  protected async read(file: File): Promise<void> {
    this.reset();
    const attempt = this.attempt;
    this.step.set('reading');
    try {
      const code = await this.receiptCode(file);
      const receipt = await this.reader.read(file, code?.total);
      const { lines, total, merchant } = receipt;
      const date = code?.date ?? receipt.date;
      if (attempt !== this.attempt) return;
      if (lines.length === 0 && total !== null) {
        // El código dice cuánto se pagó, pero no en qué: al menos cuenta en el presupuesto.
        lines.push({ name: 'Compra', amount: 1, unit: 'ud', total, service: true });
        this.notice.set('Solo se ha podido leer el código del tique: pon qué compraste.');
      }
      if (lines.length === 0) {
        this.fail(
          'No se ha encontrado ninguna compra. Prueba con otra foto, más cerca y recta.' +
            (code ? ' El código de barras de este tique no dice qué se compró.' : ''),
        );
        return;
      }
      if (code) void this.recognise(code, attempt);
      this.file.set(file);
      this.photo.set(URL.createObjectURL(file));
      this.total.set(total);
      this.merchant.set(this.known(merchant ?? ''));
      this.rows.set(
        lines.map((line) => ({
          id: this.nextId++,
          name: line.name,
          amount: String(line.amount).replace('.', ','),
          unit: line.unit,
          total: toPrice(line.total),
          service: line.service,
          barcode: null,
        })),
      );
      // Una fecha futura es un número mal leído.
      this.day.set(date && date <= this.today ? date : this.today);
      this.counted.set(this.day().slice(0, 7) === this.today.slice(0, 7));
      this.step.set('review');
    } catch (error) {
      console.error('No se pudo leer el tique', error);
      if (attempt === this.attempt) this.fail('No se pudo abrir la foto o cargar el lector.');
    }
  }

  protected openCamera(): void {
    this.problem.set(null);
    this.notice.set('');
    this.cameraProblem.set(null);
    this.step.set('camera');
  }

  /** Vuelve a la revisión, o al principio si no se escaneó nada. */
  protected leaveCamera(): void {
    this.problem.set(null);
    this.step.set(this.rows().length > 0 ? 'review' : 'pick');
  }

  protected scanned(barcode: string): void {
    this.problem.set(null);
    const attempt = this.attempt;
    this.adding = this.adding.then(async () => {
      if (attempt === this.attempt) await this.addProduct(barcode, attempt);
    });
  }

  /** Una o varias fotos de productos: cada código es una línea, y repetirlo suma otro. */
  protected async chooseProducts(event: Event): Promise<void> {
    const picker = event.target as HTMLInputElement;
    const files = [...(picker.files ?? [])];
    picker.value = '';
    if (files.length === 0 || this.scanning()) return;
    const attempt = this.attempt;
    this.scanning.set(true);
    this.problem.set(null);
    this.notice.set('');
    let missed = 0;
    try {
      for (const file of files) {
        const products = productsIn(await this.codes.read(file));
        if (products.length === 0) missed++;
        for (const barcode of products) {
          if (attempt !== this.attempt) return;
          await this.addProduct(barcode, attempt);
        }
      }
      if (attempt === this.attempt && missed > 0) {
        this.problem.set(
          `${files.length > 1 ? `En ${missed} de las fotos no` : 'No'} se ve ningún código de barras. Acércate y que salga entero, sin brillos.`,
        );
      }
    } catch (error) {
      console.error('No se pudo leer el código de barras', error);
      if (attempt === this.attempt) {
        this.problem.set('No se pudo abrir la foto o cargar el lector.');
      }
    } finally {
      this.scanning.set(false);
    }
  }

  private async addProduct(barcode: string, attempt: number): Promise<void> {
    const listed = this.rows().find((row) => row.barcode === barcode);
    if (listed) {
      const amount = String((Number(listed.amount.replace(',', '.')) || 0) + 1).replace('.', ',');
      this.change(listed, { amount });
      this.notice.set(`${listed.name || barcode}: ${amount}`);
      return;
    }
    const product = await firstValueFrom(
      this.shopping.identify(this.spaceId(), barcode).pipe(catchError(() => of(null))),
    );
    if (attempt !== this.attempt) return;
    this.addRow({
      name: product?.name ?? '',
      unit: inputUnitFor(1000, product?.unit ?? 'UNIT'),
      barcode,
    });
    this.notice.set(
      product?.name
        ? `Añadido: ${product.name}`
        : `Nadie conoce aún el código ${barcode}: escribe su nombre y la próxima vez saldrá solo.`,
    );
    // Con la cámara abierta se sigue escaneando.
    if (this.step() === 'pick') this.step.set('review');
  }

  /** Sin él se puede seguir: el lector de texto no lo necesita. */
  private async receiptCode(file: File): Promise<ReceiptCode | null> {
    try {
      return receiptCodeIn(await this.codes.read(file));
    } catch (error) {
      console.error('No se pudo leer el código del tique', error);
      return null;
    }
  }

  /** Recuerda el tique y avisa si ya estaba apuntado. */
  private async recognise(code: ReceiptCode, attempt: number): Promise<void> {
    const id = await fingerprint(code.text);
    if (attempt !== this.attempt) return;
    this.code.set(id);
    this.shopping
      .scanned(this.spaceId(), id)
      .pipe(catchError(() => of([])))
      .subscribe((purchases) => {
        if (attempt === this.attempt) this.repeated.set(purchases[0] ?? null);
      });
  }

  protected writeByHand(): void {
    this.reset();
    this.addRow();
    this.step.set('review');
  }

  protected addRow(known: Partial<Row> = {}): void {
    this.errors.set({});
    this.rows.update((rows) => [
      ...rows,
      {
        id: this.nextId++,
        name: '',
        amount: '1',
        unit: 'ud',
        total: '',
        service: false,
        barcode: null,
        ...known,
      },
    ]);
  }

  protected change(row: Row, change: Partial<Row>): void {
    this.rows.update((rows) => rows.map((r) => (r.id === row.id ? { ...r, ...change } : r)));
  }

  protected remove(row: Row): void {
    // Los errores van por posición: al quitar una línea dejarían de señalar la suya.
    this.errors.set({});
    this.rows.update((rows) => rows.filter((r) => r.id !== row.id));
  }

  protected errorOf(index: number, field: string): string | undefined {
    return this.errors()[`lines[${index}].${field}`];
  }

  protected errorsOf(index: number): string {
    return ['name', 'quantity', 'unit', 'total']
      .map((field) => this.errorOf(index, field))
      .filter(Boolean)
      .join('. ');
  }

  protected save(event: Event): void {
    event.preventDefault();
    const lines = this.validLines();
    if (!lines || this.busy()) return;
    this.busy.set(true);
    this.problem.set(null);
    const counted = this.counted();
    const file = this.keep() ? this.file() : null;
    this.shopping
      .record(this.spaceId(), {
        merchant: this.merchant().trim() || null,
        purchasedOn: this.day(),
        counted,
        lines,
        code: this.code(),
      })
      .pipe(
        switchMap((purchases) => {
          if (!file) return of(null);
          const purchaseIds = purchases.map((purchase) => purchase.id);
          return this.receipts.add(this.spaceId(), file, { purchaseIds }).pipe(
            map(() => null),
            // Las compras ya están guardadas: repetirlo todo las duplicaría.
            catchError((err) => of(toUiProblem(err).message)),
          );
        }),
      )
      .subscribe({
        next: (photoProblem) => {
          this.busy.set(false);
          const count = `${lines.length} ${lines.length === 1 ? 'compra' : 'compras'}`;
          this.result.set(
            counted
              ? `Guardado: ${count}, dentro del presupuesto de ${this.month()}.`
              : `Guardado: ${count} como referencia. El presupuesto y las cantidades no cambian.`,
          );
          if (photoProblem) {
            this.problem.set(
              `La foto no se guardó: ${photoProblem} Puedes añadirla desde «Comprado».`,
            );
          }
          this.step.set('done');
          this.saved.emit();
        },
        error: (err) => {
          this.busy.set(false);
          const problem = toUiProblem(err);
          this.errors.set(problem.fieldErrors);
          this.problem.set(problem.fieldErrors['lines'] ?? problem.message);
        },
      });
  }

  /** Deja la ventana como nueva y suelta la foto de la memoria. */
  protected reset(): void {
    this.attempt++;
    const photo = this.photo();
    if (photo) URL.revokeObjectURL(photo);
    this.today = today();
    this.photo.set(null);
    this.file.set(null);
    this.rows.set([]);
    this.total.set(null);
    this.merchant.set('');
    this.day.set(this.today);
    this.counted.set(true);
    this.keep.set(true);
    this.code.set(null);
    this.repeated.set(null);
    this.notice.set('');
    this.problem.set(null);
    this.errors.set({});
    this.step.set('pick');
  }

  /** «Lidl supermercados» es el «Lidl» de otras veces. */
  private known(merchant: string): string {
    const read = ` ${merchant.toLocaleLowerCase('es')} `;
    return (
      this.merchants().find((name) => read.includes(` ${name.toLocaleLowerCase('es')} `)) ??
      merchant
    );
  }

  private fail(message: string): void {
    this.problem.set(message);
    this.step.set('pick');
  }

  /** Lo escrito, listo para la API; `null` si hay algo que corregir, ya señalado. */
  private validLines(): BoughtLine[] | null {
    const errors: Record<string, string> = {};
    const lines = this.rows().map((row, i) => {
      const quantity = parseAmount(row.amount, row.unit);
      if (!row.name.trim()) errors[`lines[${i}].name`] = 'Escribe qué es';
      if (!quantity) errors[`lines[${i}].quantity`] = 'Una cantidad mayor que cero';
      if (row.total.trim() && !PRICE_PATTERN.test(row.total.trim())) {
        errors[`lines[${i}].total`] = 'Un importe como 12,50';
      }
      return {
        name: row.name.trim(),
        quantity: quantity ?? 0,
        unit: INPUT_UNITS[row.unit].unit,
        total: parsePrice(row.total),
        service: row.service,
        barcode: row.service ? null : row.barcode,
      };
    });
    this.errors.set(errors);
    const valid = Object.keys(errors).length === 0;
    this.problem.set(valid ? null : 'Revisa las líneas marcadas.');
    return valid ? lines : null;
  }
}

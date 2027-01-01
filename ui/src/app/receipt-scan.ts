import { CurrencyPipe, DatePipe, NgTemplateOutlet } from '@angular/common';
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
import {
  catchError,
  concat,
  EMPTY,
  firstValueFrom,
  ignoreElements,
  map,
  Observable,
  of,
  switchMap,
  toArray,
} from 'rxjs';
import { fingerprint, productsIn, ReceiptCode, receiptCodeIn } from './barcode';
import { BarcodeCamera, WHOLE } from './barcode-camera';
import { BarcodeReader } from './barcode-reader';
import { BudgetApi } from './budget.api';
import { asKnown, categoriesToPick, labelsOf } from './categories';
import { contextOf } from './context';
import { Dialog } from './dialog';
import { Icon } from './icon';
import { ItemPhoto } from './item-photo';
import { EVERYTHING, ItemsApi, PhotoRef, Where } from './items.api';
import { LinePlace } from './line-place';
import { pictureIn, pictureOf } from './picture';
import { PriceReader } from './price-reader';
import { toUiProblem } from './problem';
import { sumOf } from './receipt-parser';
import { withReceipt } from './receipt-merge';
import { ReceiptReader } from './receipt-reader';
import { ReceiptsApi } from './receipts.api';
import { today } from './shopping-list';
import { SpaceKind } from './spaces.api';
import { BoughtLine, Purchase, ShoppingApi } from './shopping.api';
import { readStoredJson, writeStored } from './stored';
import {
  costOf,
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
  category: string;
  location: string;
  barcode: string | null;
  /** Lo que vale una unidad, un kilo o un litro. Mientras se sepa, el importe sale de aquí; escribirlo a mano lo quita. */
  price: number | null;
  /** De dónde salió ese precio. */
  priceFrom: string;
  /** La foto nueva que se guardará, como dirección `data:`. */
  picture: string | null;
  /** Es la del catálogo, no una hecha ahora. */
  fromCatalog: boolean;
  /** La que ya tenía guardada. */
  photo: PhotoRef | null;
  /** Se le quitó la foto que traía: el objeto se queda sin ninguna. */
  declined: boolean;
}

/**
 * Qué se hace con lo apuntado: gastarlo del presupuesto y sumarlo a lo que hay, solo sumarlo porque ya se tenía, o
 * dejarlo como referencia.
 */
type Mode = 'spend' | 'have' | 'note';

const LAST_PLACE = 'almacen.escaneo.';

const MONTH = new Intl.DateTimeFormat('es', { month: 'long', year: 'numeric', timeZone: 'UTC' });

/** Los que caben en una petición; de sobra como sugerencias al corregir un nombre. */
const SUGGESTIONS = 100;

/**
 * Apuntar de una vez lo que hay en un tique o los productos que se escanean: foto, revisión y qué hacer con ello. Se abre
 * al crearse.
 */
@Component({
  selector: 'ht-receipt-scan',
  imports: [
    BarcodeCamera,
    CurrencyPipe,
    DatePipe,
    Dialog,
    Icon,
    ItemPhoto,
    LinePlace,
    NgTemplateOutlet,
  ],
  templateUrl: './receipt-scan.html',
  styleUrl: './receipt-scan.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ReceiptScan {
  readonly spaceId = input.required<string>();
  readonly kind = input.required<SpaceKind>();
  /** Dónde está quien escanea: ahí se propone guardarlo. */
  readonly where = input<Where>({ category: null, location: null });
  /** Hay compras nuevas: hay que volver a leer lo que se ve. */
  readonly saved = output<void>();
  readonly closed = output<void>();

  private readonly reader = inject(ReceiptReader);
  private readonly codes = inject(BarcodeReader);
  private readonly prices = inject(PriceReader);
  private readonly shopping = inject(ShoppingApi);
  private readonly receipts = inject(ReceiptsApi);
  private readonly items = inject(ItemsApi);
  private readonly budget = inject(BudgetApi);
  private readonly camera = viewChild(BarcodeCamera);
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
  protected readonly step = signal<
    'pick' | 'receipt' | 'where' | 'camera' | 'reading' | 'review' | 'done'
  >('pick');
  protected readonly file = signal<File | null>(null);
  protected readonly photo = signal<string | null>(null);
  protected readonly rows = signal<Row[]>([]);
  protected readonly total = signal<number | null>(null);
  protected readonly day = signal(this.today);
  protected readonly mode = signal<Mode>('spend');
  protected readonly keep = signal(true);
  protected readonly merchant = signal('');
  protected readonly merchants = signal<string[]>([]);
  protected readonly names = signal<string[]>([]);
  private readonly used = signal<string[]>([]);
  protected readonly context = computed(() => contextOf(this.kind()));
  protected readonly categories = computed(() => categoriesToPick(this.used(), this.kind()));
  protected readonly locations = signal<string[]>([]);
  /** Dónde y de qué clase es lo que se escanea a partir de ahora. Lo anterior se queda como se apuntó. */
  protected readonly session = signal({ category: '', location: '' });
  protected readonly sessionLabel = computed(() => placeOf(this.session()));
  /** Lo último que se ha escaneado: a eso se le pone el precio desde la cámara. */
  private readonly currentId = signal<number | null>(null);
  protected readonly current = computed(() => this.rows().find((r) => r.id === this.currentId()));
  /** La línea que enseña su categoría y su lugar para cambiarlos. */
  protected readonly placing = signal<number | null>(null);
  protected readonly pricing = signal(false);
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
  protected readonly modes = computed<{ id: Mode; name: string; hint: string }[]>(() => [
    {
      id: 'spend',
      name: 'Descontar del presupuesto',
      hint: `Cuenta en ${this.month()} y se suma a lo que tienes.`,
    },
    {
      id: 'have',
      name: 'Ya lo tenía',
      hint: 'Se suma a lo que tienes sin tocar el presupuesto.',
    },
    {
      id: 'note',
      name: 'Solo como referencia',
      hint: 'No toca el presupuesto ni las cantidades. Lo nuevo se crea con 0.',
    },
  ]);
  protected readonly count = computed(() => {
    const n = this.rows().length;
    const noun = this.mode() === 'have' ? 'producto' : 'compra';
    return `${n} ${noun}${n === 1 ? '' : 's'}`;
  });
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
    this.items.facets(this.spaceId()).subscribe({
      next: (facets) => {
        const { locations } = facets;
        this.used.set(labelsOf(facets));
        this.locations.set(locations);
      },
      // Sin ellos se puede escribir.
      error: () => undefined,
    });
    this.items
      .search(this.spaceId(), { ...EVERYTHING, size: SUGGESTIONS })
      .pipe(
        map((page) => page.items.map((item) => item.name)),
        catchError(() => of([])),
      )
      .subscribe((names) => this.names.set(names));
    this.remember();
    this.dialog().open();
  }

  /** Desde una caja se va directo a escanear en ella; si no, se propone lo de la última vez. */
  private remember(): void {
    const { category, location } = this.where();
    const here = { category: category ?? '', location: location ?? '' };
    if (placeOf(here)) {
      this.session.set(here);
      this.step.set('where');
    } else {
      this.session.set(readStoredJson(LAST_PLACE + this.spaceId(), here));
    }
  }

  protected choose(event: Event): void {
    const picker = event.target as HTMLInputElement;
    const file = picker.files?.[0];
    picker.value = '';
    if (file) void this.read(file);
  }

  /** Lo que se haya escaneado antes se junta con lo que ponga el tique. */
  protected async read(file: File): Promise<void> {
    const scanned = this.rows();
    this.reset();
    this.rows.set(scanned);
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
      const printed = lines.map((line) => ({
        ...this.emptyRow(),
        name: line.name,
        amount: String(line.amount).replace('.', ','),
        unit: line.unit,
        total: toPrice(line.total),
        service: line.service,
      }));
      this.rows.set(withReceipt(scanned, printed));
      // Una fecha futura es un número mal leído.
      this.day.set(date && date <= this.today ? date : this.today);
      this.mode.set(this.day().slice(0, 7) === this.today.slice(0, 7) ? 'spend' : 'note');
      this.step.set('review');
    } catch (error) {
      console.error('No se pudo leer el tique', error);
      if (attempt === this.attempt) this.fail('No se pudo abrir la foto o cargar el lector.');
    }
  }

  protected openReceiptCamera(): void {
    this.problem.set(null);
    this.cameraProblem.set(null);
    this.step.set('receipt');
  }

  /** Lo que se ve ahora en la cámara es la foto del tique. */
  protected takeReceipt(): void {
    this.camera()
      ?.capture(WHOLE)
      ?.toBlob(
        (photo) => {
          if (photo) void this.read(new File([photo], 'tique.jpg', { type: photo.type }));
        },
        'image/jpeg',
        0.92,
      );
  }

  /** Antes de la cámara: «voy a escanear en [lugar], de [categoría]». */
  protected askWhere(): void {
    this.problem.set(null);
    this.step.set('where');
  }

  protected openCamera(): void {
    const session = this.session();
    writeStored(LAST_PLACE + this.spaceId(), JSON.stringify(session));
    // Lo que se tiene delante y se escanea de uno en uno, lo normal es que ya se tuviera.
    if (this.rows().length === 0) this.mode.set('have');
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
      this.currentId.set(listed.id);
      this.change(listed, { amount });
      this.notice.set(`${listed.name || barcode}: ${amount}`);
      return;
    }
    const product = await firstValueFrom(
      this.shopping.identify(this.spaceId(), barcode).pipe(catchError(() => of(null))),
    );
    if (attempt !== this.attempt) return;
    const row = this.addRow({
      name: product?.name ?? '',
      unit: inputUnitFor(1000, product?.unit ?? 'UNIT'),
      // Lo que se dijo al empezar manda sobre lo que ya se sabía.
      category: this.session().category.trim() || (product?.category ?? ''),
      location: this.session().location.trim() || (product?.location ?? ''),
      barcode,
      picture: product?.catalogPhoto ? `data:image/jpeg;base64,${product.catalogPhoto}` : null,
      fromCatalog: true,
      photo: product?.photo ?? null,
    });
    if (product && product.price !== null) {
      this.price(row, product.price, 'Es lo que costó la última vez: cámbialo si ha subido.');
    }
    this.currentId.set(row.id);
    this.notice.set(
      product?.name
        ? `Añadido: ${product.name}`
        : `Nadie conoce aún el código ${barcode}: escribe su nombre y la próxima vez saldrá solo.`,
    );
    // Con la cámara abierta se sigue escaneando.
    if (this.step() === 'pick') this.step.set('review');
  }

  /** Lee la etiqueta que hay delante de la cámara y le pone ese precio a lo último que se escaneó. */
  protected async readPrice(): Promise<void> {
    const row = this.current();
    const label = this.camera()?.capture();
    if (!row || !label || this.pricing()) return;
    const attempt = this.attempt;
    this.pricing.set(true);
    this.problem.set(null);
    try {
      const price = await this.prices.read(label);
      if (attempt !== this.attempt) return;
      if (price === null) {
        this.problem.set('No se ve ningún precio. Acerca la etiqueta al recuadro o escríbelo.');
      } else {
        this.price(row, price, 'Leído de la etiqueta: comprueba que está bien.');
      }
    } catch (error) {
      console.error('No se pudo leer el precio', error);
      if (attempt === this.attempt) this.problem.set('No se pudo leer el precio. Escríbelo.');
    } finally {
      this.pricing.set(false);
    }
  }

  /** Lo que se ve ahora en la cámara pasa a ser la foto del producto. */
  protected takePicture(row: Row): void {
    const view = this.camera()?.capture(WHOLE);
    if (view) this.keepPicture(row, pictureOf(view, view.width, view.height));
  }

  protected async choosePicture(row: Row, event: Event): Promise<void> {
    const picker = event.target as HTMLInputElement;
    const file = picker.files?.[0];
    picker.value = '';
    if (!file) return;
    try {
      this.keepPicture(row, await pictureIn(file));
    } catch {
      this.problem.set('No se pudo abrir esa foto. Prueba con otra.');
    }
  }

  private keepPicture(row: Row, picture: string): void {
    this.problem.set(null);
    this.change(row, { picture, fromCatalog: false, declined: false });
  }

  protected dropPicture(row: Row): void {
    this.change(row, { picture: null, declined: !row.photo });
  }

  private price(row: Row, price: number, priceFrom: string): void {
    this.rows.update((rows) =>
      rows.map((r) => (r.id === row.id ? withTotal({ ...r, price, priceFrom }) : r)),
    );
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

  protected addRow(known: Partial<Row> = {}): Row {
    this.errors.set({});
    const row = { ...this.emptyRow(), ...known };
    this.rows.update((rows) => [...rows, row]);
    return row;
  }

  private emptyRow(): Row {
    return {
      id: this.nextId++,
      name: '',
      amount: '1',
      unit: 'ud',
      total: '',
      service: false,
      category: '',
      location: '',
      barcode: null,
      price: null,
      priceFrom: '',
      picture: null,
      fromCatalog: false,
      photo: null,
      declined: false,
    };
  }

  protected change(row: Row, change: Partial<Row>): void {
    this.rows.update((rows) =>
      rows.map((r) => (r.id === row.id ? repriced(r, { ...r, ...change }) : r)),
    );
  }

  /** Lo escrito a mano manda sobre el precio que se sabía. */
  protected pay(row: Row, total: string): void {
    this.change(row, { total, price: null, priceFrom: '' });
  }

  protected togglePlace(row: Row): void {
    this.placing.update((id) => (id === row.id ? null : row.id));
  }

  protected readonly placeOf = placeOf;

  protected remove(row: Row): void {
    // Los errores van por posición: al quitar una línea dejarían de señalar la suya.
    this.errors.set({});
    this.rows.update((rows) => rows.filter((r) => r.id !== row.id));
  }

  protected errorOf(index: number, field: string): string | undefined {
    return this.errors()[`lines[${index}].${field}`];
  }

  protected errorsOf(index: number): string {
    return ['name', 'quantity', 'unit', 'total', 'category', 'location']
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
    const mode = this.mode();
    const file = this.keep() ? this.file() : null;
    const rows = this.rows();
    this.shopping
      .record(this.spaceId(), {
        merchant: this.merchant().trim() || null,
        purchasedOn: this.day(),
        counted: mode === 'spend',
        stocked: mode !== 'note',
        lines,
        code: this.code(),
      })
      .pipe(
        // Las compras ya están guardadas: si falla una foto se avisa, porque repetirlo todo las duplicaría.
        switchMap((purchases) =>
          concat(this.keepReceipt(file, purchases), ...this.keepPictures(rows, purchases)).pipe(
            toArray(),
          ),
        ),
      )
      .subscribe({
        next: (photoProblems) => {
          this.busy.set(false);
          this.result.set(
            {
              spend: `Guardado: ${this.count()}, dentro del presupuesto de ${this.month()}.`,
              have: `Guardado: ${this.count()} en tu almacén. El presupuesto no cambia.`,
              note: `Guardado: ${this.count()} como referencia. El presupuesto y las cantidades no cambian.`,
            }[mode],
          );
          this.problem.set(photoProblems.join(' ') || null);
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

  /** Emite solo si algo va mal: el aviso. */
  private keepReceipt(file: File | null, purchases: Purchase[]): Observable<string> {
    if (!file) return EMPTY;
    const purchaseIds = purchases.map((purchase) => purchase.id);
    return this.receipts.add(this.spaceId(), file, { purchaseIds }).pipe(
      ignoreElements(),
      catchError((err) =>
        of(
          `La foto del tique no se guardó: ${toUiProblem(err).message} Puedes añadirla desde «Comprado».`,
        ),
      ),
    );
  }

  /** Las compras vienen en el mismo orden que las líneas. */
  private keepPictures(rows: Row[], purchases: Purchase[]): Observable<string>[] {
    return rows.map((row, i) => {
      const itemId = purchases[i]?.itemId;
      if (!itemId) return EMPTY;
      // Si no, la app se la buscaría después.
      if (row.declined)
        return this.items.removePhoto(itemId).pipe(
          ignoreElements(),
          catchError(() => EMPTY),
        );
      if (!row.picture) return EMPTY;
      return this.items.putPhoto(itemId, row.picture, row.fromCatalog).pipe(
        ignoreElements(),
        catchError((err) =>
          of(
            `La foto de ${row.name} no se guardó: ${toUiProblem(err).message} Puedes ponerla desde su ficha.`,
          ),
        ),
      );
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
    this.currentId.set(null);
    this.placing.set(null);
    this.total.set(null);
    this.merchant.set('');
    this.day.set(this.today);
    this.mode.set('spend');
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
    this.step.set(this.rows().length > 0 ? 'review' : 'pick');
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
        category: row.service ? null : asKnown(row.category, this.categories()),
        location: row.service ? null : asKnown(row.location, this.locations()),
        barcode: row.service ? null : row.barcode,
      };
    });
    this.errors.set(errors);
    const valid = Object.keys(errors).length === 0;
    this.problem.set(valid ? null : 'Revisa las líneas marcadas.');
    return valid ? lines : null;
  }
}

const placeOf = ({ category, location }: { category: string; location: string }): string =>
  [category, location].filter((text) => text.trim()).join(' · ');

/** Al cambiar la cantidad, el importe la sigue; al pasar de unidades a kilos, el precio ya no vale. */
function repriced(before: Row, row: Row): Row {
  return INPUT_UNITS[before.unit].unit === INPUT_UNITS[row.unit].unit
    ? withTotal(row)
    : { ...row, price: null, priceFrom: '' };
}

/** El importe que sale del precio, si se sabe. */
function withTotal(row: Row): Row {
  const quantity = parseAmount(row.amount, row.unit);
  return row.price === null || !quantity
    ? row
    : { ...row, total: toPrice(costOf(row.price, quantity, INPUT_UNITS[row.unit].unit)) };
}

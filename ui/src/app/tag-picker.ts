import { ChangeDetectionStrategy, Component, computed, input, model } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { asKnown } from './categories';
import { sameText } from './pictogram';
import { QuickPicks } from './quick-picks';

/** Las etiquetas de algo: se escriben o se tocan las que ya hay. La primera es la que lo agrupa. */
@Component({
  selector: 'ht-tag-picker',
  imports: [QuickPicks, ReactiveFormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="tags">
      @for (tag of tags(); track tag; let first = $first) {
        <span class="tag" [class.main]="first">
          {{ tag }}
          <button type="button" [attr.aria-label]="'Quitar la etiqueta ' + tag" (click)="drop(tag)">
            ✕
          </button>
        </span>
      }
      <input
        [formControl]="text"
        maxlength="80"
        autocomplete="off"
        enterkeyhint="done"
        aria-label="Etiquetas"
        [placeholder]="tags().length ? 'Otra etiqueta' : 'Ej.: ' + example()"
        (keydown.enter)="$event.preventDefault(); commit()"
        (keydown.,)="$event.preventDefault(); commit()"
      />
    </div>
    <ht-quick-picks
      label="Etiquetas en uso"
      [control]="text"
      [values]="left()"
      (picked)="add($event)"
    />
  `,
  styles: `
    :host {
      display: block;
    }
    .tags {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      margin-bottom: 8px;
      padding: 6px;
      border: 1px solid var(--ht-color-border);
      border-radius: 14px;
      background: var(--ht-color-surface-muted);
    }
    .tags:focus-within {
      border-color: var(--ht-color-primary);
      box-shadow: var(--ht-focus-ring);
    }
    .tag {
      display: inline-flex;
      align-items: center;
      padding-left: 12px;
      border-radius: 10px;
      background: var(--ht-color-primary-soft);
      font-size: 0.92rem;
      overflow-wrap: anywhere;
    }
    .main {
      color: var(--ht-color-text-on-primary);
      background: var(--ht-color-primary);
      font-weight: 600;
    }
    .tag button {
      min-width: 32px;
      min-height: 32px;
      border: 0;
      color: inherit;
      background: none;
      cursor: pointer;
    }
    .tags input,
    .tags input:focus {
      box-shadow: none;
      flex: 1 1 110px;
      min-width: 0;
      min-height: 32px;
      padding: 0 8px;
      border: 0;
      outline: none;
      background: none;
      color: var(--ht-color-text);
    }
  `,
})
export class TagPicker {
  readonly tags = model.required<string[]>();
  /** Las que se ofrecen para elegir con un toque. */
  readonly known = input<string[]>([]);
  readonly example = input('Comida');

  protected readonly text = new FormControl('', { nonNullable: true });
  protected readonly left = computed(() =>
    this.known().filter((name) => !this.tags().some((tag) => sameText(tag, name))),
  );

  /** Lo que quede escrito también cuenta: al guardar no hace falta pulsar antes Intro. */
  commit(): string[] {
    this.add(this.text.value);
    return this.tags();
  }

  protected add(text: string): void {
    const tag = asKnown(text, this.known());
    if (tag && !this.tags().some((other) => sameText(other, tag))) {
      this.tags.update((tags) => [...tags, tag]);
    }
    this.text.setValue('');
  }

  protected drop(tag: string): void {
    this.tags.update((tags) => tags.filter((other) => other !== tag));
  }
}

import { Component, inject, linkedSignal, signal } from '@angular/core';
import { form, FormField, FormRoot, max, min, validate } from '@angular/forms/signals';
import { RouterLink } from '@angular/router';
import { ProducerSettings, SETTING_LIMITS } from '../producer/producer-settings';
import { ProducerService } from '../producer/producer.service';

const FIELDS: { key: keyof ProducerSettings; label: string }[] = [
  { key: 'instrumentCount', label: 'Instrument count' },
  { key: 'updatesPerBatch', label: 'Updates per batch' },
  { key: 'batchIntervalMs', label: 'Batch interval (ms)' },
];

@Component({
  imports: [FormField, FormRoot, RouterLink],
  selector: 'app-settings',
  styleUrl: './settings.scss',
  templateUrl: './settings.html',
})
export class Settings {
  protected readonly producer = inject(ProducerService);
  private readonly model = signal(this.producer.settings());

  protected readonly fields = FIELDS;
  protected readonly limits = SETTING_LIMITS;
  protected readonly form = form(
    this.model,
    (path) => {
      for (const { key } of FIELDS) {
        min(path[key], SETTING_LIMITS[key].min);
        max(path[key], SETTING_LIMITS[key].max);
        // Also rejects an empty field, which min and max let through.
        validate(path[key], ({ value }) =>
          Number.isInteger(value()) ? undefined : { kind: 'integer' },
        );
      }
    },
    {
      submission: {
        action: async () => {
          this.producer.apply(this.model());
          this.applied.set(true);
        },
        onInvalid: (root) => root().errorSummary()[0].fieldTree().focusBoundControl(),
      },
    },
  );
  // Any edit after Apply hides the confirmation, because the new values are not running yet.
  protected readonly applied = linkedSignal({ source: this.model, computation: () => false });
}

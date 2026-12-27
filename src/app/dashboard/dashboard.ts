import { CurrencyPipe, DatePipe, DecimalPipe, TitleCasePipe } from '@angular/common';
import { Component, inject } from '@angular/core';
import { ProducerService } from '../producer/producer.service';

@Component({
  imports: [CurrencyPipe, DatePipe, DecimalPipe, TitleCasePipe],
  selector: 'app-dashboard',
  styleUrl: './dashboard.scss',
  templateUrl: './dashboard.html',
})
export class Dashboard {
  protected readonly producer = inject(ProducerService);
}

import { Pipe, PipeTransform } from '@angular/core';

@Pipe({
  name: 'currencyIls',
  standalone: true,
  pure: true
})
export class CurrencyIlsPipe implements PipeTransform {
  transform(value: number | null | undefined, showDecimals = false): string {
    if (value == null) return '₪0';
    const formatted = showDecimals
      ? value.toFixed(2)
      : Math.round(value).toString();
    const withCommas = formatted.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return `₪${withCommas}`;
  }
}

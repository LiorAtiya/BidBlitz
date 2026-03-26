import {
  Directive,
  Input,
  OnChanges,
  SimpleChanges,
  ElementRef,
  inject
} from '@angular/core';

@Directive({
  selector: '[appPulseOnChange]',
  standalone: true
})
export class PulseOnChangeDirective implements OnChanges {
  @Input('appPulseOnChange') value: unknown;
  @Input() pulseClass = 'animate-flash-green';

  private readonly el = inject(ElementRef);
  private isFirst = true;

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['value'] && !this.isFirst) {
      this.triggerPulse();
    }
    this.isFirst = false;
  }

  private triggerPulse(): void {
    const element = this.el.nativeElement as HTMLElement;
    element.classList.remove(this.pulseClass);
    // Force reflow to restart animation
    void element.offsetWidth;
    element.classList.add(this.pulseClass);
    setTimeout(() => {
      element.classList.remove(this.pulseClass);
    }, 800);
  }
}

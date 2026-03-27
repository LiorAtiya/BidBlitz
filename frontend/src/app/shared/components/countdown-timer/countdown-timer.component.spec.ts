import { ComponentFixture, TestBed, fakeAsync, tick, discardPeriodicTasks } from '@angular/core/testing';
import { CountdownTimerComponent } from './countdown-timer.component';

describe('CountdownTimerComponent', () => {
  let fixture: ComponentFixture<CountdownTimerComponent>;
  let component: CountdownTimerComponent;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CountdownTimerComponent]
    }).compileComponents();

    fixture = TestBed.createComponent(CountdownTimerComponent);
    component = fixture.componentInstance;
  });

  afterEach(() => fixture.destroy());

  // ─── Test 9 ───────────────────────────────────────────────────────────────
  it('should display "00:00" and mark as ended when endTime is in the past', fakeAsync(() => {
    component.endTime = Date.now() - 5000;
    fixture.detectChanges();
    tick(0);

    expect(component.displayTime).toBe('00:00');
    expect(component.isEnded).toBeTrue();
    expect(component.isUrgent).toBeFalse();

    discardPeriodicTasks();
  }));

  // ─── Test 10 ──────────────────────────────────────────────────────────────
  it('should display correct mm:ss format for future endTime', fakeAsync(() => {
    component.endTime = Date.now() + 125000; // 2 min 5 sec
    fixture.detectChanges();
    tick(0);

    expect(component.displayTime).toMatch(/^02:0[45]$/);
    expect(component.isEnded).toBeFalse();

    discardPeriodicTasks();
  }));

  // ─── Test 11 ──────────────────────────────────────────────────────────────
  it('should set isUrgent when under 30 seconds remain', fakeAsync(() => {
    component.endTime = Date.now() + 25000;
    fixture.detectChanges();
    tick(0);

    expect(component.isUrgent).toBeTrue();

    discardPeriodicTasks();
  }));

  // ─── Test 12 ──────────────────────────────────────────────────────────────
  it('should emit expired event exactly once when countdown reaches zero', fakeAsync(() => {
    let expiredCount = 0;
    component.endTime = Date.now() + 2000;
    component.expired.subscribe(() => expiredCount++);
    fixture.detectChanges();

    tick(3000);

    expect(expiredCount).toBe(1);

    discardPeriodicTasks();
  }));

  // ─── Test 13 ──────────────────────────────────────────────────────────────
  it('should emit urgencyChange(true) when countdown enters urgent zone', fakeAsync(() => {
    const urgencyValues: boolean[] = [];
    component.endTime = Date.now() + 31000; // starts non-urgent
    component.urgencyChange.subscribe(v => urgencyValues.push(v));
    fixture.detectChanges();
    tick(0);   // first tick — not urgent
    tick(3000); // now under 30s

    expect(urgencyValues).toContain(true);

    discardPeriodicTasks();
  }));
});

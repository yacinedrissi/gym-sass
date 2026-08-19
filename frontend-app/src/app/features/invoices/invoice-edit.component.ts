import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormArray, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatNativeDateModule } from '@angular/material/core';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatAutocompleteModule } from '@angular/material/autocomplete';
import { MatSnackBar } from '@angular/material/snack-bar';
import { debounceTime, Subject, switchMap } from 'rxjs';
import { InvoiceApi } from '@core/services/invoice.api';
import { TranslatePipe } from '@core/i18n/translate.pipe';
import { MemberApi } from '@core/services/member.api';
import { Member } from '@core/models/models';

interface LineRow {
  description: string;
  quantity: number;
  unitPrice: number;
  taxRate: number;
}

@Component({
  selector: 'app-invoice-edit',
  standalone: true,
  imports: [
    CommonModule, ReactiveFormsModule,
    MatFormFieldModule, MatInputModule, MatSelectModule,
    MatDatepickerModule, MatNativeDateModule, MatIconModule,
    MatProgressSpinnerModule, MatAutocompleteModule, TranslatePipe],
  template: `
    <div class="p-6 max-w-[1100px] mx-auto pb-32">

      <header class="flex items-end justify-between mb-6">
        <div>
          <p class="text-xs font-mono uppercase tracking-[0.25em] text-[var(--accent)] mb-2">
            // {{ isEdit() ? 'Edit Invoice' : 'New Invoice' }}
          </p>
          <h1 class="font-bold text-4xl">
            @if (isEdit()) {
              {{ invoiceNumber() }}
            } @else {
              CUSTOM BILL.
            }
          </h1>
        </div>
        <button class="btn" (click)="cancel()">{{ "common.cancel" | t }}</button>
      </header>

      @if (loading()) {
        <div class="flex justify-center py-20"><mat-spinner diameter="40"></mat-spinner></div>
      } @else {
        <form [formGroup]="form" class="space-y-1">

          <!-- Top: member, dates, currency, locale -->
          <div class="bg-white border border-[var(--border)] p-5 grid lg:grid-cols-2 gap-4">
            <div class="lg:col-span-2">
              <p class="text-xs font-mono uppercase tracking-widest text-[var(--text-muted)] mb-2">
                Member (recipient)
              </p>
              <mat-form-field appearance="outline">
                <mat-label>{{ "invoices.dialog.search_member" | t }}</mat-label>
                <input matInput type="text" [matAutocomplete]="memberAuto"
                       [value]="memberDisplay()"
                       (input)="onMemberInput($event)"
                       [readonly]="isEdit()" required>
                <mat-icon matSuffix>search</mat-icon>
                <mat-autocomplete #memberAuto="matAutocomplete" (optionSelected)="onMemberPick($event.option.value)">
                  @for (m of memberSuggestions(); track m.id) {
                    <mat-option [value]="m">
                      <span class="font-mono text-xs text-[var(--text-muted)]">{{ m.memberCode }}</span>
                      &nbsp;{{ m.firstName }} {{ m.lastName }}
                      @if (m.email) { <span class="text-[var(--text-muted)]"> · {{ m.email }}</span> }
                    </mat-option>
                  }
                </mat-autocomplete>
              </mat-form-field>
            </div>

            <mat-form-field appearance="outline">
              <mat-label>{{ "invoices.col.issued" | t }}</mat-label>
              <input matInput [matDatepicker]="issued" formControlName="issuedAt" required>
              <mat-datepicker-toggle matIconSuffix [for]="issued"></mat-datepicker-toggle>
              <mat-datepicker #issued></mat-datepicker>
            </mat-form-field>

            <mat-form-field appearance="outline">
              <mat-label>{{ "invoices.col.due" | t }}</mat-label>
              <input matInput [matDatepicker]="due" formControlName="dueAt">
              <mat-datepicker-toggle matIconSuffix [for]="due"></mat-datepicker-toggle>
              <mat-datepicker #due></mat-datepicker>
            </mat-form-field>

            <mat-form-field appearance="outline">
              <mat-label>{{ "common.currency" | t }}</mat-label>
              <mat-select formControlName="currency" required>
                <mat-option value="MAD">MAD</mat-option>
                <mat-option value="EUR">EUR</mat-option>
                <mat-option value="USD">USD</mat-option>
                <mat-option value="GBP">GBP</mat-option>
              </mat-select>
            </mat-form-field>

            <mat-form-field appearance="outline">
              <mat-label>PDF language</mat-label>
              <mat-select formControlName="locale" required>
                <mat-option value="en">English</mat-option>
                <mat-option value="fr">Français</mat-option>
                <mat-option value="ar">العربية (RTL)</mat-option>
              </mat-select>
            </mat-form-field>
          </div>

          <!-- Billed to overrides -->
          <div class="bg-white border border-[var(--border)] p-5">
            <p class="text-xs font-mono uppercase tracking-widest text-[var(--text-muted)] mb-3">
              Billed to (snapshot — overrides member info on the PDF)
            </p>
            <div class="grid lg:grid-cols-2 gap-3">
              <mat-form-field appearance="outline">
                <mat-label>{{ 'invoice.name_on' | t }}</mat-label>
                <input matInput formControlName="billedToName">
              </mat-form-field>
              <mat-form-field appearance="outline">
                <mat-label>{{ "common.email" | t }}</mat-label>
                <input matInput type="email" formControlName="billedToEmail">
              </mat-form-field>
              <mat-form-field appearance="outline" class="lg:col-span-2">
                <mat-label>{{ "settings.gym.address" | t }}</mat-label>
                <input matInput formControlName="billedToAddress">
              </mat-form-field>
              <mat-form-field appearance="outline">
                <mat-label>Tax ID / ICE</mat-label>
                <input matInput formControlName="billedToTaxId">
              </mat-form-field>
            </div>
          </div>

          <!-- Line items -->
          <div class="bg-white border border-[var(--border)]">
            <div class="px-5 py-3 border-b border-[var(--border)] flex items-center justify-between">
              <p class="text-xs font-mono uppercase tracking-widest text-[var(--text-muted)]">
                Line items
              </p>
              <button type="button" (click)="addLine()" class="text-sm font-mono uppercase tracking-widest text-[var(--accent)] hover:text-[var(--text)] flex items-center gap-1">
                <mat-icon class="text-base">add</mat-icon> Add row
              </button>
            </div>

            <div class="hidden md:grid grid-cols-12 gap-3 px-5 py-2 bg-[var(--border)] text-[10px] font-mono uppercase tracking-widest text-[var(--text-muted)]">
              <div class="col-span-5">{{ 'invoice.col.description' | t }}</div>
              <div class="col-span-2 text-right">{{ 'invoice.col.qty' | t }}</div>
              <div class="col-span-2 text-right">{{ 'invoice.unit_price' | t }}</div>
              <div class="col-span-1 text-right">Tax %</div>
              <div class="col-span-1 text-right">{{ 'invoice.col.total' | t }}</div>
              <div class="col-span-1"></div>
            </div>

            <div formArrayName="lineItems" class="divide-y divide-[var(--border)]">
              @for (group of lineItems.controls; track $index; let i = $index) {
                <div [formGroupName]="i" class="grid grid-cols-12 gap-3 px-5 py-3 items-start">
                  <mat-form-field appearance="outline" class="col-span-12 md:col-span-5">
                    <input matInput formControlName="description" placeholder="What's being billed?" required>
                  </mat-form-field>
                  <mat-form-field appearance="outline" class="col-span-4 md:col-span-2">
                    <input matInput type="number" formControlName="quantity" step="0.01" min="0.001" required class="text-right">
                  </mat-form-field>
                  <mat-form-field appearance="outline" class="col-span-4 md:col-span-2">
                    <input matInput type="number" formControlName="unitPrice" step="0.01" min="0" required class="text-right">
                  </mat-form-field>
                  <mat-form-field appearance="outline" class="col-span-2 md:col-span-1">
                    <input matInput type="number" formControlName="taxRate" step="0.5" min="0" max="100" class="text-right">
                  </mat-form-field>
                  <div class="col-span-1 text-right font-mono py-3 self-center">
                    {{ lineTotal(i) | number:'1.2-2' }}
                  </div>
                  <div class="col-span-1 text-right self-center">
                    @if (lineItems.length > 1) {
                      <button type="button" (click)="removeLine(i)" class="text-[var(--text-muted)] hover:text-[var(--accent)]">
                        <mat-icon>close</mat-icon>
                      </button>
                    }
                  </div>
                </div>
              }
            </div>
          </div>

          <!-- Discount + totals -->
          <div class="bg-white border border-[var(--border)] p-5 grid md:grid-cols-2 gap-6">
            <div>
              <mat-form-field appearance="outline">
                <mat-label>Discount (fixed amount)</mat-label>
                <input matInput type="number" formControlName="discount" step="0.01" min="0">
                <span matTextSuffix class="text-[var(--text-muted)] font-mono text-sm">{{ form.controls.currency.value }}</span>
              </mat-form-field>
            </div>
            <div class="font-mono text-sm space-y-2 self-end">
              <div class="flex justify-between">
                <span class="text-[var(--text-muted)] uppercase tracking-widest text-xs">{{ 'invoice.subtotal' | t }}</span>
                <span>{{ subtotal() | number:'1.2-2' }} {{ form.controls.currency.value }}</span>
              </div>
              <div class="flex justify-between">
                <span class="text-[var(--text-muted)] uppercase tracking-widest text-xs">{{ 'invoice.tax' | t }}</span>
                <span>{{ taxTotal() | number:'1.2-2' }} {{ form.controls.currency.value }}</span>
              </div>
              @if (form.controls.discount.value && form.controls.discount.value > 0) {
                <div class="flex justify-between">
                  <span class="text-[var(--text-muted)] uppercase tracking-widest text-xs">{{ 'invoice.discount' | t }}</span>
                  <span>-{{ form.controls.discount.value | number:'1.2-2' }} {{ form.controls.currency.value }}</span>
                </div>
              }
              <div class="flex justify-between bg-[var(--text)] text-[var(--bg-elevated)] -mx-5 px-5 py-3 mt-3">
                <span class="font-semibold tracking-tight text-lg">TOTAL</span>
                <span class="font-semibold tracking-tight text-lg">{{ grandTotal() | number:'1.2-2' }} {{ form.controls.currency.value }}</span>
              </div>
            </div>
          </div>

          <!-- Notes / terms -->
          <div class="bg-white border border-[var(--border)] p-5 grid md:grid-cols-2 gap-4">
            <mat-form-field appearance="outline">
              <mat-label>Notes (visible on PDF)</mat-label>
              <textarea matInput formControlName="notes" rows="3"></textarea>
            </mat-form-field>
            <mat-form-field appearance="outline">
              <mat-label>Terms (e.g. payment instructions)</mat-label>
              <textarea matInput formControlName="terms" rows="3"></textarea>
            </mat-form-field>
          </div>
        </form>

        <!-- Sticky save bar -->
        <div class="fixed bottom-0 left-64 right-0 bg-[var(--text)] text-[var(--bg-elevated)] border-t-2 border-[var(--accent)] px-6 py-4 flex items-center justify-between">
          <div class="text-sm font-mono">
            <span class="text-[var(--text-muted)]">DRAFT TOTAL:</span>
            <span class="text-[var(--success)] ml-2 font-semibold tracking-tight text-xl">{{ grandTotal() | number:'1.2-2' }} {{ form.controls.currency.value }}</span>
          </div>
          <div class="flex gap-3">
            <button type="button" class="btn" (click)="cancel()">{{ 'common.cancel' | t }}</button>
            <button type="button" class="btn btn-primary flex items-center gap-2"
                    [disabled]="form.invalid || saving()" (click)="save(false)">
              @if (saving()) { <mat-spinner diameter="16"></mat-spinner> }
              <span>{{ isEdit() ? 'Save Changes' : 'Save as Draft' }}</span>
            </button>
            @if (!isEdit()) {
              <button type="button" class="btn" style="background:var(--success);color:var(--text)"
                      [disabled]="form.invalid || saving()" (click)="save(true)">
                <mat-icon>send</mat-icon>
                <span class="ml-1">Save & Issue</span>
              </button>
            }
          </div>
        </div>
      }
    </div>
  `,
})
export class InvoiceEditComponent implements OnInit {
  private fb = inject(FormBuilder);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private invoiceApi = inject(InvoiceApi);
  private memberApi = inject(MemberApi);
  private snack = inject(MatSnackBar);

  id = signal<string | null>(null);
  isEdit = computed(() => !!this.id());
  invoiceNumber = signal('');
  loading = signal(false);
  saving = signal(false);

  selectedMember = signal<Member | null>(null);
  memberDisplay = computed(() => {
    const m = this.selectedMember();
    return m ? `${m.firstName} ${m.lastName} (${m.memberCode})` : '';
  });
  memberSuggestions = signal<Member[]>([]);
  private memberSearch = new Subject<string>();

  form = this.fb.nonNullable.group({
    memberId: ['', Validators.required],
    currency: ['MAD', Validators.required],
    locale: ['fr' as 'en' | 'fr' | 'ar', Validators.required],
    issuedAt: [new Date() as Date | null, Validators.required],
    dueAt: [null as Date | null],
    billedToName: [''],
    billedToEmail: [''],
    billedToAddress: [''],
    billedToTaxId: [''],
    discount: [0],
    notes: [''],
    terms: [''],
    lineItems: this.fb.array([this.makeLineItem()]),
  });

  get lineItems(): FormArray<FormGroup> {
    return this.form.controls.lineItems as FormArray<FormGroup>;
  }

  ngOnInit(): void {
    this.memberSearch.pipe(
      debounceTime(250),
      switchMap(q => this.memberApi.list({ search: q, size: 8 })),
    ).subscribe(p => this.memberSuggestions.set(p.content));

    const idParam = this.route.snapshot.paramMap.get('id');
    if (idParam) {
      this.id.set(idParam);
      this.loadInvoice(idParam);
    }
  }

  loadInvoice(id: string): void {
    this.loading.set(true);
    this.invoiceApi.get(id).subscribe(inv => {
      this.invoiceNumber.set(inv.invoiceNumber);
      this.form.patchValue({
        memberId: inv.memberId,
        currency: inv.currency,
        locale: inv.locale,
        issuedAt: inv.issuedAt ? new Date(inv.issuedAt) : null,
        dueAt: inv.dueAt ? new Date(inv.dueAt) : null,
        billedToName: inv.billedToName ?? '',
        billedToEmail: inv.billedToEmail ?? '',
        billedToAddress: inv.billedToAddress ?? '',
        billedToTaxId: inv.billedToTaxId ?? '',
        discount: inv.discount,
        notes: inv.notes ?? '',
        terms: inv.terms ?? '',
      });

      this.lineItems.clear();
      for (const li of inv.lineItems) {
        this.lineItems.push(this.makeLineItem(li.description, li.quantity, li.unitPrice, li.taxRate));
      }

      // Fetch member to display name
      this.memberApi.get(inv.memberId).subscribe(m => this.selectedMember.set(m));
      this.loading.set(false);
    });
  }

  makeLineItem(description = '', quantity = 1, unitPrice = 0, taxRate = 0): FormGroup {
    return this.fb.nonNullable.group({
      description: [description, Validators.required],
      quantity: [quantity, [Validators.required, Validators.min(0.001)]],
      unitPrice: [unitPrice, [Validators.required, Validators.min(0)]],
      taxRate: [taxRate ?? 0, [Validators.min(0), Validators.max(100)]],
    });
  }

  addLine(): void { this.lineItems.push(this.makeLineItem()); }
  removeLine(i: number): void {
    if (this.lineItems.length > 1) this.lineItems.removeAt(i);
  }

  onMemberInput(e: Event): void {
    const v = (e.target as HTMLInputElement).value;
    this.memberSearch.next(v);
  }

  onMemberPick(m: Member): void {
    this.selectedMember.set(m);
    this.form.patchValue({
      memberId: m.id,
      billedToName: this.form.controls.billedToName.value || `${m.firstName} ${m.lastName}`,
      billedToEmail: this.form.controls.billedToEmail.value || m.email || '',
      billedToAddress: this.form.controls.billedToAddress.value || m.address || '',
    });
  }

  // ---- live totals (signals computed by reading raw form values) -------

  lineTotal(i: number): number {
    const v = this.lineItems.at(i).getRawValue();
    const sub = (Number(v['quantity']) || 0) * (Number(v['unitPrice']) || 0);
    const tax = sub * ((Number(v['taxRate']) || 0) / 100);
    return Math.round((sub + tax) * 100) / 100;
  }

  subtotal(): number {
    return this.lineItems.controls.reduce((acc, ctrl) => {
      const v = ctrl.getRawValue();
      return acc + (Number(v['quantity']) || 0) * (Number(v['unitPrice']) || 0);
    }, 0);
  }

  taxTotal(): number {
    return this.lineItems.controls.reduce((acc, ctrl) => {
      const v = ctrl.getRawValue();
      const sub = (Number(v['quantity']) || 0) * (Number(v['unitPrice']) || 0);
      return acc + sub * ((Number(v['taxRate']) || 0) / 100);
    }, 0);
  }

  grandTotal(): number {
    const total = this.subtotal() + this.taxTotal() - (Number(this.form.controls.discount.value) || 0);
    return Math.max(0, Math.round(total * 100) / 100);
  }

  // ---- save -------------------------------------------------------------

  save(thenIssue: boolean): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.saving.set(true);
    const v = this.form.getRawValue();
    const payload = {
      memberId: v.memberId,
      currency: v.currency,
      locale: v.locale,
      issuedAt: this.dateString(v.issuedAt),
      dueAt: v.dueAt ? this.dateString(v.dueAt) : undefined,
      billedToName: v.billedToName || undefined,
      billedToEmail: v.billedToEmail || undefined,
      billedToAddress: v.billedToAddress || undefined,
      billedToTaxId: v.billedToTaxId || undefined,
      discount: Number(v.discount) || 0,
      notes: v.notes || undefined,
      terms: v.terms || undefined,
      lineItems: v.lineItems.map(li => ({
        description: li['description'],
        quantity: Number(li['quantity']),
        unitPrice: Number(li['unitPrice']),
        taxRate: Number(li['taxRate']) || 0,
      })),
    };

    const op$ = this.id()
      ? this.invoiceApi.update(this.id()!, payload)
      : this.invoiceApi.create(payload as any);

    op$.subscribe({
      next: (saved) => {
        if (thenIssue && !this.id()) {
          this.invoiceApi.issue(saved.id).subscribe({
            next: () => {
              this.saving.set(false);
              this.snack.open(`Invoice ${saved.invoiceNumber} issued.`, 'OK', { duration: 3000 });
              this.router.navigate(['/invoices', saved.id]);
            },
            error: () => {
              this.saving.set(false);
              this.router.navigate(['/invoices', saved.id]);
            },
          });
        } else {
          this.saving.set(false);
          this.snack.open('Invoice saved.', 'OK', { duration: 2500 });
          this.router.navigate(['/invoices', saved.id]);
        }
      },
      error: () => this.saving.set(false),
    });
  }

  private dateString(d: Date | null): string {
    if (!d) return '';
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  }

  cancel(): void {
    this.router.navigate(['/invoices']);
  }
}

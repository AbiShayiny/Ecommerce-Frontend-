import { Component, DestroyRef, computed, effect, inject, signal, untracked } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { PublicCategoriesService, PublicCategory } from '../../../../core/api/public-categories.service';
import { SupplierProductsApi } from '../../../../core/api/supplier-products-api';
import { SupplierOrdersApi } from '../../../../core/api/supplier-orders-api';
import { SupplierProfileApi } from '../../../../core/api/supplier-profile-api';
import { AccountProfileService } from '../../../../core/services/account-profile.service';
import { AuthService } from '../../../../core/services/auth.service';

type Metric = { label: string; query: Record<string,string | number>; count: number | null; state: 'loading' | 'ready' | 'error' };
@Component({ selector: 'app-supplier-dashboard', standalone: true, imports: [RouterLink], templateUrl: './dashboard.html', styleUrl: './dashboard.scss' })
export class SupplierDashboardComponent {
  private readonly ordersApi = inject(SupplierOrdersApi); private readonly api = inject(SupplierProductsApi); private readonly supplierApi = inject(SupplierProfileApi); private readonly categoriesApi = inject(PublicCategoriesService); private readonly auth = inject(AuthService); private readonly destroy = inject(DestroyRef); protected readonly account = inject(AccountProfileService);
  private generation = 0; private countsRead = 0; private categoriesRead = 0; private ordersRead = 0;
  protected readonly metrics = signal<Metric[]>([]); protected readonly categories = signal<{id:number; name:string}[]>([]); protected readonly categoriesState = signal<'loading'|'ready'|'error'>('error');
  private readonly orderSnapshot=signal<{version:number;count:number}|null>(null); protected readonly orderCount=computed(()=>{const value=this.orderSnapshot();return this.auth.isApprovedSupplier() && value?.version===this.auth.sessionVersion()?value.count:null;}); protected readonly orderState=signal<'loading'|'ready'|'error'>('error');
  constructor() { effect(() => { this.auth.sessionVersion(); const allowed = this.auth.isApprovedSupplier(); this.generation++; this.countsRead++; this.categoriesRead++; this.ordersRead++; this.orderSnapshot.set(null); this.orderState.set('error'); this.metrics.set([]); this.categories.set([]); this.categoriesState.set('error'); if (allowed) untracked(() => { this.loadCounts(); this.loadCategories(); this.loadOrders(); }); }); this.destroy.onDestroy(() => this.generation++); }
  private valid(g: number, version: number): boolean { return !this.destroy.destroyed && g === this.generation && version === this.auth.sessionVersion() && this.auth.isApprovedSupplier(); }
  protected loadCounts(): void {
    if (!this.auth.isApprovedSupplier() || this.metrics().some(m => m.state === 'loading')) return;
    const g = this.generation, version = this.auth.sessionVersion(), request = ++this.countsRead;
    this.metrics.set([{label:'Total products',query:{},count:null,state:'loading'}, {label:'Draft products',query:{status:'Draft'},count:null,state:'loading'}, {label:'Published products',query:{status:'Published'},count:null,state:'loading'}, {label:'Suspended products',query:{moderationStatus:'Suspended'},count:null,state:'loading'}, {label:'In stock',query:{availability:'inStock'},count:null,state:'loading'}, {label:'Out of stock',query:{availability:'outOfStock'},count:null,state:'loading'}]);
    this.metrics().forEach((metric,index) => { this.api.list({page:1,pageSize:1,...metric.query}).pipe(takeUntilDestroyed(this.destroy)).subscribe({next: result => { if (!this.valid(g,version) || request !== this.countsRead) return; const count = result?.totalCount; this.metrics.update(items => items.map((item,i) => i === index ? {...item, count:Number.isSafeInteger(count) && count >= 0 ? count : null, state:Number.isSafeInteger(count) && count >= 0 ? 'ready' : 'error'} : item)); }, error: () => { if (this.valid(g,version) && request === this.countsRead) this.metrics.update(items => items.map((item,i) => i === index ? {...item,state:'error'} : item)); }}); });
  }
  protected loadCategories(): void { if (!this.auth.isApprovedSupplier() || this.categoriesState() === 'loading') return; const g = this.generation, version = this.auth.sessionVersion(), read = ++this.categoriesRead; this.categories.set([]); this.categoriesState.set('loading'); forkJoin({assigned:this.supplierApi.categories(), all:this.categoriesApi.list()}).pipe(takeUntilDestroyed(this.destroy)).subscribe({next: ({assigned,all}) => { if (!this.valid(g,version) || read !== this.categoriesRead) return; if (!Array.isArray(assigned?.categoryIds) || !assigned.categoryIds.every(id => Number.isInteger(id) && id > 0)) { this.categoriesState.set('error'); return; } const byId = new Map<number,PublicCategory>(all.map(c => [c.id,c])); this.categories.set(assigned.categoryIds.map(id => ({id,name:byId.get(id)?.name ?? `Category #${id} (unavailable)`}))); this.categoriesState.set('ready'); }, error: () => { if (this.valid(g,version) && read === this.categoriesRead) this.categoriesState.set('error'); }}); }
  protected loadOrders():void { if(!this.auth.isApprovedSupplier()||this.orderState()==='loading')return;const g=this.generation,v=this.auth.sessionVersion(),r=++this.ordersRead;this.orderSnapshot.set(null);this.orderState.set('loading');this.ordersApi.list({page:1,pageSize:1}).pipe(takeUntilDestroyed(this.destroy)).subscribe({next:value=>{if(!this.valid(g,v)||r!==this.ordersRead)return;const count=value?.totalCount;if(!Number.isSafeInteger(count)||count<0){this.orderState.set('error');return;}this.orderSnapshot.set({version:v,count});this.orderState.set('ready');},error:()=>{if(this.valid(g,v)&&r===this.ordersRead)this.orderState.set('error');}}); }
  protected reloadAccount(): void { this.account.refreshSupplier(this.auth.sessionVersion()); }
}

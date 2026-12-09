import { DestroyRef, Injectable, inject, signal } from '@angular/core';
import { MOCK_BIDDING_REQUESTS, MOCK_SUPPLIER_BIDS } from '../data/mock-data';
import {
  BiddingRequest,
  BiddingWindowStatus,
  CreateBuyerBiddingRequestInput,
  SupplierBidRecord,
  SupplierBidRankStatus,
  SupplierBidView,
} from '../models';
import { AuthService } from './auth.service';
import { CartService } from './cart.service';
import { CatalogService } from './catalog.service';
import { PortalService } from './portal.service';

export interface BidActionResult {
  ok: boolean;
  message: string;
  request?: BiddingRequest;
  bid?: SupplierBidRecord;
}

export const MIN_BIDDING_DURATION_MINUTES = 15;
export const MAX_BIDDING_DURATION_MINUTES = 360;

@Injectable({ providedIn: 'root' })
export class BiddingService {
  private readonly auth = inject(AuthService);
  private readonly catalog = inject(CatalogService);
  private readonly cart = inject(CartService);
  private readonly portal = inject(PortalService);
  private readonly destroyRef = inject(DestroyRef);

  /**
   * Mock competitive bidding store for frontend demonstration until backend
   * server-authoritative bidding APIs are integrated.
   */
  readonly requests = signal<BiddingRequest[]>([...MOCK_BIDDING_REQUESTS]);
  readonly supplierBids = signal<SupplierBidRecord[]>([...MOCK_SUPPLIER_BIDS]);

  /** Server-authoritative clock (ms) ticked every second for countdowns. */
  readonly serverNowMs = signal<number>(Date.now());

  constructor() {
    if (typeof window !== 'undefined') {
      const timer = window.setInterval(() => {
        this.serverNowMs.set(Date.now());
      }, 1000);
      this.destroyRef.onDestroy(() => window.clearInterval(timer));
    }
  }

  getActiveApprovedRequests(supplierId: string): BiddingRequest[] {
    if (!supplierId) return [];
    const now = this.serverNowMs();
    return this.requests().filter((req) => {
      if (!req.adminApproved) return false;
      const status = this.getWindowStatus(req, now);
      return status === 'Live' || status === 'Upcoming';
    });
  }

  getApprovedRequestById(requestId: string): BiddingRequest | undefined {
    const req = this.requests().find((r) => r.id === requestId);
    if (!req || !req.adminApproved) return undefined;
    return req;
  }

  getMyBids(supplierId: string): SupplierBidView[] {
    if (!supplierId) return [];
    const now = this.serverNowMs();
    const requestMap = new Map(this.requests().map((r) => [r.id, r]));

    return this.supplierBids()
      .filter((b) => b.supplierId === supplierId)
      .map((bid) => {
        const request = requestMap.get(bid.requestId);
        if (!request || !request.adminApproved) return null;
        const biddingStatus = this.getWindowStatus(request, now);
        const bidStatus: SupplierBidRankStatus =
          request.currentLowestBid !== null && bid.myCurrentBid <= request.currentLowestBid
            ? 'Lowest'
            : 'Not Lowest';
        const remainingTimeLabel = this.formatRemainingTime(request, now);
        const canRevise =
          biddingStatus === 'Live' &&
          (request.currentLowestBid === null || bid.myCurrentBid > request.currentLowestBid);

        return {
          bid,
          request,
          biddingStatus,
          bidStatus,
          remainingTimeLabel,
          canRevise,
        } satisfies SupplierBidView;
      })
      .filter((item): item is SupplierBidView => item !== null);
  }

  getMyBidForRequest(requestId: string, supplierId: string): SupplierBidRecord | undefined {
    return this.supplierBids().find(
      (b) => b.requestId === requestId && b.supplierId === supplierId,
    );
  }

  getWindowStatus(req: BiddingRequest, referenceMs = this.serverNowMs()): BiddingWindowStatus {
    const startMs = Date.parse(req.startDateTime);
    const endMs = Date.parse(req.endDateTime);
    if (Number.isNaN(startMs) || Number.isNaN(endMs)) return 'Completed';
    if (referenceMs < startMs) return 'Upcoming';
    if (referenceMs >= endMs) return 'Completed';
    return 'Live';
  }

  formatRemainingTime(req: BiddingRequest, referenceMs = this.serverNowMs()): string {
    const status = this.getWindowStatus(req, referenceMs);
    if (status === 'Completed') return 'Ended';

    const targetMs = status === 'Upcoming' ? Date.parse(req.startDateTime) : Date.parse(req.endDateTime);
    const diffSec = Math.max(0, Math.floor((targetMs - referenceMs) / 1000));
    const days = Math.floor(diffSec / 86400);
    const hours = Math.floor((diffSec % 86400) / 3600);
    const mins = Math.floor((diffSec % 3600) / 60);
    const secs = diffSec % 60;

    const pad = (n: number) => String(n).padStart(2, '0');
    const prefix = status === 'Upcoming' ? 'Starts in ' : '';
    if (days > 0) {
      return `${prefix}${days}d ${pad(hours)}h ${pad(mins)}m ${pad(secs)}s`;
    }
    return `${prefix}${pad(hours)}h ${pad(mins)}m ${pad(secs)}s`;
  }

  submitOrReviseBid(requestId: string, rawAmount: number): BidActionResult {
    const supplier = this.auth.currentSupplier();
    if (!supplier || !this.auth.isApprovedSupplier()) {
      return { ok: false, message: 'Only approved suppliers can participate in competitive bidding.' };
    }

    const req = this.getApprovedRequestById(requestId);
    if (!req) {
      return { ok: false, message: 'Bidding request not found or not approved by Admin.' };
    }

    const now = this.serverNowMs();
    const status = this.getWindowStatus(req, now);
    if (status !== 'Live') {
      return {
        ok: false,
        message:
          status === 'Upcoming'
            ? 'Bidding has not started yet.'
            : 'Bidding window has already ended.',
      };
    }

    const amount = Number(rawAmount);
    if (!Number.isFinite(amount) || amount <= 0) {
      return { ok: false, message: 'Enter a valid positive bid amount in LKR.' };
    }

    if (amount > req.maxBudget) {
      return {
        ok: false,
        message: `Bid cannot exceed the buyer's maximum budget of LKR ${req.maxBudget.toLocaleString()}.`,
      };
    }

    if (req.currentLowestBid !== null && amount >= req.currentLowestBid) {
      return {
        ok: false,
        message: `Your revised bid must be strictly lower than the current lowest bid (LKR ${req.currentLowestBid.toLocaleString()}).`,
      };
    }

    const existingBid = this.getMyBidForRequest(requestId, supplier.id);
    const roundedAmount = Math.round(amount);
    const submittedAt = new Date(now).toISOString();

    let updatedBid: SupplierBidRecord;
    if (existingBid) {
      updatedBid = {
        ...existingBid,
        myCurrentBid: roundedAmount,
        submittedAt,
      };
      this.supplierBids.update((list) =>
        list.map((b) => (b.id === existingBid.id ? updatedBid : b)),
      );
    } else {
      updatedBid = {
        id: `sup-bid-${Date.now()}`,
        requestId,
        supplierId: supplier.id,
        myCurrentBid: roundedAmount,
        submittedAt,
        selectionStatus: 'Pending',
      };
      this.supplierBids.update((list) => [updatedBid, ...list]);
    }

    const updatedRequest: BiddingRequest = {
      ...req,
      currentLowestBid: roundedAmount,
      totalBidderCount: existingBid ? req.totalBidderCount : req.totalBidderCount + 1,
    };

    this.requests.update((list) =>
      list.map((r) => (r.id === requestId ? updatedRequest : r)),
    );

    return {
      ok: true,
      message: existingBid
        ? `Revised bid of LKR ${roundedAmount.toLocaleString()} submitted. You currently hold the lowest bid.`
        : `Bid of LKR ${roundedAmount.toLocaleString()} submitted successfully.`,
      request: updatedRequest,
      bid: updatedBid,
    };
  }

  createBuyerBiddingRequest(input: CreateBuyerBiddingRequestInput): BidActionResult {
    const product = this.catalog.getProductById(input.productId);
    if (!product) {
      return { ok: false, message: 'Selected product could not be found.' };
    }

    const quantity = Math.floor(Number(input.quantity));
    if (!Number.isFinite(quantity) || quantity < 1) {
      return { ok: false, message: 'Please enter a valid quantity of at least 1.' };
    }

    const maxBudget = Number(input.maxBudget);
    if (!Number.isFinite(maxBudget) || maxBudget <= 0) {
      return { ok: false, message: 'Please enter a valid maximum budget in LKR.' };
    }

    if (input.condition !== 'New' && input.condition !== 'Used') {
      return { ok: false, message: 'Please select a required product condition (New or Used).' };
    }

    const additionalRequirements = (input.additionalRequirements ?? '').trim();
    if (additionalRequirements.length > 200) {
      return {
        ok: false,
        message: 'Additional requirements must not exceed 200 characters.',
      };
    }

    const branch = this.cart.branches().find(
      (b) =>
        b.id === input.collectionBranchId &&
        b.city.toLowerCase() === input.collectionDistrict.trim().toLowerCase(),
    );
    if (!branch) {
      return { ok: false, message: 'Please select a valid Click & Collect district and branch.' };
    }

    const startMs = Date.parse(input.startDateTime);
    if (Number.isNaN(startMs)) {
      return { ok: false, message: 'Please enter a valid start date and time.' };
    }

    const nowMs = this.serverNowMs();
    if (startMs <= nowMs) {
      return { ok: false, message: 'Bidding start date and time must be in the future.' };
    }

    const durationMinutes = Math.round(Number(input.durationMinutes));
    if (
      !Number.isFinite(durationMinutes) ||
      durationMinutes < MIN_BIDDING_DURATION_MINUTES ||
      durationMinutes > MAX_BIDDING_DURATION_MINUTES
    ) {
      return {
        ok: false,
        message: 'Bidding duration must be between 15 minutes and 6 hours (360 minutes).',
      };
    }

    const endMs = startMs + durationMinutes * 60 * 1000;
    const created: BiddingRequest = {
      id: `BID-REQ-${Date.now().toString().slice(-6)}`,
      productId: product.id,
      productName: product.name,
      category: product.categoryName,
      specifications: { ...product.specs },
      quantity,
      maxBudget: Math.round(maxBudget),
      condition: input.condition,
      preferredBrand: input.preferredBrand?.trim() || undefined,
      additionalRequirements: additionalRequirements || undefined,
      startDateTime: new Date(startMs).toISOString(),
      endDateTime: new Date(endMs).toISOString(),
      durationMinutes,
      collectionDistrict: branch.city,
      collectionBranchId: branch.id,
      collectionBranchName: branch.name,
      adminApproved: false,
      currentLowestBid: null,
      totalBidderCount: 0,
      createdByBuyerId: this.auth.currentBuyer()?.id,
    };

    this.requests.update((list) => [created, ...list]);
    this.portal.addNotification({
      recipientRole: 'admin',
      title: 'New Buyer Bidding Request',
      message: `A new competitive bidding request (${created.id}) for ${product.name} awaits Admin approval.`,
      type: 'info',
    });

    return {
      ok: true,
      message: 'Bidding request submitted for Admin approval.',
      request: created,
    };
  }
}


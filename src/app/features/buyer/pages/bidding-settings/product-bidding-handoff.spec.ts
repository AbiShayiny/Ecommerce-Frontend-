import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { describe, expect, it } from 'vitest';
import { BiddingSettingsApi } from '../../../../core/api/bidding-settings-api';
import { BuyerBiddingApi } from '../../../../core/api/buyer-bidding-api';
import { PublicCategoriesService } from '../../../../core/api/public-categories.service';
import { PublicProductsService } from '../../../../core/api/public-products.service';
import { AuthService } from '../../../../core/services/auth.service';
import { DevelopmentBiddingIntegration } from '../../../../core/services/development-bidding-integration';
import { BiddingSettingsComponent } from './bidding-settings';

describe('product bidding draft handoff',()=>{
  it('loads a public product and places its verified ID in the new draft',()=>{
    TestBed.configureTestingModule({imports:[BiddingSettingsComponent],providers:[provideRouter([]),
      {provide:ActivatedRoute,useValue:{snapshot:{queryParamMap:convertToParamMap({productId:'42'})}}},
      {provide:AuthService,useValue:{sessionVersion:()=>1,isBuyerSignedIn:()=>true}},
      {provide:BiddingSettingsApi,useValue:{get:()=>of({minimumDurationMinutes:60,maximumDurationMinutes:120,defaultDurationMinutes:60,awardWindowMinutes:60,allowScheduledBidding:true,allowExtensions:true})}},
      {provide:BuyerBiddingApi,useValue:{list:()=>of({items:[],page:1,pageSize:20,totalCount:0})}},
      {provide:PublicCategoriesService,useValue:{list:()=>of([])}},
      {provide:PublicProductsService,useValue:{detail:()=>of({id:42,categoryId:3,name:'Device'})}},
      {provide:DevelopmentBiddingIntegration,useValue:{}}]});
    const fixture=TestBed.createComponent(BiddingSettingsComponent);fixture.detectChanges();const component=fixture.componentInstance as any;
    expect(component.formOpen()).toBe(true);expect(component.draft.items[0].referenceProductId).toBe(42);expect(component.draft.items[0].categoryId).toBe(3);expect(component.draft.items[0].productName).toBe('Device');fixture.destroy();
  });
});

import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { ApiFleetComplianceService } from '../../../core/api/api-fleet-compliance.service';
import { LanguageService } from '../../../core/i18n';
import { SessionService } from '../../../core/services/session.service';
import { FleetReadinessComponent } from './fleet-readiness.component';

describe('Fleet readiness', () => {
  const rows = [
    {uuid:'d',kind:'driver',label:'QA Driver',state:'expired',ready:false,availability:'available',next_expiry:'2026-12-22',expiries:{licence:'2026-12-22'}},
    {uuid:'v',kind:'vehicle',label:'QA123',state:'expiring',ready:true,availability:'available',next_expiry:'2026-12-23',expiries:{rc:'2026-12-23'}},
    {uuid:'a',kind:'driver',label:'Assigned',state:'valid',ready:false,availability:'assigned',expiries:{},next_expiry:null}
  ];
  const setup = (role:string) => {
    const readiness = jasmine.createSpy().and.returnValue(of({today:'2026-12-23',warning_through:'2027-01-22',rows}));
    TestBed.configureTestingModule({providers:[provideRouter([]),
      {provide:SessionService,useValue:{role:()=>role,portal:()=>({basePath:'/'+role})}},
      {provide:LanguageService,useValue:{lang:()=> 'en'}},{provide:ApiFleetComplianceService,useValue:{readiness}}]});
    const f = TestBed.createComponent(FleetReadinessComponent);
    f.detectChanges();
    return {f,c:f.componentInstance,readiness};
  };
  it('counts overlapping warnings separately and excludes assigned assets from readiness', () => {
    const {c,f} = setup('transporter');
    expect(c.counts()).toEqual({all:3,ready:1,expiring:1,attention:1});
    expect(f.nativeElement.textContent).toContain('22/12/2026');
    expect(c.link(c.rows()[0])).toBe('/transporter/fleet/drivers/d');
    c.filter.set('ready');
    expect(c.link(c.visible()[0])).toBe('/transporter/fleet/v');
    c.kind.set('driver');
    expect(c.visible()).toEqual([]);
  });
  it('links to owner profiles, filters and clears stale data after failure', () => {
    const {c,readiness} = setup('truck-owner');
    expect(c.link(c.rows()[0])).toBe('/truck-owner/drivers/d');
    c.search.set('qa123');
    expect(c.link(c.visible()[0])).toBe('/truck-owner/vehicles/v');
    readiness.and.returnValue(throwError(()=>new Error('denied')));
    c.load();
    expect(c.failed()).toBeTrue();
    expect(c.rows()).toEqual([]);
  });
});

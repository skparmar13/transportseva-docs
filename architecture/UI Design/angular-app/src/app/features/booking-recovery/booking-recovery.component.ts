import { ChangeDetectionStrategy, Component, DestroyRef, effect, inject, input, output, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Observable, Subscription, finalize, forkJoin } from 'rxjs';
import { ApiBookingRecoveryService, AssignmentChange, RecoveryView } from '../../core/api/api-booking-recovery.service';
import { ApiMarketplaceService, ApiMarketplaceVehicle, ApiMarketplaceDriver } from '../../core/api/api-marketplace.service';
import { SessionService } from '../../core/services/session.service';
import { LanguageService } from '../../core/i18n';
import { apiErrorMessage } from '../../core/api/api-error';
import { formatDateTime } from '../../core/utils/date-format';
@Component({selector:'app-booking-recovery',standalone:true,imports:[FormsModule,RouterLink],templateUrl:'./booking-recovery.component.html',styleUrl:'../consignments/consignment.scss',changeDetection:ChangeDetectionStrategy.OnPush})
export class BookingRecoveryComponent {
 readonly bookingUuid=input.required<string>();readonly revision=input('');readonly changed=output<void>();
 private readonly api=inject(ApiBookingRecoveryService);private readonly fleet=inject(ApiMarketplaceService);private readonly destroy=inject(DestroyRef);private readonly lang=inject(LanguageService);private readonly session=inject(SessionService);
 readonly view=signal<RecoveryView|null>(null);readonly busy=signal('');readonly error=signal('');readonly notice=signal('');readonly vehicles=signal<ApiMarketplaceVehicle[]>([]);readonly drivers=signal<ApiMarketplaceDriver[]>([]);
 mode:'proposal'|'reaward'|null=null;form:Record<string,any>={};file:File|null=null;attested=false;notes:Record<string,string>={};resumeNotes:Record<string,string>={};resumeAttested:Record<string,boolean>={};private request='';private operation?:Subscription;
 readonly dateTime=formatDateTime;
 constructor(){effect(cleanup=>{this.bookingUuid();this.revision();untracked(()=>{this.operation?.unsubscribe();this.busy.set('');this.view.set(null);this.mode=null;this.file=null;this.error.set('');this.load();});cleanup(()=>this.operation?.unsubscribe());});}
 tr(en:string,hi:string){return this.lang.lang()==='hi'?hi:en;}
 kind(k:string){return ({vehicle_replacement:this.tr('Vehicle replacement','वाहन प्रतिस्थापन'),driver_change:this.tr('Driver change','चालक परिवर्तन'),transshipment:this.tr('Cargo transshipment','माल हस्तांतरण')} as Record<string,string>)[k]??k;}
 status(k:string){return ({pending:this.tr('Awaiting owner approval','मालिक की स्वीकृति लंबित'),approved:this.tr('Approved','स्वीकृत'),rejected:this.tr('Rejected','अस्वीकृत'),withdrawn:this.tr('Withdrawn','वापस लिया गया')} as Record<string,string>)[k]??k;}
 entries<T>(rows:Record<string,T>){return Object.values(rows??{});}
 load(page=1){if(this.busy())return;this.run(this.api.get(this.bookingUuid(),page),'load',v=>this.view.set(v));}
 private run<T>(call:Observable<T>,action:string,accept:(v:T)=>void,refresh=false){if(this.busy())return;this.busy.set(action);this.error.set('');let succeeded=false;this.operation=call.pipe(takeUntilDestroyed(this.destroy),finalize(()=>{this.busy.set('');if(succeeded&&refresh&&!this.destroy.destroyed)this.load();})).subscribe({next:v=>{accept(v);succeeded=true;},error:e=>this.error.set(apiErrorMessage(e,'This recovery action could not be saved. Please retry.'))});}
 private today(){return new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata'}).format(new Date());}
 private now(){return new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false}).format(new Date()).replace(' ','T');}
 begin(){const v=this.view();if(!v?.can_propose||this.busy())return;this.mode='proposal';this.file=null;this.attested=false;this.request=crypto.randomUUID();this.notice.set('');this.form={kind:v.in_transit?'transshipment':'vehicle_replacement',vehicle_uuid:'',driver_uuid:'',reason:'',event_at:this.now(),location:'',handover_note:'',package_count:'',cargo_quantity:'',all_cargo_accounted:false};
  this.run(forkJoin({vehicles:this.fleet.listMarketplaceVehicles(),drivers:this.fleet.listMarketplaceDrivers()}),'fleet',r=>{this.vehicles.set(r.vehicles);this.drivers.set(r.drivers);this.form['vehicle_uuid']=r.vehicles.find(x=>x.registration_number===v.current.vehicle_registration)?.uuid??'';this.form['driver_uuid']=v.current.driver_uuid??'';});}
 beginReaward(){if(!this.view()?.can_reaward||this.busy())return;this.mode='reaward';this.request=crypto.randomUUID();this.attested=false;this.notice.set('');this.error.set('');this.form={reason:'',pickup_date:this.today(),budget:''};}
 unavailableVehicle(v:ApiMarketplaceVehicle){return v.status!=='available'||(!!v.is_busy&&v.assigned_booking_uuid!==this.bookingUuid());}
 unavailableDriver(d:ApiMarketplaceDriver){return d.status!=='available'||(!!d.is_busy&&d.uuid!==this.view()?.current.driver_uuid);}
 choose(event:Event){const target=event.target as HTMLInputElement;this.file=null;const f=target.files?.item(0);if(!f)return;if(f.size>5*1024*1024||!['application/pdf','image/jpeg','image/png'].includes(f.type)){target.value='';this.error.set(this.tr('Select a PDF, JPG or PNG up to 5 MB.','अधिकतम 5 MB की PDF, JPG या PNG चुनें।'));return;}this.file=f;this.error.set('');}
 submit(){const v=this.view();if(this.mode!=='proposal'||!v?.can_propose||this.busy())return;
  if(!this.file||!this.attested||!this.form['vehicle_uuid']||!this.form['driver_uuid']||String(this.form['reason']??'').trim().length<10){this.error.set(this.tr('Select registered assets and provide the evidence, reason and declaration.','पंजीकृत वाहन और चालक चुनें तथा प्रमाण, कारण और घोषणा दें।'));return;}
  if(v.in_transit&&(!this.form['all_cargo_accounted']||!this.form['event_at']||String(this.form['location']??'').trim().length<3||String(this.form['handover_note']??'').trim().length<10)){this.error.set(this.tr('Complete the actual handover time, location and cargo declaration.','वास्तविक हस्तांतरण समय, स्थान और माल की घोषणा पूरी करें।'));return;}
  const body=new FormData();for(const key of ['kind','vehicle_uuid','driver_uuid','reason',...(v.in_transit?['event_at','location','handover_note','package_count','cargo_quantity','all_cargo_accounted']:[])])if(this.form[key]!==undefined&&this.form[key]!==null&&String(this.form[key]).trim())body.set(key,key==='all_cargo_accounted'?'1':String(this.form[key]).trim());body.set('operator_attested','1');body.set('assignment_fingerprint',v.fingerprint);body.set('request_uuid',this.request);body.set('file',this.file);
  this.run(this.api.propose(this.bookingUuid(),body),'propose',()=>{this.mode=null;this.file=null;this.notice.set(this.tr('Proposal submitted. The current assignment remains until owner approval.','प्रस्ताव जमा हुआ। मालिक की स्वीकृति तक वर्तमान वाहन और चालक बने रहेंगे।'));},true);}
 decide(c:AssignmentChange,decision:'approved'|'rejected'|'withdrawn'){const v=this.view();if(!v?.eligible||c.status!=='pending'||this.busy()||(decision==='withdrawn'?v.side!=='provider':v.side!=='owner'))return;const note=(this.notes[c.uuid]??'').trim();if(note.length<10){this.error.set(this.tr('Record a decision note of at least 10 characters.','कम से कम 10 अक्षरों की निर्णय टिप्पणी दें।'));return;}
  this.run(this.api.decide(this.bookingUuid(),c,decision,note),'decision:'+c.uuid+':'+decision,next=>{this.view.set(next);this.notice.set(this.tr('Decision saved. Review any loading, document or resumption requirements.','निर्णय सहेजा गया। लोडिंग, दस्तावेज़ और यात्रा पुनः शुरू करने की शर्तें जाँचें।'));this.changed.emit();});}
 resume(c:AssignmentChange){const v=this.view();if(v?.side!=='provider'||!v.eligible||v.hold_uuid!==c.uuid||!this.resumeAttested[c.uuid]||this.busy())return;const note=(this.resumeNotes[c.uuid]??'').trim();if(note.length<10){this.error.set(this.tr('Record the document and route check before resuming.','पुनः शुरू करने से पहले दस्तावेज़ और मार्ग जाँच दर्ज करें।'));return;}
  this.run(this.api.resume(this.bookingUuid(),c,note),'resume:'+c.uuid,next=>{this.view.set(next);this.notice.set(this.tr('Journey resumption recorded. Original departure history is retained.','यात्रा फिर शुरू करना दर्ज हुआ। मूल प्रस्थान का इतिहास सुरक्षित है।'));this.changed.emit();});}
 reaward(){if(this.mode!=='reaward'||!this.view()?.can_reaward||this.busy()||!this.attested)return;
  this.run(this.api.reaward(this.bookingUuid(),{...this.form,request_uuid:this.request,acknowledged:true}),'reaward',next=>{this.view.set(next);this.mode=null;this.notice.set(this.tr('Linked new load created. Review it before inviting fresh applications.','जुड़ा नया लोड बना। नए आवेदन आमंत्रित करने से पहले इसकी जाँच करें।'));});}
 evidence(c:AssignmentChange){this.run(this.api.evidence(this.bookingUuid(),c),'evidence:'+c.uuid,blob=>{const ext=({'application/pdf':'pdf','image/png':'png','image/jpeg':'jpg'} as Record<string,string>)[blob.type]??'bin';const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='replacement-evidence.'+ext;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);});}
 loadPath(uuid:string|null){return [this.session.portal().basePath,'load-board',uuid??''];}
 bookingPath(){return [this.session.portal().basePath,this.session.role()==='transporter'?'requests':'bookings'];}
}

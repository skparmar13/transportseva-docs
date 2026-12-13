import { ChangeDetectionStrategy, Component, DestroyRef, NgZone, effect, inject, input, signal, untracked } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SessionService } from '../../core/services/session.service';
import { FormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Observable, Subscription, interval, finalize } from 'rxjs';
import { ApiExtraChargeService, ExtraCharge, ExtraChargeKind, ExtraChargeView, ChargeQuote, ExtraChargeReceipt, extraChargeLabel } from '../../core/api/api-extra-charge.service';
import { LanguageService } from '../../core/i18n';
import { apiErrorMessage } from '../../core/api/api-error';
import { formatDate, formatDateTime } from '../../core/utils/date-format';

@Component({selector:'app-booking-extra-charges',standalone:true,imports:[FormsModule,RouterLink],templateUrl:'./booking-extra-charges.component.html',styleUrl:'../consignments/consignment.scss',changeDetection:ChangeDetectionStrategy.OnPush})
export class BookingExtraChargesComponent {
 protected readonly session=inject(SessionService);
 private readonly zone=inject(NgZone);
 readonly bookingUuid=input.required<string>();readonly revision=input('');private readonly api=inject(ApiExtraChargeService);private readonly destroy=inject(DestroyRef);private readonly lang=inject(LanguageService);
 readonly view=signal<ExtraChargeView|null>(null);readonly busy=signal('');readonly error=signal('');readonly notice=signal('');readonly quote=signal<ChargeQuote|null>(null);
 editing=false;form:Record<string,any>={};file:File|null=null;attested=false;notes:Record<string,string>={};receiptNotes:Record<string,string>={};reporting:ExtraCharge|null=null;
 transferAmount='';transferReference='';transferDate='';private claimRequest='';private transferRequest='';private operation?:Subscription;
 readonly date=formatDate;readonly dateTime=formatDateTime;
 tr(en:string,hi:string){return this.lang.lang()==='hi'?hi:en;}label(kind:string){return extraChargeLabel(kind,this.lang.lang());}
 status(status:string){return ({pending:this.tr('Awaiting owner approval','मालिक की स्वीकृति लंबित'),approved:this.tr('Approved','स्वीकृत'),rejected:this.tr('Rejected','अस्वीकृत'),withdrawn:this.tr('Withdrawn','वापस लिया गया')} as Record<string,string>)[status]??status;}
 money(value:number|string|undefined){return value===undefined?'—':new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',minimumFractionDigits:2,maximumFractionDigits:2}).format(Number(value));}
 detention(kind:string|undefined){return !!kind&&kind.startsWith('detention_');}
 private today(){return new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata'}).format(new Date());}
 private localTime(value?:string){return value?new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false}).format(new Date(value)).replace(' ','T'):'';}
 constructor(){
  effect(cleanup=>{this.bookingUuid();this.revision();untracked(()=>{this.operation?.unsubscribe();this.busy.set('');this.view.set(null);this.editing=false;this.reporting=null;this.load();});cleanup(()=>this.operation?.unsubscribe());});
  this.zone.runOutsideAngular(()=>{
   interval(15000).pipe(takeUntilDestroyed(this.destroy)).subscribe(()=>{
    if(typeof document!=='undefined'&&document.visibilityState==='visible'&&!this.editing&&!this.reporting&&!this.busy()&&!this.error())this.zone.run(()=>this.load(this.view()?.page??1,this.view()?.receipt_page?.page??1));
   });
  });
 }
 load(page=1,receiptPage=1){if(this.busy())return;this.run(this.api.get(this.bookingUuid(),page,receiptPage),'load',v=>this.view.set(v));}
 private run<T>(call:Observable<T>,action:string,accept:(value:T)=>void,refresh=false){if(this.busy())return;this.busy.set(action);this.error.set('');let succeeded=false;
  this.operation=call.pipe(takeUntilDestroyed(this.destroy),finalize(()=>{this.busy.set('');if(succeeded&&refresh&&!this.destroy.destroyed)this.load(this.view()?.page??1,this.view()?.receipt_page?.page??1);})).subscribe({next:v=>{accept(v);succeeded=true;},error:e=>this.error.set(apiErrorMessage(e,'The charge action could not be completed. Please retry.'))});}
 begin(c?:ExtraCharge){if(!this.view()?.can_submit||!this.view()?.agreement||this.busy())return;this.editing=true;this.reporting=null;this.file=null;this.attested=false;this.quote.set(null);this.notice.set('');this.error.set('');this.claimRequest=crypto.randomUUID();
  this.form={kind:c?.kind??'other',reference:c?.reference??'',charge_date:this.today(),amount:c?.amount??'',reason:c?.reason??'',period_start:this.localTime(c?.basis.period_start),period_end:this.localTime(c?.basis.period_end),supersedes_uuid:c?.uuid??null};}
 choose(e:Event){const target=e.target as HTMLInputElement;this.file=null;const file=target.files?.item(0);if(!file)return;if(file.size>5*1024*1024||!['application/pdf','image/png','image/jpeg'].includes(file.type)){target.value='';this.error.set('Select a PDF, JPG or PNG up to 5 MB.');return;}this.file=file;this.error.set('');}
 calculate(){if(!this.editing||!this.form['kind']||this.busy())return;this.quote.set(null);this.run(this.api.quote(this.bookingUuid(),{kind:this.form['kind'],...(this.detention(this.form['kind'])?{period_start:this.form['period_start'],period_end:this.form['period_end']}:{amount:this.form['amount']})}),'quote',q=>this.quote.set(q));}
 submit(){const v=this.view(),kind=this.form['kind'];if(!this.editing||!kind||!v?.can_submit||this.busy())return;
  if(!this.file||!this.attested||!this.form['reference']||String(this.form['reason']??'').trim().length<10||(this.detention(kind)&&!this.quote())){this.error.set('Provide the evidence, reference, reason and declaration; calculate detention before submitting.');return;}
  const body=new FormData();for(const key of ['kind','reference','charge_date','reason',...(this.detention(kind)?['period_start','period_end']:['amount']),'supersedes_uuid'])if(this.form[key]!==undefined&&this.form[key]!==null&&String(this.form[key]).trim())body.set(key,String(this.form[key]).trim());
  body.set('file',this.file);body.set('request_uuid',this.claimRequest);body.set('attested','1');this.run(this.api.submit(this.bookingUuid(),body),'submit',()=>{this.editing=false;this.file=null;this.notice.set(this.tr('Claim submitted. The owner must approve it before any charge payment is recorded.','दावा जमा हुआ। शुल्क भुगतान दर्ज करने से पहले मालिक की स्वीकृति आवश्यक है।'));},true);}
 decision(c:ExtraCharge,status:'approved'|'rejected'|'withdrawn'){const v=this.view();if(!v?.eligible||this.busy()||c.status!=='pending'||(status==='withdrawn'?v.side!=='provider':v.side!=='owner'))return;
  const note=(this.notes[c.uuid]??'').trim();if(note.length<10){this.error.set('Record a decision note of at least 10 characters.');return;}
  this.run(this.api.decide(this.bookingUuid(),c,status,note),'decision:'+c.uuid+':'+status,()=>this.notice.set(this.tr('Claim decision recorded. Approval does not confirm payment.','दावे का निर्णय दर्ज हुआ। स्वीकृति से भुगतान की पुष्टि नहीं होती।')),true);}
 evidence(c:ExtraCharge){this.run(this.api.evidence(this.bookingUuid(),c.uuid),'evidence',blob=>{const ext=({'application/pdf':'pdf','image/png':'png','image/jpeg':'jpg'} as Record<string,string>)[blob.type]??'bin';const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=`charge-evidence.${ext}`;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);});}
 openReport(c:ExtraCharge){const v=this.view();if(c.status!=='approved'||v?.side!=='owner'||!v.receipt_actions||!v.instruction?.current||!c.payment?.available_to_report||this.busy())return;this.reporting=c;this.editing=false;this.transferAmount=String(c.payment.available_to_report);this.transferReference='';this.transferDate=this.today();this.transferRequest=crypto.randomUUID();this.error.set('');}
 report(){const v=this.view(),c=this.reporting;if(!v?.instruction?.current||!v.receipt_actions||v.side!=='owner'||!c||this.busy())return;
  this.run(this.api.report(this.bookingUuid(),c.uuid,{amount:this.transferAmount,reference:this.transferReference,transfer_date:this.transferDate,instruction_version:v.instruction.version,request_uuid:this.transferRequest}),'report',next=>{this.view.set(next);this.reporting=null;this.transferRequest=crypto.randomUUID();this.notice.set(this.tr('Extra-charge transfer reported. Recipient confirmation is required.','अतिरिक्त शुल्क का ट्रांसफ़र रिपोर्ट हुआ। प्राप्तकर्ता की पुष्टि आवश्यक है।'));});}
 receiptDecision(r:ExtraChargeReceipt,decision:'confirmed_received'|'disputed'){const v=this.view();if(v?.side!=='provider'||!v.receipt_actions||this.busy()||r.status!=='reported_by_payer')return;const note=(this.receiptNotes[r.uuid]??'').trim();if(decision==='disputed'&&note.length<3){this.error.set('Explain why this transfer is disputed.');return;}
  this.run(this.api.receiptDecision(this.bookingUuid(),r.uuid,decision,note),'receipt:'+r.uuid+':'+decision,next=>{this.view.set(next);this.notice.set(this.tr('Recipient decision recorded for the extra charge.','अतिरिक्त शुल्क की प्राप्ति का निर्णय दर्ज हुआ।'));});}
 receiptStatus(status:string,resolved=false){if(resolved)return this.tr('Adjudicated; original dispute retained','निर्णय दर्ज; मूल विवाद सुरक्षित');return status==='confirmed_received'?this.tr('Receipt confirmed','प्राप्ति पुष्ट'):status==='disputed'?this.tr('Disputed — amount reserved','विवादित — राशि आरक्षित'):this.tr('Awaiting recipient confirmation','प्राप्तकर्ता की पुष्टि लंबित');}
}

import {FeeReversalsComponent} from './fee-reversals.component';
import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Observable, Subscription, finalize, interval } from 'rxjs';
import { ApiPlatformFeeService, FeeAdjustment, FeeList, FeeListRow, FeeReport, FeeStatement } from '../../core/api/api-platform-fee.service';
import { apiErrorMessage } from '../../core/api/api-error';
import { LanguageService } from '../../core/i18n';
import { formatDate, formatDateTime } from '../../core/utils/date-format';
type Mode='report'|'review'|'credit'|'credit_reversal'|'collection_reversal'|'reveal';
@Component({selector:'app-platform-fees',standalone:true,imports:[FormsModule,RouterLink,FeeReversalsComponent],templateUrl:'./platform-fees.component.html',styleUrl:'../recipient-payments/payment-panel.scss',changeDetection:ChangeDetectionStrategy.OnPush})
export class PlatformFeesComponent {
  private readonly api=inject(ApiPlatformFeeService);private readonly route=inject(ActivatedRoute);private readonly router=inject(Router);private readonly destroy=inject(DestroyRef);private readonly language=inject(LanguageService);
  private operation?:Subscription;private timer?:ReturnType<typeof setTimeout>;
  readonly participant = this.route.snapshot?.routeConfig?.path === 'payments';
  readonly list=signal<FeeList|null>(null);readonly statement=signal<FeeStatement|null>(null);readonly busy=signal('');readonly error=signal('');readonly notice=signal('');readonly revealed=signal<string|null>(null);
  search='';pending=false;mode:Mode|null=null;form:Record<string,any>={};password='';file:File|null=null;selectedReport:FeeReport|null=null;selectedEntry='';request='';selectedId='';selectedReversal='';
  readonly date=formatDate;readonly dateTime=formatDateTime;
  money(value:number|string|null){return value===null?this.tr('Not recorded','दर्ज नहीं'):new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR'}).format(Number(value));}
  tr(en:string,hi:string){return this.language.lang()==='hi'?hi:en;}
  constructor(){
    this.route.queryParamMap.pipe(takeUntilDestroyed(this.destroy)).subscribe(params=>{this.operation?.unsubscribe();this.busy.set('');this.clear();this.statement.set(null);this.selectedId=params.get('statement')??'';this.selectedReversal=params.get('reversal')??'';
      if((this.selectedId&&!/^[0-9a-f-]{36}$/i.test(this.selectedId))||(this.selectedReversal&&(!this.selectedId||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(this.selectedReversal)))){this.error.set(this.tr('Invalid statement link.','अमान्य विवरण लिंक।'));return;}
      this.refresh();
    });
    interval(15000).pipe(takeUntilDestroyed(this.destroy)).subscribe(()=>{if(this.selectedId&&!this.mode&&!this.busy()&&!this.error()&&!this.revealed()&&typeof document!=='undefined'&&document.visibilityState==='visible')this.refresh();});
    this.destroy.onDestroy(()=>{this.operation?.unsubscribe();this.clear();});
  }
  label(value:string){const words:Record<string,[string,string]>={owner:['Load owner','लोड मालिक'],provider:['Carrier','वाहक'],collection_not_recorded:['Collection not recorded','वसूली दर्ज नहीं'],awaiting_review:['Awaiting review','समीक्षा लंबित'],partially_collected:['Partly collected','आंशिक वसूली'],collected:['Collected','वसूली पूर्ण'],satisfied_with_adjustment:['Balance satisfied with adjustment','समायोजन से शेष पूरा'],no_fee:['No fee','कोई शुल्क नहीं'],credit:['Fee credit adjustment','शुल्क क्रेडिट समायोजन'],credit_reversal:['Reverse fee credit','शुल्क क्रेडिट वापस करें'],collection_reversal:['Reverse recorded collection','दर्ज वसूली वापस करें'],received:['Received in full','पूरी राशि प्राप्त'],partially_received:['Partly received','आंशिक राशि प्राप्त'],not_received:['Not received','राशि प्राप्त नहीं']};return words[value]?this.tr(...words[value]):value;}
  private clear(){this.mode=null;this.password='';this.file=null;this.selectedReport=null;this.selectedEntry='';this.hideReference();}
  hideReference(){this.revealed.set(null);if(this.timer)clearTimeout(this.timer);}
  private run<T>(call:Observable<T>,action:string,accept:(value:T)=>void){if(this.busy())return;this.busy.set(action);this.error.set('');this.hideReference();this.operation=call.pipe(takeUntilDestroyed(this.destroy),finalize(()=>{this.busy.set('');this.password='';})).subscribe({next:accept,error:e=>this.error.set(apiErrorMessage(e,'The platform-fee request could not be completed. Please retry.'))});}
  refresh(page=1){if(this.busy())return;this.clear();if(this.selectedId)this.run(this.api.get(this.selectedId,page),'load',v=>this.statement.set(v));else this.run(this.api.list(page,this.search,this.pending),'load',v=>this.list.set(v));}
  open(id:string){this.router.navigate([],{relativeTo:this.route,queryParams:{statement:id}});}
  clearReversalTarget(){this.router.navigate([],{relativeTo:this.route,queryParams:{statement:this.selectedId}});}
  back(){this.router.navigate([],{relativeTo:this.route,queryParams:{}});}
  issue(row:FeeListRow){this.run(this.api.issue(row),'issue:'+row.booking_uuid+row.side,v=>{this.statement.set(v);this.open(v.uuid);});}
  begin(mode:Mode,report?:FeeReport,adjustment?:FeeAdjustment){if(mode==='credit_reversal'||mode==='collection_reversal')return;const s=this.statement();if(!s||this.busy()||(mode==='report'?!s.can_report:!s.can_review))return;
    if(mode==='report'&&report?.decision&&(report.correction_available??0)<=0)return;
    if(mode==='review'&&(!report||report.decision))return;
    this.clear();this.notice.set('');this.error.set('');this.mode=mode;this.selectedReport=report??null;this.selectedEntry=adjustment?.uuid??report?.decision?.uuid??'';this.request=crypto.randomUUID();
    const today=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata'}).format(new Date());this.form={amount:'',transfer_date:today,reference:'',note:'',outcome:'',confirmed_amount:'',method:'',review_reference:'',attested:false,reason:'',corrects_report_uuid:report?.decision?report.uuid:''};
  }
  reportLimit(){const s=this.statement();return Math.min(s?.amounts.available??0,this.selectedReport?.decision?(this.selectedReport.correction_available??0):(s?.amounts.available??0));}
  outcomeChanged(){this.form['confirmed_amount']=this.form['outcome']==='received'?this.selectedReport?.amount:this.form['outcome']==='not_received'?0:'';}
  choose(event:Event){const target=event.target as HTMLInputElement;this.file=null;const f=target.files?.item(0);if(!f)return;if(f.size>5*1024*1024||!['application/pdf','image/png','image/jpeg'].includes(f.type)){target.value='';this.error.set(this.tr('Select a PDF, JPG or PNG up to 5 MB.','अधिकतम 5 MB की PDF, JPG या PNG चुनें।'));return;}this.file=f;this.error.set('');}
  submit(){const s=this.statement(),mode=this.mode;if(!s||!mode||this.busy()||mode==='credit_reversal'||mode==='collection_reversal')return;
    if(mode==='reveal'){if(!s.can_review||!this.selectedReport||!this.password||String(this.form['reason']).trim().length<10)return;this.run(this.api.reveal(s.uuid,this.selectedReport.uuid,this.password,this.form['reason']),'reveal',r=>{this.mode=null;this.revealed.set(r.reference);this.timer=setTimeout(()=>this.hideReference(),60000);});return;}
    if(!this.file||String(this.form['note']).trim().length<10||!this.form['attested'])return;
    const data=new FormData();data.set('file',this.file);data.set('request_uuid',this.request);data.set('note',this.form['note']);data.set('attested','1');
    if(mode==='report'){if(!s.can_report||Number(this.form['amount'])<=0||!this.form['reference']||!this.form['transfer_date'])return;for(const key of ['amount','transfer_date','reference'])data.set(key,String(this.form[key]));if(this.form['corrects_report_uuid'])data.set('corrects_report_uuid',this.form['corrects_report_uuid']);this.run(this.api.report(s.uuid,data),'report',v=>this.accept(v));return;}
    if(!s.can_review||!this.password||String(this.form['review_reference']).trim().length<3)return;data.set('current_password',this.password);data.set('review_reference',this.form['review_reference']);data.set('attested','1');
    if(mode==='review'){if(!this.selectedReport||!['received','partially_received','not_received'].includes(this.form['outcome'])||!this.form['method'])return;for(const key of ['outcome','confirmed_amount','method'])data.set(key,String(this.form[key]));data.set('fingerprint',this.selectedReport.fingerprint);this.run(this.api.reconcile(s.uuid,this.selectedReport.uuid,data),'review',v=>this.accept(v));return;}
    if(Number(this.form['amount'])<=0)return;data.set('kind',mode);data.set('amount',String(this.form['amount']));data.set('balance_fingerprint',s.balance_fingerprint);if(this.selectedEntry)data.set('reverses_uuid',this.selectedEntry);this.run(this.api.adjust(s.uuid,data),mode,v=>this.accept(v));
  }
  private accept(v:FeeStatement){this.clear();this.statement.set(v);this.notice.set(this.tr('Record saved. Review the updated fee balance and retained history.','रिकॉर्ड सहेजा गया। अद्यतन शुल्क शेष और सुरक्षित इतिहास देखें।'));}
  downloadDocument(adjustment?:string){const s=this.statement();if(!s)return;this.run(this.api.document(s.uuid,adjustment),'document',blob=>this.save(blob,(adjustment?'fee-adjustment-':s.number)+'.html'));}
  downloadEvidence(kind:'report'|'decision'|'adjustment',uuid:string){const s=this.statement();if(!s)return;this.run(this.api.evidence(s.uuid,kind,uuid),'evidence',blob=>this.save(blob,'platform-fee-evidence.'+({'application/pdf':'pdf','image/png':'png','image/jpeg':'jpg'}[blob.type]??'bin')));}
  private save(blob:Blob,name:string){const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
}

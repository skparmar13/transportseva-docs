import {FreightFindingCorrectionsComponent} from './freight-finding-corrections.component';
import { ChangeDetectionStrategy, Component, DestroyRef, effect, inject, input, output, signal, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Observable, Subscription, finalize, interval } from 'rxjs';
import { ApiReceiptAdjudicationService, ReceiptCorrectionTarget, ReceiptReviewRow, ReceiptReviewView } from '../../core/api/api-receipt-adjudication.service';
import { LanguageService } from '../../core/i18n';
import { apiErrorMessage } from '../../core/api/api-error';
import { formatDate, formatDateTime } from '../../core/utils/date-format';

@Component({selector:'app-receipt-adjudication',standalone:true,imports:[FormsModule,FreightFindingCorrectionsComponent],templateUrl:'./receipt-adjudication.component.html',styleUrl:'./payment-panel.scss',changeDetection:ChangeDetectionStrategy.OnPush})
export class ReceiptAdjudicationComponent {
  readonly bookingUuid=input.required<string>();readonly selectedReceipt=input('');readonly revision=input('');readonly changed=output<void>();readonly correct=output<ReceiptCorrectionTarget>();
  private readonly api=inject(ApiReceiptAdjudicationService);private readonly destroy=inject(DestroyRef);private readonly language=inject(LanguageService);private operation?:Subscription;private revealTimer?:ReturnType<typeof setTimeout>;
  readonly view=signal<ReceiptReviewView|null>(null);readonly busy=signal('');readonly error=signal('');readonly notice=signal('');readonly revealed=signal<{uuid:string;reference:string}|null>(null);
  mode:'evidence'|'resolve'|'reveal'|null=null;selected:ReceiptReviewRow|null=null;form:Record<string,any>={};file:File|null=null;request='';password='';filtered=true;
  readonly date=formatDate;readonly dateTime=formatDateTime;
  money(n:number|string){return new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR'}).format(Number(n));}
  tr(en:string,hi:string){return this.language.lang()==='hi'?hi:en;}
  constructor(){
    effect(cleanup=>{this.bookingUuid();this.selectedReceipt();this.revision();untracked(()=>{this.operation?.unsubscribe();this.clear();this.view.set(null);this.busy.set('');this.filtered=true;this.load();});cleanup(()=>{this.operation?.unsubscribe();this.clear();});});
    interval(15000).pipe(takeUntilDestroyed(this.destroy)).subscribe(()=>{if(typeof document!=='undefined'&&document.visibilityState==='visible'&&!this.busy()&&!this.mode&&!this.revealed()&&!this.error())this.load(this.view()?.page??1);});
    this.destroy.onDestroy(()=>this.clear());
  }
  private clear(){this.mode=null;this.selected=null;this.password='';this.hideReference();}
  hideReference(){this.revealed.set(null);if(this.revealTimer)clearTimeout(this.revealTimer);}
  private signature(v:ReceiptReviewView|null){return v?.rows.map(r=>r.uuid+'|'+(r.resolution?.uuid??'')+'|'+(r.resolution?.correction_version??0)+'|'+(r.resolution?.confirmed_amount??'')+'|'+r.correction_available+'|'+r.evidence.map(e=>e.uuid).join(',')).join(';');}
  load(page=1){if(this.busy())return;if(this.mode){this.clear();this.file=null;}const previous=this.signature(this.view());const target=this.filtered?this.selectedReceipt():'';this.run(this.api.get(this.bookingUuid(),page,target||undefined),'load',v=>{this.view.set(v);if(previous!==undefined&&this.signature(v)!==previous)this.changed.emit();});}
  showAll(){this.filtered=false;this.load();}
  private run<T>(call:Observable<T>,action:string,accept:(v:T)=>void){if(this.busy())return;this.busy.set(action);this.error.set('');this.hideReference();this.operation=call.pipe(takeUntilDestroyed(this.destroy),finalize(()=>{this.busy.set('');this.password='';})).subscribe({next:accept,error:e=>this.error.set(apiErrorMessage(e,'The receipt review could not be saved. Please retry.'))});}
  label(s:string){const labels:Record<string,[string,string]>={received:['Received in full after admin review','एडमिन समीक्षा में पूर्ण प्राप्ति'],partially_received:['Partly received after admin review','एडमिन समीक्षा में आंशिक प्राप्ति'],not_received:['Not received; reservation released','प्राप्त नहीं हुआ; आरक्षित राशि मुक्त'],payer:['Payer evidence','भुगतानकर्ता का प्रमाण'],recipient:['Recipient evidence','प्राप्तकर्ता का प्रमाण'],bank_evidence:['Transaction evidence reviewed','लेनदेन प्रमाण की समीक्षा'],joint_party_confirmation:['Both-party confirmations reviewed','दोनों पक्षों की पुष्टि की समीक्षा'],documented_investigation:['Documented investigation','दस्तावेज़ित जाँच']};return labels[s]?this.tr(...labels[s]):s;}
  begin(mode:'evidence'|'resolve'|'reveal',r:ReceiptReviewRow){const v=this.view();if(!v||this.busy()||(mode==='evidence'?(v.side==='reviewer'||!!r.resolution):!v.can_review)||(mode==='resolve'&&r.resolution))return;this.hideReference();this.mode=mode;this.selected=r;this.file=null;this.password='';this.request=crypto.randomUUID();this.notice.set('');this.error.set('');this.form={note:'',attested:false,outcome:'',confirmed_amount:'',method:'',review_reference:'',summary:'',review_attested:false,reason:''};}
  outcomeChanged(){this.form['confirmed_amount']=this.form['outcome']==='received'?this.selected?.amount:this.form['outcome']==='not_received'?0:'';}
  choose(event:Event){const target=event.target as HTMLInputElement;this.file=null;const f=target.files?.item(0);if(!f)return;if(f.size>5*1024*1024||!['application/pdf','image/png','image/jpeg'].includes(f.type)){target.value='';this.error.set(this.tr('Select a PDF, JPG or PNG up to 5 MB.','अधिकतम 5 MB की PDF, JPG या PNG चुनें।'));return;}this.file=f;this.error.set('');}
  submit(){const v=this.view(),r=this.selected;if(!v||!r||!this.mode||this.busy())return;
    if(this.mode==='reveal'){if(!v.can_review||!this.password||String(this.form['reason']).trim().length<10)return;this.run(this.api.reveal(this.bookingUuid(),r.uuid,this.password,this.form['reason']),'reveal',result=>{this.mode=null;this.revealed.set({uuid:r.uuid,reference:result.reference});this.revealTimer=setTimeout(()=>this.hideReference(),60000);});return;}
    if(!this.file){this.error.set(this.tr('Attach relevant redacted transfer evidence.','संबंधित संपादित लेनदेन प्रमाण संलग्न करें।'));return;}
    const data=new FormData();data.set('file',this.file);data.set('request_uuid',this.request);
    if(this.mode==='evidence'){if(v.side==='reviewer'||r.resolution||!this.form['attested']||String(this.form['note']).trim().length<10)return;data.set('note',this.form['note']);data.set('attested','1');this.run(this.api.evidence(this.bookingUuid(),r.uuid,data),'evidence',n=>this.accept(n));return;}
    if(!v.can_review||r.resolution||!this.password||!this.form['review_attested']||!['received','partially_received','not_received'].includes(this.form['outcome'])||String(this.form['summary']).trim().length<10||String(this.form['review_reference']).trim().length<3)return;
    for(const k of ['outcome','confirmed_amount','method','review_reference','summary'])data.set(k,String(this.form[k]??'').trim());data.set('review_attested','1');data.set('current_password',this.password);data.set('fingerprint',r.fingerprint);
    this.run(this.api.resolve(this.bookingUuid(),r.uuid,data),'resolve',n=>this.accept(n));
  }
  private accept(v:ReceiptReviewView){this.view.set(v);this.mode=null;this.notice.set(this.tr('Review recorded. The original report and dispute remain in history.','समीक्षा दर्ज हुई। मूल रिपोर्ट और विवाद इतिहास में सुरक्षित हैं।'));this.changed.emit();}
  corrected(r:ReceiptReviewRow){if(this.view()?.side!=='payer'||!r.resolution||r.correction_available<=0||this.busy())return;this.correct.emit({uuid:r.uuid,reference_mask:r.reference_mask,available:r.correction_available,milestone:r.milestone,milestone_uuid:r.milestone_uuid});}
  download(r:ReceiptReviewRow,kind:'party'|'resolution',uuid:string){this.run(this.api.file(this.bookingUuid(),r.uuid,kind,uuid),'file:'+uuid,blob=>{const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='receipt-review-evidence.'+(({'application/pdf':'pdf','image/png':'png','image/jpeg':'jpg'}as Record<string,string>)[blob.type]??'bin');a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);});}
}

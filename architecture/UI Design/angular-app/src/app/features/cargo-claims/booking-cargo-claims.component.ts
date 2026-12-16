import {CargoAwardReversalsComponent} from './cargo-award-reversals.component';
import { ChangeDetectionStrategy, Component, DestroyRef, effect, inject, input, output, signal, untracked } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { SessionService } from '../../core/services/session.service';
import { FormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Observable, Subscription, finalize, interval } from 'rxjs';
import { ApiCargoClaimService, CargoClaim, CargoClaimView, CargoSource } from '../../core/api/api-cargo-claim.service';
import { apiErrorMessage } from '../../core/api/api-error';
import { LanguageService } from '../../core/i18n';
import { formatDateTime } from '../../core/utils/date-format';

@Component({selector:'app-booking-cargo-claims',standalone:true,imports:[FormsModule,RouterLink,CargoAwardReversalsComponent],templateUrl:'./booking-cargo-claims.component.html',styleUrl:'../consignments/consignment.scss',changeDetection:ChangeDetectionStrategy.OnPush})
export class BookingCargoClaimsComponent {
  protected readonly session=inject(SessionService); private readonly router=inject(Router);
  readonly bookingUuid=input.required<string>(); readonly revision=input(''); readonly selectedClaim=input(''); readonly selectedReversal=input(''); readonly changed=output<void>();
  private readonly api=inject(ApiCargoClaimService); private readonly destroy=inject(DestroyRef); private readonly language=inject(LanguageService); private operation?:Subscription;
  readonly view=signal<CargoClaimView|null>(null); readonly busy=signal(''); readonly error=signal(''); readonly notice=signal('');
  mode:'create'|'respond'|'admin'|'withdraw'|null=null; selected:CargoClaim|null=null; form:Record<string,any>={}; file:File|null=null; request='';
  readonly dateTime=formatDateTime;
  money(n:number|string|null){return new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:2}).format(Number(n));}
  tr(en:string,hi:string){return this.language.lang()==='hi'?hi:en;}
  constructor(){
    effect(cleanup=>{this.bookingUuid();this.revision();this.selectedClaim();untracked(()=>{this.operation?.unsubscribe();this.view.set(null);this.busy.set('');this.mode=null;this.load();});cleanup(()=>this.operation?.unsubscribe());});
    interval(15000).pipe(takeUntilDestroyed(this.destroy)).subscribe(()=>{if(typeof document!=='undefined'&&document.visibilityState==='visible'&&!this.mode&&!this.busy()&&!this.error())this.load(this.view()?.page??1);});
  }
  label(s:string){const map:Record<string,[string,string]>={submitted:['Awaiting carrier response','वाहक की प्रतिक्रिया लंबित'],responded:['Awaiting admin financial review','एडमिन वित्तीय समीक्षा लंबित'],approved:['Approved financial claim','वित्तीय दावा स्वीकृत'],rejected:['Claim rejected','दावा अस्वीकृत'],withdrawn:['Claim withdrawn','दावा वापस लिया गया'],accepted:['Accepted','स्वीकार'],disputed:['Disputed','विवादित'],freight_offset:['Agreed freight offset','सहमत भाड़ा समायोजन'],separate_compensation:['Separate compensation','अलग मुआवज़ा']};return map[s]?this.tr(...map[s]):s;}
  load(page=1){
    if(this.busy())return;
    const previous=this.view()?.summary.version;
    this.run(this.selectedClaim()?this.api.get(this.bookingUuid(),page,this.selectedClaim()):this.api.get(this.bookingUuid(),page),'load',v=>{
      this.view.set(v);
      if(previous!==undefined&&v.summary.version!==previous)this.changed.emit();
    });
  }
  private run<T>(call:Observable<T>,action:string,accept:(v:T)=>void,refresh=false){if(this.busy())return;this.busy.set(action);this.error.set('');let ok=false;this.operation=call.pipe(takeUntilDestroyed(this.destroy),finalize(()=>{this.busy.set('');if(ok&&refresh&&!this.destroy.destroyed)this.load();})).subscribe({next:v=>{accept(v);ok=true;},error:e=>this.error.set(apiErrorMessage(e,'The cargo financial action could not be saved. Please retry.'))});}
  availableSources(){return this.view()?.sources.filter(s=>!s.claims.some(c=>['submitted','responded','approved'].includes(c.status)))??[];}
  begin(mode:'create'|'respond'|'admin'|'withdraw',r?:CargoClaim){
    const v=this.view();if(!v||this.busy())return;
    if(mode==='create'&&(!v.can_submit||!this.availableSources().length))return;
    if(mode==='respond'&&(v.side!=='provider'||r?.status!=='submitted'))return;
    if(mode==='withdraw'&&(v.side!=='owner'||!r||!['submitted','responded'].includes(r.status)))return;
    if(mode==='admin'&&(!v.can_admin||!r||!['submitted','responded'].includes(r.status)))return;
    this.mode=mode;this.selected=r??null;this.file=null;this.request=crypto.randomUUID();this.error.set('');this.notice.set('');
    this.form={delivery_record_uuid:r?.delivery_record_uuid??'',reference:'',amount:r?.requested_amount??'',settlement_mode:r?.settlement_mode??'separate_compensation',reason:'',attested:false,position:'',note:'',offset_consent:false,outcome:'',summary:'',review_reference:'',review_attested:false,original_freight_unchanged:false};
  }
  replacementOption(r:CargoClaim){return this.view()?.sources.find(s=>s.claims.at(-1)?.uuid===r.uuid&&s.replacement)?.replacement;}
  beginReplacement(r:CargoClaim){const v=this.view(),o=this.replacementOption(r);if(!v||v.side!=='owner'||!v.can_submit||this.busy()||!o?.can_replace)return;this.mode='create';this.selected=null;this.file=null;this.request=crypto.randomUUID();this.error.set('');this.notice.set('');this.form={delivery_record_uuid:r.delivery_record_uuid,supersedes_uuid:o.prior_claim_uuid,reversal_uuid:o.reversal_uuid,replacement_fingerprint:o.fingerprint,replacement_ack:false,reference:'',amount:'',settlement_mode:'separate_compensation',reason:'',attested:false};}
  formSources(){return this.form['reversal_uuid']?this.view()?.sources.filter(s=>s.uuid===this.form['delivery_record_uuid'])??[]:this.availableSources();}
  replacementOffsetAllowed(){return !this.form['reversal_uuid']||!!this.view()?.sources.find(s=>s.uuid===this.form['delivery_record_uuid'])?.replacement?.can_offset;}
  sourceChanged(){const s=this.view()?.sources.find(s=>s.uuid===this.form['delivery_record_uuid']);this.selected=null;this.form['supersedes_uuid']=s?.claims.at(-1)?.uuid??null;}
  choose(event:Event){const target=event.target as HTMLInputElement;this.file=null;const f=target.files?.item(0);if(!f)return;if(f.size>5*1024*1024||!['application/pdf','image/png','image/jpeg'].includes(f.type)){target.value='';this.error.set(this.tr('Select a PDF, JPG or PNG up to 5 MB.','अधिकतम 5 MB की PDF, JPG या PNG चुनें।'));return;}this.file=f;this.error.set('');}
  outcomeChanged(){this.form['amount']=this.form['outcome']==='rejected'?0:this.selected?.requested_amount??'';}
  submit(){
    const v=this.view();if(!v||!this.mode||this.busy())return;
    if(this.mode==='create'){
      if(!v.can_submit||!this.file||!this.form['attested']||!this.form['delivery_record_uuid']||Number(this.form['amount'])<=0||String(this.form['reason']).trim().length<10){this.error.set(this.tr('Select the delivery exception, amount, supporting file and declaration.','डिलीवरी अपवाद, राशि, प्रमाण और घोषणा दें।'));return;}
      if(this.form['reversal_uuid']&&!this.form['replacement_ack']){this.error.set('Acknowledge the new linked claim before submitting.');return;}
      const body=new FormData();for(const key of ['delivery_record_uuid','reference','amount','settlement_mode','reason','supersedes_uuid','reversal_uuid','replacement_fingerprint'])if(this.form[key]!==null&&this.form[key]!==undefined&&String(this.form[key]).trim())body.set(key,String(this.form[key]).trim());if(this.form['reversal_uuid'])body.set('replacement_ack','1');body.set('attested','1');body.set('request_uuid',this.request);body.set('file',this.file);
      this.run(this.api.submit(this.bookingUuid(),body),'submit',n=>{if(this.form['reversal_uuid'])void this.router.navigate([],{queryParams:{booking:this.bookingUuid(),cargo_claim:n.uuid}});this.mode=null;this.notice.set(this.tr('Claim saved for response and admin review. No money receipt was created.','दावा समीक्षा हेतु सहेजा गया। भुगतान प्राप्ति दर्ज नहीं हुई।'));this.changed.emit();},true);return;
    }
    const r=this.selected;if(!r)return;const base={version:r.version,fingerprint:r.fingerprint,request_uuid:this.request};
    if(this.mode==='respond'){
      if(v.side!=='provider'||r.status!=='submitted'||!['accepted','disputed'].includes(this.form['position'])||String(this.form['note']).trim().length<10)return;
      if(this.form['position']==='accepted'&&r.settlement_mode==='freight_offset'&&!this.form['offset_consent']){this.error.set(this.tr('Explicitly accept the exact freight offset or dispute the claim.','सटीक भाड़ा समायोजन स्वीकार करें या दावा विवादित करें।'));return;}
      this.run(this.api.respond(this.bookingUuid(),r.uuid,{...base,position:this.form['position'],note:this.form['note'],offset_consent:this.form['position']==='accepted'&&r.settlement_mode==='freight_offset'&&!!this.form['offset_consent']}),'respond',n=>this.accept(n));return;
    }
    if(this.mode==='withdraw'){
      if(v.side!=='owner'||String(this.form['note']).trim().length<10)return;
      this.run(this.api.withdraw(this.bookingUuid(),r.uuid,{...base,note:this.form['note']}),'withdraw',n=>this.accept(n));return;
    }
    if(!v.can_admin||!['approved','rejected'].includes(this.form['outcome'])||!this.form['review_attested']||!this.form['original_freight_unchanged']||String(this.form['summary']).trim().length<10||String(this.form['review_reference']).trim().length<3){this.error.set(this.tr('Record the financial decision, review reference and declarations.','वित्तीय निर्णय, समीक्षा संदर्भ और घोषणाएँ दें।'));return;}
    if(r.source.replacement&&this.form['outcome']==='approved'&&!this.form['replacement_ack']){this.error.set('Acknowledge the new claim and retained reversal history.');return;}
    const replacement=r.source.replacement?{replacement_review_fingerprint:r.replacement_review_fingerprint,replacement_ack:!!this.form['replacement_ack']}:{};
    this.run(this.api.decide(this.bookingUuid(),r.uuid,{...base,...replacement,delivery_version:v.delivery_version,outcome:this.form['outcome'],amount:this.form['amount'],summary:this.form['summary'],review_reference:this.form['review_reference'],review_attested:true,original_freight_unchanged:true}),'admin',n=>this.accept(n));
  }
  private accept(v:CargoClaimView){this.view.set(v);this.mode=null;this.notice.set(this.tr('Decision recorded. Original freight, fees and actual money receipts remain separate.','निर्णय दर्ज हुआ। मूल भाड़ा, शुल्क और वास्तविक भुगतान प्राप्ति अलग हैं।'));this.changed.emit();}
  download(r:CargoClaim){this.run(this.api.evidence(this.bookingUuid(),r.uuid),'file:'+r.uuid,blob=>{const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='cargo-claim-evidence.'+(({'application/pdf':'pdf','image/png':'png','image/jpeg':'jpg'} as Record<string,string>)[blob.type]??'bin');a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);});}
}

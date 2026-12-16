import {Component,ChangeDetectionStrategy,DestroyRef,Input,OnInit,OnChanges,inject,signal} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {ActivatedRoute,RouterLink} from '@angular/router';
import {takeUntilDestroyed} from '@angular/core/rxjs-interop';
import {Subscription,Observable,finalize} from 'rxjs';
import {ApiDriverLinkService,DriverLink,DriverLinks} from '../../../core/api/api-driver-link.service';
import {apiErrorMessage} from '../../../core/api/api-error';
import {LanguageService} from '../../../core/i18n';
import {formatDateTime} from '../../../core/utils/date-format';
@Component({selector:'app-driver-carrier-links',standalone:true,imports:[FormsModule,RouterLink],templateUrl:'./driver-carrier-links.component.html',styleUrl:'../../shipper/documents/shipper-documents.scss',changeDetection:ChangeDetectionStrategy.OnPush})
export class DriverCarrierLinksComponent implements OnInit,OnChanges {
 @Input()driverUuid='';private readonly api=inject(ApiDriverLinkService);private readonly route=inject(ActivatedRoute);private readonly destroy=inject(DestroyRef);private readonly lang=inject(LanguageService);private op?:Subscription;private started=false;private revision=0;
 readonly view=signal<DriverLinks|null>(null);readonly busy=signal(false);readonly error=signal('');readonly notice=signal('');readonly code=signal('');readonly dateTime=formatDateTime;
 selectedLink='';mode:'invite'|'accept'|'revoke'|null=null;target:DriverLink|null=null;password='';reason='';attested=false;request='';invitationCode=typeof sessionStorage==='undefined'?'':sessionStorage.getItem('transportseva.driver_invitation_code')??'';
 tr(en:string,hi:string){return this.lang.lang()==='hi'?hi:en;}
 ngOnChanges(){if(this.started){this.revision++;this.op?.unsubscribe();this.busy.set(false);this.clear();this.code.set('');this.view.set(null);this.load();}}
 ngOnInit(){this.started=true;if(this.driverUuid)this.load();else this.route.queryParamMap.pipe(takeUntilDestroyed(this.destroy)).subscribe(v=>{this.revision++;this.op?.unsubscribe();this.busy.set(false);this.clear();this.view.set(null);this.selectedLink=v.get('link')??'';if(this.selectedLink&&!/^[a-f0-9-]{36}$/i.test(this.selectedLink)){this.error.set('This driver link is unavailable.');return;}this.load();});this.destroy.onDestroy(()=>{this.revision++;this.op?.unsubscribe();this.password='';this.invitationCode='';this.code.set('');});}
 clear(){this.mode=null;this.target=null;this.password='';this.reason='';this.attested=false;}
 load(page=1){if(this.busy())return;this.busy.set(true);this.error.set('');this.op=this.api.list(this.driverUuid||undefined,page,this.selectedLink||undefined).pipe(takeUntilDestroyed(this.destroy),finalize(()=>this.busy.set(false))).subscribe({next:v=>this.view.set(v),error:e=>{this.view.set(null);this.error.set(apiErrorMessage(e,'Driver access could not be loaded.'));}});}
 begin(mode:'invite'|'accept'|'revoke',row?:DriverLink){if(this.busy())return;if(mode==='invite'&&!this.driverUuid)return;if(mode==='accept'&&this.driverUuid)return;if(mode==='revoke'&&!row?.can_revoke)return;this.clear();this.mode=mode;this.target=row??null;this.request=crypto.randomUUID();this.error.set('');this.notice.set('');}
 submit(){if(this.busy()||!this.mode||!this.password||!this.attested)return;const mode=this.mode;if(mode==='accept'&&!/^TS-DI-[A-Za-z0-9_-]{43}$/.test(this.invitationCode.trim())){this.error.set('Enter the invitation code received from your carrier.');return;}if(mode==='revoke'&&this.reason.trim().length<10)return;const common={current_password:this.password,attested:true};let call:Observable<unknown>;if(mode==='invite')call=this.api.invite(this.driverUuid,{...common,request_uuid:this.request});else if(mode==='accept')call=this.api.accept({...common,invitation_code:this.invitationCode.trim()});else call=this.api.revoke(this.target!.uuid,{...common,reason:this.reason.trim()});
  const version=this.revision;let ok=false;this.busy.set(true);this.error.set('');this.op=call.pipe(takeUntilDestroyed(this.destroy),finalize(()=>{if(version!==this.revision)return;this.busy.set(false);this.password='';if(ok&&!this.destroy.destroyed)this.load();})).subscribe({next:(v:any)=>{if(version!==this.revision)return;if(mode==='invite')this.code.set(v.invitation_code??'');if(mode==='accept'){sessionStorage.removeItem('transportseva.driver_invitation_code');this.invitationCode='';}this.clear();this.notice.set(this.tr('Driver access record saved.','ड्राइवर पहुँच रिकॉर्ड सहेजा गया।'));ok=true;},error:e=>this.error.set(apiErrorMessage(e,'Driver access action could not be saved. Refresh and retry.'))});
 }
}

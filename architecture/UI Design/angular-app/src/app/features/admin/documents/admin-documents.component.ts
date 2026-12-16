import {ChangeDetectionStrategy,Component,DestroyRef,inject,signal} from '@angular/core';
import {FormsModule} from '@angular/forms';
import {RouterLink} from '@angular/router';
import {takeUntilDestroyed} from '@angular/core/rxjs-interop';
import {Subscription,finalize} from 'rxjs';
import {API_CONFIG} from '../../../core/api/api-config';
import {ApiAdminDocumentService,AdminDocument,AdminDocumentKind,AdminDocumentView,ADMIN_DOCUMENT_STATUSES} from '../../../core/api/api-admin-document.service';
import {apiErrorMessage} from '../../../core/api/api-error';
import {LanguageService} from '../../../core/i18n';
import {formatDateTime} from '../../../core/utils/date-format';

@Component({selector:'app-admin-documents',standalone:true,imports:[FormsModule,RouterLink],templateUrl:'./admin-documents.component.html',styleUrl:'../../shipper/documents/shipper-documents.scss',changeDetection:ChangeDetectionStrategy.OnPush})
export class AdminDocumentsComponent {
 private readonly api=inject(ApiAdminDocumentService);private readonly destroy=inject(DestroyRef);private readonly language=inject(LanguageService);private read?:Subscription;private file?:Subscription;
 readonly data=signal<AdminDocumentView|null>(null);readonly loading=signal(false);readonly error=signal('');readonly downloading=signal('');readonly downloadError=signal('');
 kind:AdminDocumentKind|undefined=undefined;status='all';search='';readonly dateTime=formatDateTime;
 constructor(){this.load();this.destroy.onDestroy(()=>{this.read?.unsubscribe();this.file?.unsubscribe();});}
 tr(en:string,hi:string){return this.language.lang()==='hi'?hi:en;}
 statuses(){return ADMIN_DOCUMENT_STATUSES[this.data()?.kind??this.kind??'kyc'];}
 label(s:string){const names:Record<string,[string,string]>={pending:['Awaiting review','समीक्षा लंबित'],pending_approval:['Awaiting review','समीक्षा लंबित'],approved:['Approved','स्वीकृत'],approved_with_exceptions:['Approved with exceptions','अपवाद सहित स्वीकृत'],under_exception_review:['Exception review','अपवाद समीक्षा'],rejected:['Needs changes','बदलाव आवश्यक'],other:['Other recorded state','अन्य दर्ज स्थिति']};return names[s]?this.tr(...names[s]):s;}
 choose(kind:AdminDocumentKind){if(this.loading()||this.downloading()||!this.data()?.access[kind])return;this.kind=kind;this.status='all';this.search='';this.load();}
 reset(){if(this.loading()||this.downloading())return;this.kind=undefined;this.status='all';this.search='';this.load();}
 load(page=1){
  if(this.loading()||this.downloading())return;this.read?.unsubscribe();this.loading.set(true);this.error.set('');this.downloadError.set('');
  if(!API_CONFIG.useBackend){this.data.set(null);this.loading.set(false);this.error.set(this.tr('Documents are unavailable without the connected service.','सेवा से जुड़ाव के बिना दस्तावेज़ उपलब्ध नहीं हैं।'));return;}
  this.read=this.api.list(page,this.kind,this.status,this.search.trim()).pipe(takeUntilDestroyed(this.destroy),finalize(()=>this.loading.set(false))).subscribe({next:v=>{this.data.set(v);this.kind=v.kind;},error:e=>{this.data.set(null);this.error.set(apiErrorMessage(e,'Documents could not be loaded. Please retry.'));}});
 }
 download(row:AdminDocument){if(this.loading()||this.downloading()||!row.download_available||!this.data()?.access[row.kind])return;this.downloading.set(row.uuid);this.downloadError.set('');this.file=this.api.download(row.kind,row.uuid).pipe(takeUntilDestroyed(this.destroy),finalize(()=>this.downloading.set(''))).subscribe({next:blob=>{const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=(row.file_name??'document').replace(/[\\/\u0000-\u001f\u007f]/g,'_').slice(0,180);a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);},error:e=>this.downloadError.set(apiErrorMessage(e,'The original document could not be downloaded. Refresh and retry.'))});}
}

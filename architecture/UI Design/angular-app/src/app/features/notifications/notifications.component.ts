import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subject, takeUntil, timeout, timer } from 'rxjs';
import { IconComponent } from '../../shared/components/icon/icon.component';
import { TranslatePipe } from '../../core/i18n';
import { CommunicationMockService } from '../../core/services/communication-mock.service';
import { AppNotification, NotificationCategory } from '../../core/models/communication.model';
import { NotificationNavigationService } from '../../core/services/notification-navigation.service';
import { Router } from '@angular/router';
import { ApiNotificationsService } from '../../core/api/api-notifications.service';
import { API_CONFIG } from '../../core/api/api-config';
import { LanguageService } from '../../core/i18n';
import { formatDateTime } from '../../core/utils/date-format';
import { notificationItem, notificationText } from '../../core/utils/notification-item';
import { NOTIFICATION_COPY } from './notification-copy';

type NotificationFilter = 'all' | 'unread';

const CATEGORY_ICON: Record<NotificationCategory, string> = {
  Booking: 'i-box',
  Payment: 'i-credit-card',
  Trip: 'i-route',
  Document: 'i-doc',
  System: 'i-info',
};

const CATEGORY_KEY: Record<NotificationCategory, string> = {
  Booking: 'notifications.category.booking',
  Payment: 'notifications.category.payment',
  Trip: 'notifications.category.trip',
  Document: 'notifications.category.document',
  System: 'notifications.category.system',
};

/**
 * Notifications — Module 12. Full "view all" page complementing the
 * header bell dropdown. Supports filtering to unread only, marking
 * an individual notification read, and marking all read at once.
 */
@Component({
  selector: 'app-notifications',
  standalone: true,
  imports: [IconComponent, TranslatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './notifications.component.html',
  styleUrl: './notifications.component.scss',
})
export class NotificationsComponent {
  protected readonly comms = inject(CommunicationMockService);
  protected readonly navigation = inject(NotificationNavigationService);
  private readonly router = inject(Router);
  protected readonly categoryIcon = CATEGORY_ICON;
  protected readonly categoryKey = CATEGORY_KEY;
  protected readonly filter = signal<NotificationFilter>('all');
  protected readonly categories = Object.keys(CATEGORY_KEY) as NotificationCategory[];
  protected readonly category = signal('');
  protected readonly draft = signal('');
  private readonly search = signal('');
  protected readonly narrowed = computed(() => !!(this.category() || this.search()));
  protected applyFilters(category: string, term: string): void {
    if (this.loading() || this.comms.writing()) return;
    this.category.set(category);
    this.draft.set(term.trim());
    this.search.set(term.trim());
    this.load();
  }
  private readonly api = inject(ApiNotificationsService);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly notificationText = notificationText;
  protected readonly language = inject(LanguageService);
  protected readonly copy = computed(() => NOTIFICATION_COPY[this.language.lang()]);
  protected readonly backend = API_CONFIG.useBackend;
  protected readonly dateTime = formatDateTime;
  protected readonly loading = signal(false);
  protected readonly error = signal(false);
  protected readonly stale = signal(false);
  protected readonly page = signal(1);
  protected readonly lastPage = signal(1);
  protected readonly total = signal(0);
  protected readonly rows = signal<AppNotification[]>([]);
  private readonly cancelPage = new Subject<void>();
  private readonly token = localStorage.getItem('transportseva.access_token');
  private clearInbox(): void {
    this.cancelPage.next();
    this.loading.set(false);
    this.rows.set([]);
    this.total.set(0);
    this.page.set(1);
    this.lastPage.set(1);
    this.category.set('');
    this.search.set('');
    this.draft.set('');
    this.error.set(true);
  }
  constructor() {
    if (!this.backend) return;
    this.comms.inboxChanges.pipe(takeUntilDestroyed()).subscribe(change => {
      if (change === 'clear') return this.clearInbox();
      this.cancelPage.next();
      this.loading.set(false);
      this.load(this.page());
    });
    this.load();
    timer(15_000,15_000).pipe(takeUntilDestroyed()).subscribe(() => {
      if (!document.hidden && !this.error() && !this.comms.writing()) this.load(this.page(),true);
    });
  }
  protected load(page = 1, poll = false): void {
    if (!this.backend || this.loading() || this.comms.writing()) return;
    this.page.set(page); this.loading.set(true);
    if (!poll) { this.error.set(false); this.rows.set([]); }
    const token = localStorage.getItem('transportseva.access_token');
    if (!token || token !== this.token) return this.clearInbox();
    const sequence = this.comms.beginCountRequest();
    const unread = this.filter() === 'unread';
    const request = this.narrowed()
      ? this.api.page(page,unread,20,{category:this.category(),search:this.search()})
      : this.api.page(page,unread);
    request.pipe(timeout(25_000),takeUntil(this.cancelPage),takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (result) => {
        this.loading.set(false);
        if (token !== localStorage.getItem('transportseva.access_token')) return this.clearInbox();
        if (result.lastPage >= 1 && page > result.lastPage) {
          this.load(result.lastPage);
          return;
        }
        this.rows.set(result.rows.map(notificationItem)); this.lastPage.set(result.lastPage); this.total.set(result.total); this.stale.set(false); this.comms.synchronizeUnreadCount(result.unreadTotal,sequence);
      },
      error: error => {
          if (token !== localStorage.getItem('transportseva.access_token') || [401,403].includes(error.status)) return this.clearInbox();
          this.loading.set(false);
          if (poll) this.stale.set(true); else this.error.set(true);
        },
    });
  }

  protected readonly visibleNotifications = computed(() => {
    if (this.backend) return this.rows();
    const list = this.comms.notifications();
    return this.filter() === 'unread' ? list.filter((n) => !n.read) : list;
  });

  protected setFilter(filter: NotificationFilter): void {
    if (this.loading() || this.comms.writing()) return;
    this.filter.set(filter);
    this.load();
  }

  protected markRead(id: string): void {
    this.comms.markNotificationRead(id);
  }

  protected openNotification(notification: AppNotification): void {
    const destination = this.navigation.destination(notification);
    if (!destination) return;
    // Navigate first so a slow notification PATCH never delays the action
    // screen on the serial local PHP development server.
    this.comms.readAfterNavigation(notification.id, this.router.navigateByUrl(destination));
  }

  protected markAllRead(): void {
    if (!this.narrowed() && !this.draft().trim()) this.comms.markAllNotificationsRead();
  }
}

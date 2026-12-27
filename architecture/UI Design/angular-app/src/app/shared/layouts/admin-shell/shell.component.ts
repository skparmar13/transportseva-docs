import { ChangeDetectionStrategy, Component, computed, effect, HostListener, inject, signal } from '@angular/core';
import { UpperCasePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { IconComponent } from '../../components/icon/icon.component';
import { SessionService } from '../../../core/services/session.service';
import { CommunicationMockService } from '../../../core/services/communication-mock.service';
import { AppNotification, NotificationCategory } from '../../../core/models/communication.model';
import { notificationText } from '../../../core/utils/notification-item';
import { NotificationNavigationService } from '../../../core/services/notification-navigation.service';
import { LanguageService, TranslatePipe } from '../../../core/i18n';
import { NavItem } from '../../../core/models/nav.model';
import { ApiAuthService } from '../../../core/api/api-auth.service';
import { API_CONFIG } from '../../../core/api/api-config';

const CATEGORY_ICON: Record<NotificationCategory, string> = {
  Booking: 'i-box',
  Payment: 'i-credit-card',
  Trip: 'i-route',
  Document: 'i-doc',
  System: 'i-info',
};

/**
 * Single shared shell reused by every portal (Admin, Shipper,
 * Transporter, Truck Owner, Company, Driver). The sidebar/topbar
 * markup mirrors the existing HTML prototype's `.admin-shell` /
 * `.sidebar` / `.topbar` classes 1:1 (see Website/admin/index.html)
 * so styling stays pixel-consistent; only the nav data changes based
 * on the active `PortalConfig` from SessionService.
 */
@Component({
  selector: 'app-shell',
  standalone: true,
  imports: [FormsModule, RouterLink, RouterLinkActive, RouterOutlet, IconComponent, UpperCasePipe, TranslatePipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './shell.component.html',
  styleUrl: './shell.component.scss',
})
export class ShellComponent {
  protected readonly notificationText = notificationText;
  protected readonly language = inject(LanguageService);
  private readonly notificationNavigation = inject(NotificationNavigationService);

  constructor(
    private readonly sessionSvc: SessionService,
    private readonly router: Router,
    private readonly apiAuth: ApiAuthService,
    protected readonly comms: CommunicationMockService,
  ) {
    effect(() => {
      if (API_CONFIG.useBackend && this.sessionSvc.onboardingRequired()) this.comms.clearNotifications();
      else this.comms.startLiveUpdates();
    });
  }

  protected readonly portal = computed(() => this.sessionSvc.portal());
  protected readonly homePath = computed(() => this.sessionSvc.homePath());
  protected readonly user = computed(() => this.sessionSvc.user());

  protected readonly categoryIcon = CATEGORY_ICON;
  protected readonly showBellDropdown = signal(false);
  protected readonly sidebarOpen = signal(false);
  protected readonly sidebarCollapsed = signal(false);
  protected readonly searchTerm = signal('');
  protected readonly searchOpen = signal(false);
  protected readonly searchResults = computed(() => {
    this.language.lang();
    const term = this.searchTerm().trim().toLocaleLowerCase();
    if (!term) return [];
    return this.portal().nav.flatMap((section) => section.items)
      .filter((item) => !item.planned && `${this.language.translate(item.labelKey)} ${item.path}`.toLocaleLowerCase().includes(term))
      .slice(0, 8);
  });

  protected toggleSidebar(): void {
    if (window.matchMedia('(max-width: 900px)').matches) {
      this.sidebarCollapsed.set(false);
      this.sidebarOpen.update((v) => !v);
    }
    else this.sidebarCollapsed.update((v) => !v);
  }

  protected isSidebarExpanded(): boolean {
    return window.matchMedia('(max-width: 900px)').matches ? this.sidebarOpen() : !this.sidebarCollapsed();
  }

  protected closeSidebar(): void {
    this.sidebarOpen.set(false);
  }

  protected navigateToSearchResult(item: NavItem): void {
    this.searchOpen.set(false);
    this.searchTerm.set('');
    this.router.navigate([this.portal().basePath, ...item.path.split('/')]);
  }

  protected handleSearchKeydown(event: KeyboardEvent): void {
    if (event.key === 'Escape') {
      this.searchOpen.set(false);
      this.searchTerm.set('');
    } else if (event.key === 'Enter' && this.searchResults().length) {
      event.preventDefault();
      this.navigateToSearchResult(this.searchResults()[0]);
    }
  }

  @HostListener('document:click', ['$event'])
  protected closeSearchOutside(event: MouseEvent): void {
    if (!(event.target as HTMLElement | null)?.closest('.topbar-search')) this.searchOpen.set(false);
  }

  protected logout(): void {
    this.closeSidebar();
    this.closeBellDropdown();
    this.searchTerm.set('');
    const isPlatformStaff = this.sessionSvc.platformStaff() !== null;
    if (API_CONFIG.useBackend && localStorage.getItem('transportseva.access_token')) {
      this.apiAuth.logout().subscribe({ error: () => this.apiAuth.clearTokens() });
    }
    else if (API_CONFIG.useBackend) {
      this.apiAuth.clearTokens();
    }
    this.sessionSvc.clearPlatformStaff();
    this.sessionSvc.clearBackendUser();
    this.comms.clearNotifications();
    this.sessionSvc.setRole('admin');
    this.router.navigate([isPlatformStaff ? '/auth/staff/login' : '/auth/login']);
  }

  protected toggleBellDropdown(): void {
    this.showBellDropdown.update((v) => !v);
  }

  protected closeBellDropdown(): void {
    this.showBellDropdown.set(false);
  }

  protected openNotification(notification: AppNotification): void {
    const destination = this.notificationNavigation.destination(notification);
    this.closeBellDropdown();
    if (!destination) {
      this.comms.markNotificationRead(notification.id);
      this.viewAllNotifications();
    } else if (this.router.url === this.router.serializeUrl(destination) && typeof window !== 'undefined') {
      // The user may already be looking at this load; reload it to show the
      // event rather than leaving the old application state on screen.
      this.comms.markNotificationRead(notification.id, () => window.location.reload());
    } else {
      // Activate the destination before persisting the bell state.  The local
      // PHP server serves requests serially; sending PATCH /read first can
      // otherwise keep the destination's data request in a visible loader.
      // Delay the background write just enough for the route's request to be
      // dispatched first.
      this.comms.readAfterNavigation(notification.id, this.router.navigateByUrl(destination));
    }
  }

  protected viewAllNotifications(): void {
    this.closeBellDropdown();
    this.router.navigate([this.portal().basePath, 'notifications']);
  }
}

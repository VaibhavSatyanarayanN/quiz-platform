import { useState, useMemo } from 'react';
import { Link } from 'react-router';
import { useAdminOverview, useAdminOrganizations } from '../hooks/use-admin';
import { CreateOrganizationModal } from '../components/CreateOrganizationModal';
import { LoadingSpinner } from '@/components/feedback/LoadingSpinner';
import { Button } from '@/components/ui/Button/Button';
import styles from './AdminDashboardPage.module.css';

// Stable palette tints for avatars (taste-skill v2 identity specification)
const AVATAR_PALETTES = [
  { bg: 'rgba(79, 70, 229, 0.08)', color: '#4338ca', border: 'rgba(79, 70, 229, 0.2)' },
  { bg: 'rgba(13, 148, 136, 0.08)', color: '#0f766e', border: 'rgba(13, 148, 136, 0.2)' },
  { bg: 'rgba(217, 119, 6, 0.08)', color: '#b45309', border: 'rgba(217, 119, 6, 0.2)' },
  { bg: 'rgba(225, 29, 72, 0.08)', color: '#be123c', border: 'rgba(225, 29, 72, 0.2)' },
  { bg: 'rgba(2, 132, 199, 0.08)', color: '#0369a1', border: 'rgba(2, 132, 199, 0.2)' },
  { bg: 'rgba(101, 163, 13, 0.08)', color: '#4d7c0f', border: 'rgba(101, 163, 13, 0.2)' },
  { bg: 'rgba(147, 51, 234, 0.08)', color: '#7e22ce', border: 'rgba(147, 51, 234, 0.2)' },
];

function getAvatarStyle(name: string) {
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash);
  }
  const index = Math.abs(hash) % AVATAR_PALETTES.length;
  return AVATAR_PALETTES[index];
}

function getInitials(name: string) {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 0 || !parts[0]) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export default function AdminDashboardPage() {
  const { data: overview, isLoading: isOverviewLoading } = useAdminOverview();
  const { data: orgsData, isLoading: isOrgsLoading } = useAdminOrganizations();

  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');

  const organizations = useMemo(() => orgsData?.items ?? [], [orgsData]);

  const filteredOrgs = useMemo(() => {
    if (!searchTerm.trim()) return organizations;
    const term = searchTerm.toLowerCase().trim();
    return organizations.filter(
      (org) => org.name.toLowerCase().includes(term) || org.slug.toLowerCase().includes(term),
    );
  }, [organizations, searchTerm]);

  if (isOverviewLoading || isOrgsLoading) {
    return <LoadingSpinner message="Loading platform admin console..." />;
  }

  const totalOrganizations = overview?.totalOrganizations ?? organizations.length;
  const activeOrganizations = overview?.activeOrganizations ?? organizations.filter((o) => o.isActive).length;
  const totalCreators = overview?.totalCreators ?? organizations.reduce((acc, o) => acc + (o.creatorsCount || 0), 0);
  const activePct = totalOrganizations > 0 ? Math.round((activeOrganizations / totalOrganizations) * 100) : 100;
  const avgCreators = totalOrganizations > 0 ? (totalCreators / totalOrganizations).toFixed(1) : '0';

  return (
    <div className={styles.pageContainer}>
      {/* 1. Header Bar */}
      <header className={styles.headerBar}>
        <div className={styles.titleArea}>
          <div className={styles.badgeRow}>
            <span className={styles.scopeBadge}>System Console</span>
            <span className={styles.scopeBadge}>Superadmin</span>
          </div>
          <h1 className={styles.pageTitle}>Platform Administration</h1>
          <p className={styles.pageSubtitle}>
            Manage multi-tenant organizations, provision creator authorizations, and inspect system telemetry.
          </p>
        </div>

        <div className={styles.headerActions}>
          <Link to="/admin/organizations">
            <Button variant="outline">
              <span>Organizations</span>
            </Button>
          </Link>
          <Link to="/admin/users">
            <Button variant="outline">
              <span>Users</span>
            </Button>
          </Link>
          <Button
            variant="primary"
            onClick={() => setIsCreateModalOpen(true)}
            aria-label="Create Organization"
          >
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              style={{ marginRight: 6 }}
              aria-hidden="true"
            >
              <line x1="12" y1="5" x2="12" y2="19" />
              <line x1="5" y1="12" x2="19" y2="12" />
            </svg>
            Create Organization
          </Button>
        </div>
      </header>

      {/* 2. KPI Telemetry Metric Strip */}
      <section className={styles.kpiStrip} aria-label="Platform Health Indicators">
        <div className={styles.kpiCard}>
          <span className={styles.kpiLabel}>Total Tenants</span>
          <span className={`${styles.kpiValue} ${styles.kpiValueBrand}`}>{totalOrganizations}</span>
          <span className={styles.kpiSubtext}>Registered institutional tenants</span>
        </div>

        <div className={styles.kpiCard}>
          <span className={styles.kpiLabel}>Active Organizations</span>
          <span className={`${styles.kpiValue} ${styles.kpiValueSuccess}`}>{activeOrganizations}</span>
          <span className={styles.kpiSubtext}>{activePct}% operational availability</span>
        </div>

        <div className={styles.kpiCard}>
          <span className={styles.kpiLabel}>Total Creators</span>
          <span className={styles.kpiValue}>{totalCreators}</span>
          <span className={styles.kpiSubtext}>Provisioned quiz author accounts</span>
        </div>

        <div className={styles.kpiCard}>
          <span className={styles.kpiLabel}>Creator Density</span>
          <span className={styles.kpiValue}>{avgCreators}</span>
          <span className={styles.kpiSubtext}>Avg creators per organization</span>
        </div>
      </section>

      {/* 3. Main Work Area Two-Column Grid */}
      <div className={styles.contentGrid}>
        {/* Main Column: Organizations Summary Table */}
        <main className={styles.mainColumn}>
          <section className={styles.sectionCard} aria-labelledby="orgs-summary-title">
            <header className={styles.sectionHeader}>
              <div className={styles.sectionTitleRow}>
                <h2 id="orgs-summary-title" className={styles.sectionTitle}>Organizations Directory</h2>
                <span className={styles.countBadge}>{filteredOrgs.length}</span>
              </div>
              <Link to="/admin/organizations" className={styles.headerLink}>
                <span>Manage all ({organizations.length})</span>
                <svg
                  width="12"
                  height="12"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <polyline points="9 18 15 12 9 6" />
                </svg>
              </Link>
            </header>

            {/* Quick Search Bar */}
            <div className={styles.filterBar}>
              <div className={styles.searchInputWrapper}>
                <svg
                  className={styles.searchIcon}
                  width="14"
                  height="14"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <circle cx="11" cy="11" r="8" />
                  <line x1="21" y1="21" x2="16.65" y2="16.65" />
                </svg>
                <input
                  type="text"
                  className={styles.searchInput}
                  placeholder="Filter by name or slug..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  aria-label="Filter organizations"
                />
              </div>
            </div>

            {filteredOrgs.length === 0 ? (
              <div className={styles.emptyState}>
                <div className={styles.emptyStateIcon} aria-hidden="true">
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="2" y="7" width="20" height="14" rx="2" ry="2" />
                    <path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16" />
                  </svg>
                </div>
                <h3 className={styles.emptyStateTitle}>
                  {organizations.length === 0 ? 'No Organizations Created' : 'No Matching Tenants'}
                </h3>
                <p className={styles.emptyStateText}>
                  {organizations.length === 0
                    ? 'Create your first organization tenant to start onboarding creators and hosting scoped assessments.'
                    : `No organizations match the filter query "${searchTerm}".`}
                </p>
                {organizations.length === 0 && (
                  <Button variant="primary" size="sm" onClick={() => setIsCreateModalOpen(true)}>
                    + Create First Organization
                  </Button>
                )}
              </div>
            ) : (
              <div className={styles.tableWrapper}>
                <table className={styles.dataTable}>
                  <thead>
                    <tr>
                      <th>Organization</th>
                      <th>Slug</th>
                      <th>Status</th>
                      <th>Creators</th>
                      <th className={styles.thRight}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredOrgs.slice(0, 6).map((org) => {
                      const avatar = getAvatarStyle(org.name);
                      return (
                        <tr key={org.id}>
                          <td>
                            <div className={styles.orgCell}>
                              <div
                                className={styles.orgAvatar}
                                style={{
                                  backgroundColor: avatar.bg,
                                  color: avatar.color,
                                  borderColor: avatar.border,
                                }}
                                aria-hidden="true"
                              >
                                {getInitials(org.name)}
                              </div>
                              <div className={styles.orgInfo}>
                                <span className={styles.orgName}>{org.name}</span>
                              </div>
                            </div>
                          </td>
                          <td>
                            <code className={styles.orgSlug}>{org.slug}</code>
                          </td>
                          <td>
                            <span className={org.isActive ? styles.statusPillActive : styles.statusPillInactive}>
                              <span className={styles.statusDot} aria-hidden="true" />
                              {org.isActive ? 'Active' : 'Inactive'}
                            </span>
                          </td>
                          <td>
                            <span className={styles.creatorsCount}>
                              {org.creatorsCount} creator{org.creatorsCount !== 1 ? 's' : ''}
                            </span>
                          </td>
                          <td className={styles.tdRight}>
                            <Link to={`/admin/organizations/${org.id}`}>
                              <Button variant="outline" size="sm">
                                <span>Manage</span>
                                <svg
                                  width="12"
                                  height="12"
                                  viewBox="0 0 24 24"
                                  fill="none"
                                  stroke="currentColor"
                                  strokeWidth="2"
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                  style={{ marginLeft: 4 }}
                                  aria-hidden="true"
                                >
                                  <polyline points="9 18 15 12 9 6" />
                                </svg>
                              </Button>
                            </Link>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </main>

        {/* Side Column: Platform Policy & Governance Context */}
        <aside className={styles.sideColumn}>
          {/* Security & Access Policy Card */}
          <section className={styles.sectionCard} aria-labelledby="policy-heading">
            <header className={styles.sectionHeader}>
              <h2 id="policy-heading" className={styles.sectionTitle}>System Governance</h2>
            </header>
            <div className={styles.sidebarList}>
              <div className={styles.sidebarRow}>
                <span className={styles.sidebarLabel}>Multi-Tenancy Mode</span>
                <span className={styles.sidebarValue}>Strictly Scoped</span>
              </div>
              <div className={styles.sidebarRow}>
                <span className={styles.sidebarLabel}>Access Architecture</span>
                <span className={styles.sidebarValue}>Role-Based (RBAC)</span>
              </div>
              <div className={styles.sidebarRow}>
                <span className={styles.sidebarLabel}>Assessment Isolation</span>
                <span className={styles.sidebarValue}>Tenant Boundaries</span>
              </div>
              <div className={styles.sidebarRow}>
                <span className={styles.sidebarLabel}>Console Authority</span>
                <span className={styles.sidebarValue}>Platform Superadmin</span>
              </div>
            </div>
          </section>

          {/* Quick Operations Card */}
          <section className={styles.sectionCard} aria-labelledby="quick-ops-heading">
            <header className={styles.sectionHeader}>
              <h2 id="quick-ops-heading" className={styles.sectionTitle}>Tenant Operations</h2>
            </header>
            <div className={styles.quickActionBox}>
              <p className={styles.quickActionText}>
                Organizations partition users, authoring studios, and learner enrollments. Only creators assigned to an active organization can publish quizzes.
              </p>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setIsCreateModalOpen(true)}
              >
                + Provision New Organization
              </Button>
            </div>
          </section>
        </aside>
      </div>

      {/* 4. Modal to Create Organization */}
      <CreateOrganizationModal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
      />
    </div>
  );
}

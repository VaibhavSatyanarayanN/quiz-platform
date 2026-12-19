import { useState, useMemo } from 'react';
import { Link } from 'react-router';
import { useAdminOrganizations, useDeleteOrganization } from '../hooks/use-admin';
import { CreateOrganizationModal } from '../components/CreateOrganizationModal';
import { EditOrganizationModal } from '../components/EditOrganizationModal';
import { OverridePlanModal } from '../components/OverridePlanModal';
import { DeleteConfirmModal } from '../components/DeleteConfirmModal';
import type { AdminOrganizationListItem } from '../types/admin.types';
import { LoadingSpinner } from '@/components/feedback/LoadingSpinner';
import { Alert } from '@/components/feedback/Alert';
import { Button } from '@/components/ui/Button/Button';
import { formatDate } from '@/lib/utils/formatters';
import styles from './AdminOrganizationsPage.module.css';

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

type StatusFilter = 'all' | 'active' | 'inactive';

export default function AdminOrganizationsPage() {
  const { data, isLoading, error, refetch } = useAdminOrganizations();
  const deleteOrgMutation = useDeleteOrganization();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingOrg, setEditingOrg] = useState<AdminOrganizationListItem | null>(null);
  const [planOrg, setPlanOrg] = useState<AdminOrganizationListItem | null>(null);
  const [deletingOrg, setDeletingOrg] = useState<AdminOrganizationListItem | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [banner, setBanner] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');

  const organizations = useMemo(() => data?.items ?? [], [data]);

  const totalCount = organizations.length;
  const activeCount = useMemo(() => organizations.filter((o) => o.isActive).length, [organizations]);
  const inactiveCount = totalCount - activeCount;
  const totalCreators = useMemo(
    () => organizations.reduce((acc, o) => acc + (o.creatorsCount || 0), 0),
    [organizations],
  );

  const filteredOrganizations = useMemo(() => {
    let result = organizations;

    if (statusFilter === 'active') {
      result = result.filter((o) => o.isActive);
    } else if (statusFilter === 'inactive') {
      result = result.filter((o) => !o.isActive);
    }

    if (searchTerm.trim()) {
      const term = searchTerm.toLowerCase().trim();
      result = result.filter(
        (org) => org.name.toLowerCase().includes(term) || org.slug.toLowerCase().includes(term),
      );
    }

    return result;
  }, [organizations, statusFilter, searchTerm]);

  if (isLoading) {
    return <LoadingSpinner message="Loading organizations directory..." />;
  }

  return (
    <div className={styles.pageContainer}>
      {/* 1. Header Bar & Navigation */}
      <header className={styles.headerBar}>
        <div className={styles.titleArea}>
          <nav className={styles.breadcrumbRow} aria-label="Breadcrumb">
            <Link to="/admin" className={styles.backLink}>
              <svg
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
                <line x1="19" y1="12" x2="5" y2="12" />
                <polyline points="12 19 5 12 12 5" />
              </svg>
              <span>Admin Console</span>
            </Link>
            <span className={styles.breadcrumbDivider} aria-hidden="true">/</span>
            <span className={styles.breadcrumbCurrent}>Organizations</span>
          </nav>

          <h1 className={styles.pageTitle}>Tenant Organizations</h1>
          <p className={styles.pageSubtitle}>
            Manage multi-tenant boundaries, inspect creator capacity, and control organization access.
          </p>
        </div>

        <div className={styles.headerActions}>
          <Button
            variant="primary"
            onClick={() => setIsModalOpen(true)}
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

      {banner && (
        <div style={{ marginBottom: '16px' }}>
          <Alert variant="success" onClose={() => setBanner(null)}>
            {banner}
          </Alert>
        </div>
      )}

      {/* 2. KPI Telemetry Metric Strip */}
      <section className={styles.kpiStrip} aria-label="Tenant Statistics">
        <div className={styles.kpiCard}>
          <span className={styles.kpiLabel}>Total Tenants</span>
          <span className={styles.kpiValue}>{totalCount}</span>
          <span className={styles.kpiSubtext}>Registered organizations</span>
        </div>

        <div className={styles.kpiCard}>
          <span className={styles.kpiLabel}>Active Organizations</span>
          <span className={`${styles.kpiValue} ${styles.kpiValueSuccess}`}>{activeCount}</span>
          <span className={styles.kpiSubtext}>
            {totalCount > 0 ? `${Math.round((activeCount / totalCount) * 100)}% operational` : 'No organizations'}
          </span>
        </div>

        <div className={styles.kpiCard}>
          <span className={styles.kpiLabel}>Inactive / Archived</span>
          <span className={styles.kpiValue}>{inactiveCount}</span>
          <span className={styles.kpiSubtext}>Suspended environments</span>
        </div>

        <div className={styles.kpiCard}>
          <span className={styles.kpiLabel}>Total Creators</span>
          <span className={styles.kpiValue}>{totalCreators}</span>
          <span className={styles.kpiSubtext}>Allocated quiz authors</span>
        </div>
      </section>

      {/* 3. Main Organizations Directory Card */}
      {error ? (
        <div className={styles.errorContainer} role="alert">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <circle cx="12" cy="12" r="10" />
            <line x1="12" y1="8" x2="12" y2="12" />
            <line x1="12" y1="16" x2="12.01" y2="16" />
          </svg>
          <div>
            <strong>Failed to load organizations:</strong> {error instanceof Error ? error.message : 'Unknown error occurred'}
          </div>
        </div>
      ) : organizations.length === 0 ? (
        <section className={styles.tableCard}>
          <div className={styles.emptyState}>
            <div className={styles.emptyStateIcon} aria-hidden="true">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
                <rect x="2" y="7" width="20" height="14" rx="2" ry="2" />
                <path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16" />
              </svg>
            </div>
            <h3 className={styles.emptyStateTitle}>No Organizations Registered</h3>
            <p className={styles.emptyStateText}>
              Create your first organization tenant to onboard creators and begin hosting isolated assessments.
            </p>
            <Button variant="primary" onClick={() => setIsModalOpen(true)}>
              + Create First Organization
            </Button>
          </div>
        </section>
      ) : (
        <section className={styles.tableCard}>
          {/* Toolbar & Filters */}
          <div className={styles.toolbar}>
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
                placeholder="Search organizations or slug..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                aria-label="Search organizations"
              />
            </div>

            <div className={styles.filterTabs} role="tablist" aria-label="Status Filter">
              <button
                type="button"
                role="tab"
                aria-selected={statusFilter === 'all'}
                className={`${styles.filterTab} ${statusFilter === 'all' ? styles.filterTabActive : ''}`}
                onClick={() => setStatusFilter('all')}
              >
                All ({totalCount})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={statusFilter === 'active'}
                className={`${styles.filterTab} ${statusFilter === 'active' ? styles.filterTabActive : ''}`}
                onClick={() => setStatusFilter('active')}
              >
                Active ({activeCount})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={statusFilter === 'inactive'}
                className={`${styles.filterTab} ${statusFilter === 'inactive' ? styles.filterTabActive : ''}`}
                onClick={() => setStatusFilter('inactive')}
              >
                Inactive ({inactiveCount})
              </button>
            </div>
          </div>

          {filteredOrganizations.length === 0 ? (
            <div className={styles.emptyState}>
              <div className={styles.emptyStateIcon} aria-hidden="true">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="11" cy="11" r="8" />
                  <line x1="21" y1="21" x2="16.65" y2="16.65" />
                </svg>
              </div>
              <h3 className={styles.emptyStateTitle}>No Matching Organizations</h3>
              <p className={styles.emptyStateText}>
                No tenant organizations match the current filter criteria or query.
              </p>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setSearchTerm('');
                  setStatusFilter('all');
                }}
              >
                Clear Filters
              </Button>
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
                    <th>Created</th>
                    <th className={styles.thRight}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredOrganizations.map((org) => {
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
                        <td className={styles.dateCell}>{formatDate(org.createdAt)}</td>
                        <td className={styles.tdRight}>
                          <div className={styles.actionsGroup}>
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
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => setPlanOrg(org)}
                              aria-label={`Assign plan for ${org.name}`}
                            >
                              Plan
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => setEditingOrg(org)}
                              aria-label={`Edit ${org.name}`}
                            >
                              Edit
                            </Button>
                            <Button
                              variant="danger"
                              size="sm"
                              onClick={() => {
                                setDeleteError(null);
                                setDeletingOrg(org);
                              }}
                              aria-label={`Delete ${org.name}`}
                            >
                              Delete
                            </Button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* 4. Modals for Organization Creation, Editing, and Deletion */}
      <CreateOrganizationModal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} />

      <EditOrganizationModal
        isOpen={Boolean(editingOrg)}
        onClose={() => setEditingOrg(null)}
        organization={editingOrg}
      />

      <OverridePlanModal
        isOpen={Boolean(planOrg)}
        onClose={() => setPlanOrg(null)}
        organization={planOrg ? { id: planOrg.id, name: planOrg.name } : null}
        onSuccess={(msg) => {
          setBanner(msg);
          setTimeout(() => setBanner(null), 5000);
        }}
      />

      <DeleteConfirmModal
        isOpen={Boolean(deletingOrg)}
        onClose={() => {
          setDeletingOrg(null);
          setDeleteError(null);
        }}
        onConfirm={() => {
          if (deletingOrg) {
            deleteOrgMutation.mutate(deletingOrg.id, {
              onSuccess: () => {
                const name = deletingOrg.name;
                setDeletingOrg(null);
                setDeleteError(null);
                setBanner(`Organization "${name}" was successfully deleted.`);
                refetch();
                setTimeout(() => setBanner(null), 4000);
              },
              onError: (err) => {
                setDeleteError(err instanceof Error ? err.message : 'Failed to delete organization');
              },
            });
          }
        }}
        title="Delete Organization"
        description={`Are you sure you want to permanently delete "${deletingOrg?.name}"? All associated classrooms, student enrollments, teacher assignments, and quiz links within this tenant boundary will be removed.`}
        confirmText="Delete Organization"
        isLoading={deleteOrgMutation.isPending}
        error={deleteError}
      />
    </div>
  );
}

import { useState, useMemo } from 'react';
import { Link } from 'react-router';
import { useAuth } from '@/features/auth/hooks/use-auth';
import { useAdminUsers, useDeleteUser } from '../hooks/use-admin';
import { EditUserModal } from '../components/EditUserModal';
import { DeleteConfirmModal } from '../components/DeleteConfirmModal';
import type { AdminUserItem } from '../types/admin.types';
import { LoadingSpinner } from '@/components/feedback/LoadingSpinner';
import { Alert } from '@/components/feedback/Alert';
import { Button } from '@/components/ui/Button/Button';
import { formatDate } from '@/lib/utils/formatters';
import styles from './AdminUsersPage.module.css';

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

type RoleFilter = 'ALL' | 'USER' | 'CREATOR' | 'ADMIN';

export default function AdminUsersPage() {
  const { user: currentUser } = useAuth();
  const { data, isLoading, error, refetch } = useAdminUsers();
  const deleteUserMutation = useDeleteUser();

  const [searchTerm, setSearchTerm] = useState('');
  const [roleFilter, setRoleFilter] = useState<RoleFilter>('ALL');
  const [editingUser, setEditingUser] = useState<AdminUserItem | null>(null);
  const [deletingUser, setDeletingUser] = useState<AdminUserItem | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [banner, setBanner] = useState<string | null>(null);

  const users = useMemo(() => data?.items ?? [], [data]);

  const totalUsers = users.length;
  const userCount = useMemo(() => users.filter((u) => u.role === 'USER').length, [users]);
  const creatorCount = useMemo(() => users.filter((u) => u.role === 'CREATOR').length, [users]);
  const adminCount = useMemo(() => users.filter((u) => u.role === 'ADMIN').length, [users]);

  const filteredUsers = useMemo(() => {
    let result = users;

    if (roleFilter !== 'ALL') {
      result = result.filter((u) => u.role === roleFilter);
    }

    if (searchTerm.trim()) {
      const term = searchTerm.toLowerCase().trim();
      result = result.filter(
        (u) => u.username.toLowerCase().includes(term) || u.email.toLowerCase().includes(term),
      );
    }

    return result;
  }, [users, roleFilter, searchTerm]);

  if (isLoading) {
    return <LoadingSpinner message="Loading platform users directory..." />;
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
            <span className={styles.breadcrumbCurrent}>Users</span>
          </nav>

          <h1 className={styles.pageTitle}>Platform Users Directory</h1>
          <p className={styles.pageSubtitle}>
            Inspect all registered platform users, edit authorization permissions, modify statuses, and manage accounts.
          </p>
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
      <section className={styles.kpiStrip} aria-label="User Account Statistics">
        <div className={styles.kpiCard}>
          <span className={styles.kpiLabel}>Total Accounts</span>
          <span className={styles.kpiValue}>{totalUsers}</span>
          <span className={styles.kpiSubtext}>Registered identities</span>
        </div>

        <div className={styles.kpiCard}>
          <span className={styles.kpiLabel}>Learners (USER)</span>
          <span className={`${styles.kpiValue} ${styles.kpiValueBrand}`}>{userCount}</span>
          <span className={styles.kpiSubtext}>Student assessment takers</span>
        </div>

        <div className={styles.kpiCard}>
          <span className={styles.kpiLabel}>Creators (CREATOR)</span>
          <span className={styles.kpiValue}>{creatorCount}</span>
          <span className={styles.kpiSubtext}>Authorized quiz authors</span>
        </div>

        <div className={styles.kpiCard}>
          <span className={styles.kpiLabel}>Administrators</span>
          <span className={`${styles.kpiValue} ${styles.kpiValueSuccess}`}>{adminCount}</span>
          <span className={styles.kpiSubtext}>Superadmin console operators</span>
        </div>
      </section>

      {/* 3. Main Users Directory Card */}
      {error ? (
        <div className={styles.errorContainer} role="alert">
          <strong>Failed to load users:</strong> {error instanceof Error ? error.message : 'Unknown error occurred'}
        </div>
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
                placeholder="Search username or email..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                aria-label="Search users"
              />
            </div>

            <div className={styles.filterTabs} role="tablist" aria-label="Role Filter">
              <button
                type="button"
                role="tab"
                aria-selected={roleFilter === 'ALL'}
                className={`${styles.filterTab} ${roleFilter === 'ALL' ? styles.filterTabActive : ''}`}
                onClick={() => setRoleFilter('ALL')}
              >
                All ({totalUsers})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={roleFilter === 'USER'}
                className={`${styles.filterTab} ${roleFilter === 'USER' ? styles.filterTabActive : ''}`}
                onClick={() => setRoleFilter('USER')}
              >
                Learners ({userCount})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={roleFilter === 'CREATOR'}
                className={`${styles.filterTab} ${roleFilter === 'CREATOR' ? styles.filterTabActive : ''}`}
                onClick={() => setRoleFilter('CREATOR')}
              >
                Creators ({creatorCount})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={roleFilter === 'ADMIN'}
                className={`${styles.filterTab} ${roleFilter === 'ADMIN' ? styles.filterTabActive : ''}`}
                onClick={() => setRoleFilter('ADMIN')}
              >
                Admins ({adminCount})
              </button>
            </div>
          </div>

          {filteredUsers.length === 0 ? (
            <div className={styles.emptyState}>
              <h3 className={styles.emptyStateTitle}>No Matching Users</h3>
              <p className={styles.emptyStateText}>
                No user accounts match the current filter criteria or query.
              </p>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setSearchTerm('');
                  setRoleFilter('ALL');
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
                    <th>User</th>
                    <th>Email</th>
                    <th>Role</th>
                    <th>Status</th>
                    <th>Joined</th>
                    <th className={styles.thRight}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredUsers.map((u) => {
                    const avatar = getAvatarStyle(u.username);
                    const isSelf = u.id === currentUser?.userId;
                    return (
                      <tr key={u.id}>
                        <td>
                          <div className={styles.userCell}>
                            <div
                              className={styles.userAvatar}
                              style={{
                                backgroundColor: avatar.bg,
                                color: avatar.color,
                                borderColor: avatar.border,
                              }}
                              aria-hidden="true"
                            >
                              {getInitials(u.username)}
                            </div>
                            <div className={styles.userInfo}>
                              <span className={styles.userName}>
                                {u.username} {isSelf && <span style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>(You)</span>}
                              </span>
                            </div>
                          </div>
                        </td>
                        <td>
                          <span className={styles.userEmail}>{u.email}</span>
                        </td>
                        <td>
                          {u.role === 'ADMIN' ? (
                            <span className={styles.roleBadgeAdmin}>ADMIN</span>
                          ) : u.role === 'CREATOR' ? (
                            <span className={styles.roleBadgeCreator}>CREATOR</span>
                          ) : (
                            <span className={styles.roleBadgeUser}>USER</span>
                          )}
                        </td>
                        <td>
                          <span className={u.isActive ? styles.statusPillActive : styles.statusPillInactive}>
                            <span className={styles.statusDot} aria-hidden="true" />
                            {u.isActive ? 'Active' : 'Inactive'}
                          </span>
                        </td>
                        <td className={styles.dateCell}>{formatDate(u.createdAt)}</td>
                        <td className={styles.tdRight}>
                          <div className={styles.actionsGroup}>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => setEditingUser(u)}
                              aria-label={`Edit ${u.username}`}
                            >
                              Edit
                            </Button>
                            {!isSelf && (
                              <Button
                                variant="danger"
                                size="sm"
                                onClick={() => {
                                  setDeleteError(null);
                                  setDeletingUser(u);
                                }}
                                aria-label={`Delete ${u.username}`}
                              >
                                Delete
                              </Button>
                            )}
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

      {/* Edit and Delete Modals */}
      <EditUserModal
        user={editingUser}
        isOpen={Boolean(editingUser)}
        onClose={() => setEditingUser(null)}
      />

      <DeleteConfirmModal
        isOpen={Boolean(deletingUser)}
        onClose={() => {
          setDeletingUser(null);
          setDeleteError(null);
        }}
        onConfirm={() => {
          if (deletingUser) {
            deleteUserMutation.mutate(deletingUser.id, {
              onSuccess: () => {
                const name = deletingUser.username;
                setDeletingUser(null);
                setDeleteError(null);
                setBanner(`User account "${name}" was successfully deleted.`);
                refetch();
                setTimeout(() => setBanner(null), 4000);
              },
              onError: (err) => {
                setDeleteError(err instanceof Error ? err.message : 'Failed to delete user');
              },
            });
          }
        }}
        title="Delete User Account"
        description={`Are you sure you want to permanently delete "${deletingUser?.username}" (${deletingUser?.email})? All associated classroom enrollments and quiz attempts will be removed. This action cannot be undone.`}
        confirmText="Delete User"
        isLoading={deleteUserMutation.isPending}
        error={deleteError}
      />
    </div>
  );
}

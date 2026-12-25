import { useMemo, useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router';
import {
  useAdminOrganizationDetails,
  useAdminOrganizationCreators,
  useUpdateCreatorStatus,
  useDeleteOrganization,
  useDeleteCreator,
} from '../hooks/use-admin';
import { CreateCreatorModal } from '../components/CreateCreatorModal';
import { EditOrganizationModal } from '../components/EditOrganizationModal';
import { EditCreatorModal } from '../components/EditCreatorModal';
import { DeleteConfirmModal } from '../components/DeleteConfirmModal';
import type { AdminCreatorItem } from '../types/admin.types';
import { LoadingSpinner } from '@/components/feedback/LoadingSpinner';
import { Card, CardBody, CardHeader, CardTitle, CardDescription } from '@/components/ui/Card/Card';
import { Badge } from '@/components/ui/Badge/Badge';
import { Button } from '@/components/ui/Button/Button';
import { Alert } from '@/components/feedback/Alert';
import { TableContainer, Table, Thead, Tbody, Tr, Th, Td } from '@/components/ui/Table/Table';
import { formatDate } from '@/lib/utils/formatters';

type RoleFilter = 'all' | 'admin' | 'teacher' | 'student';

function formatMemberRoleBadge(member: AdminCreatorItem): {
  label: string;
  variant: 'brand' | 'success' | 'neutral' | 'warning';
} {
  if (member.role === 'admin') {
    const level = member.adminType === 'manager' ? 'Manager' : 'Principal';
    return { label: `Admin · ${level}`, variant: 'brand' };
  }
  if (member.role === 'teacher') {
    return { label: 'Teacher', variant: 'success' };
  }
  return { label: 'Student', variant: 'neutral' };
}

export default function AdminOrganizationDetailPage() {
  const { organizationId } = useParams<{ organizationId: string }>();
  const navigate = useNavigate();

  const {
    data: org,
    isLoading: isOrgLoading,
    error: orgError,
  } = useAdminOrganizationDetails(organizationId ?? '');

  const {
    data: creatorsData,
    isLoading: isCreatorsLoading,
  } = useAdminOrganizationCreators(organizationId ?? '');

  const updateStatusMutation = useUpdateCreatorStatus();
  const deleteOrgMutation = useDeleteOrganization();
  const deleteCreatorMutation = useDeleteCreator();

  const [roleFilter, setRoleFilter] = useState<RoleFilter>('all');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isEditOrgModalOpen, setIsEditOrgModalOpen] = useState(false);
  const [isDeleteOrgModalOpen, setIsDeleteOrgModalOpen] = useState(false);
  const [deleteOrgError, setDeleteOrgError] = useState<string | null>(null);
  const [editingCreator, setEditingCreator] = useState<AdminCreatorItem | null>(null);
  const [deletingCreator, setDeletingCreator] = useState<AdminCreatorItem | null>(null);
  const [deleteCreatorError, setDeleteCreatorError] = useState<string | null>(null);
  const [banner, setBanner] = useState<string | null>(null);

  const members = useMemo(() => creatorsData?.items ?? [], [creatorsData]);

  const counts = useMemo(() => {
    let admin = 0;
    let teacher = 0;
    let student = 0;
    for (const m of members) {
      if (m.role === 'admin') admin += 1;
      else if (m.role === 'teacher') teacher += 1;
      else student += 1;
    }
    return { all: members.length, admin, teacher, student };
  }, [members]);

  const filteredMembers = useMemo(() => {
    if (roleFilter === 'all') return members;
    return members.filter((m) => m.role === roleFilter);
  }, [members, roleFilter]);

  if (isOrgLoading || isCreatorsLoading) {
    return <LoadingSpinner message="Loading organization details..." />;
  }

  if (orgError || !org) {
    return (
      <div style={{ padding: '24px' }}>
        <Alert variant="danger">
          {orgError instanceof Error ? orgError.message : 'Organization not found.'}
        </Alert>
        <div style={{ marginTop: '16px' }}>
          <Link to="/admin/organizations">
            <Button variant="outline">Back to Organizations</Button>
          </Link>
        </div>
      </div>
    );
  }

  const handleToggleStatus = (userId: string, currentStatus: boolean) => {
    if (!organizationId) return;
    const newStatus = !currentStatus;

    updateStatusMutation.mutate(
      {
        organizationId,
        userId,
        isActive: newStatus,
      },
      {
        onSuccess: () => {
          setBanner(`Member status updated to ${newStatus ? 'Active' : 'Deactivated'}.`);
          setTimeout(() => setBanner(null), 3500);
        },
      },
    );
  };

  const filterTabs: Array<{ key: RoleFilter; label: string; count: number }> = [
    { key: 'all', label: 'All Members', count: counts.all },
    { key: 'admin', label: 'Admins', count: counts.admin },
    { key: 'teacher', label: 'Teachers', count: counts.teacher },
    { key: 'student', label: 'Students', count: counts.student },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
      {/* Top Breadcrumb & Actions */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '16px' }}>
        <div>
          <Link to="/admin/organizations" style={{ fontSize: '0.8125rem', color: 'var(--brand-600)', textDecoration: 'none' }}>
            Back to Organizations
          </Link>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginTop: '6px' }}>
            <h1 style={{ fontSize: '1.375rem', fontWeight: 600, margin: 0, letterSpacing: '-0.02em' }}>{org.name}</h1>
            <Badge variant={org.isActive ? 'success' : 'neutral'} size="sm">
              {org.isActive ? '● Active' : '● Inactive'}
            </Badge>
          </div>
          <p style={{ color: 'var(--color-text-secondary)', fontSize: '0.875rem', margin: '4px 0 0 0' }}>
            Manage organization admins, teachers, students, and subscription quotas
          </p>
        </div>

        <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
          <Link to={`/admin/organizations/${org.id}/plan`}>
            <Button variant="outline">
              Manage Plan &amp; Quotas
            </Button>
          </Link>
          <Button variant="outline" onClick={() => setIsEditOrgModalOpen(true)}>
            Edit Organization
          </Button>
          <Button
            variant="danger"
            onClick={() => {
              setDeleteOrgError(null);
              setIsDeleteOrgModalOpen(true);
            }}
          >
            Delete Organization
          </Button>
          <Button variant="primary" onClick={() => setIsModalOpen(true)}>
            + Add Member
          </Button>
        </div>
      </div>

      {banner && <Alert variant="success">{banner}</Alert>}

      {/* Organization Members Card */}
      <Card variant="default">
        <CardHeader>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
            <div>
              <CardTitle>Organization Members ({members.length})</CardTitle>
              <CardDescription>
                Admins, teachers, and students affiliated with {org.name}.
              </CardDescription>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <div
                role="tablist"
                aria-label="Filter organization members by role"
                style={{
                  display: 'inline-flex',
                  gap: '4px',
                  padding: '3px',
                  borderRadius: '8px',
                  background: 'var(--color-bg-subtle, #f1f5f9)',
                  border: '1px solid var(--color-border)',
                }}
              >
                {filterTabs.map((tab) => {
                  const active = roleFilter === tab.key;
                  return (
                    <button
                      key={tab.key}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setRoleFilter(tab.key)}
                      style={{
                        border: 'none',
                        borderRadius: '6px',
                        padding: '5px 10px',
                        fontSize: '0.78rem',
                        fontWeight: active ? 600 : 500,
                        cursor: 'pointer',
                        background: active ? 'var(--color-surface, #ffffff)' : 'transparent',
                        color: active ? 'var(--color-text-primary)' : 'var(--color-text-secondary)',
                        boxShadow: active ? '0 1px 2px rgba(0,0,0,0.06)' : 'none',
                      }}
                    >
                      {tab.label} ({tab.count})
                    </button>
                  );
                })}
              </div>
              <Button variant="outline" size="sm" onClick={() => setIsModalOpen(true)}>
                + Add Member
              </Button>
            </div>
          </div>
        </CardHeader>

        <CardBody style={{ padding: 0 }}>
          {filteredMembers.length === 0 ? (
            <div style={{ padding: '36px', textAlign: 'center', color: 'var(--color-text-secondary)' }}>
              {members.length === 0
                ? 'No members in this organization yet. Click "+ Add Member" above to create an admin, teacher, or student.'
                : 'No members match the selected role filter.'}
            </div>
          ) : (
            <TableContainer>
              <Table>
                <Thead>
                  <Tr>
                    <Th>Member</Th>
                    <Th>Contact</Th>
                    <Th>Org Role</Th>
                    <Th>Status</Th>
                    <Th>Joined</Th>
                    <Th style={{ textAlign: 'right' }}>Actions</Th>
                  </Tr>
                </Thead>
                <Tbody>
                  {filteredMembers.map((member) => {
                    const roleBadge = formatMemberRoleBadge(member);
                    return (
                      <Tr key={member.id}>
                        <Td>
                          <div style={{ fontWeight: 600 }}>{member.username}</div>
                          {member.rollNumber && (
                            <div style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>
                              Roll: {member.rollNumber}
                            </div>
                          )}
                        </Td>
                        <Td style={{ fontSize: '0.875rem' }}>
                          <div>{member.email}</div>
                          {member.phone && (
                            <div style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>
                              {member.phone}
                            </div>
                          )}
                        </Td>
                        <Td>
                          <Badge variant={roleBadge.variant} size="sm">
                            {roleBadge.label}
                          </Badge>
                        </Td>
                        <Td>
                          <Badge variant={member.isActive ? 'success' : 'danger'} size="sm">
                            {member.isActive ? 'Active' : 'Deactivated'}
                          </Badge>
                        </Td>
                        <Td style={{ fontSize: '0.8125rem', color: 'var(--color-text-secondary)' }}>
                          {formatDate(member.createdAt)}
                        </Td>
                        <Td style={{ textAlign: 'right' }}>
                          <div style={{ display: 'inline-flex', gap: '6px', alignItems: 'center' }}>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => setEditingCreator(member)}
                              aria-label={`Edit ${member.username}`}
                            >
                              Edit
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => handleToggleStatus(member.userId, member.isActive)}
                              isLoading={updateStatusMutation.isPending}
                            >
                              {member.isActive ? 'Deactivate' : 'Activate'}
                            </Button>
                            <Button
                              variant="danger"
                              size="sm"
                              onClick={() => {
                                setDeleteCreatorError(null);
                                setDeletingCreator(member);
                              }}
                              aria-label={`Delete ${member.username}`}
                            >
                              Delete
                            </Button>
                          </div>
                        </Td>
                      </Tr>
                    );
                  })}
                </Tbody>
              </Table>
            </TableContainer>
          )}
        </CardBody>
      </Card>

      {organizationId && (
        <>
          <CreateCreatorModal
            organizationId={organizationId}
            organizationName={org.name}
            isOpen={isModalOpen}
            onClose={() => setIsModalOpen(false)}
          />

          <EditOrganizationModal
            isOpen={isEditOrgModalOpen}
            onClose={() => setIsEditOrgModalOpen(false)}
            organization={org}
          />

          <DeleteConfirmModal
            isOpen={isDeleteOrgModalOpen}
            onClose={() => {
              setIsDeleteOrgModalOpen(false);
              setDeleteOrgError(null);
            }}
            onConfirm={() => {
              deleteOrgMutation.mutate(org.id, {
                onSuccess: () => {
                  setIsDeleteOrgModalOpen(false);
                  setDeleteOrgError(null);
                  navigate('/admin/organizations');
                },
                onError: (err) => {
                  setDeleteOrgError(err instanceof Error ? err.message : 'Failed to delete organization');
                },
              });
            }}
            title="Delete Organization"
            description={`Are you sure you want to delete "${org.name}"? This action will permanently remove all classrooms, members, and quiz assignments associated with this organization.`}
            confirmText="Delete Organization"
            isLoading={deleteOrgMutation.isPending}
            error={deleteOrgError}
          />

          <EditCreatorModal
            organizationId={organizationId}
            creator={editingCreator}
            isOpen={Boolean(editingCreator)}
            onClose={() => setEditingCreator(null)}
          />

          <DeleteConfirmModal
            isOpen={Boolean(deletingCreator)}
            onClose={() => {
              setDeletingCreator(null);
              setDeleteCreatorError(null);
            }}
            onConfirm={() => {
              if (deletingCreator) {
                deleteCreatorMutation.mutate(
                  {
                    organizationId,
                    userId: deletingCreator.userId,
                  },
                  {
                    onSuccess: () => {
                      setDeletingCreator(null);
                      setDeleteCreatorError(null);
                      setBanner(`User "${deletingCreator.username}" was permanently deleted.`);
                      setTimeout(() => setBanner(null), 3500);
                    },
                    onError: (err) => {
                      setDeleteCreatorError(err instanceof Error ? err.message : 'Failed to delete user');
                    },
                  },
                );
              }
            }}
            title="Delete User Account"
            description={`Are you sure you want to permanently delete "${deletingCreator?.username}" from ${org.name}? Their user account and memberships will be permanently deleted from the database.`}
            confirmText="Delete User"
            isLoading={deleteCreatorMutation.isPending}
            error={deleteCreatorError}
          />
        </>
      )}
    </div>
  );
}

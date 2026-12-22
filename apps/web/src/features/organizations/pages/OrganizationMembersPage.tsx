import React, { useState, useMemo } from 'react';
import { useAuth } from '@/features/auth/hooks/use-auth';
import { useOrganizationStudents, useDeleteOrgMember } from '@/features/classrooms/hooks/use-classrooms';
import { useAdminOrganizationCreators } from '@/features/admin/hooks/use-admin';
import { Card, CardBody, CardHeader, CardTitle, CardDescription } from '@/components/ui/Card/Card';
import { Badge } from '@/components/ui/Badge/Badge';
import { Button } from '@/components/ui/Button/Button';
import { Input } from '@/components/ui/Input/Input';
import { Alert } from '@/components/feedback/Alert';
import { LoadingSpinner } from '@/components/feedback/LoadingSpinner';
import { TableContainer, Table, Thead, Tbody, Tr, Th, Td } from '@/components/ui/Table/Table';
import { CreateStudentModal } from '@/features/classrooms/components/CreateStudentModal';
import { CreateTeacherModal } from '../components/CreateTeacherModal';
import { EditMemberModal } from '../components/EditMemberModal';
import { BulkImportStudentsModal } from '../components/BulkImportStudentsModal';
import { DeleteConfirmModal } from '@/features/admin/components/DeleteConfirmModal';

export const OrganizationMembersPage: React.FC = () => {
  const { user, isPlatformAdmin, currentOrganization } = useAuth();

  const organizationId = currentOrganization?.organizationId || '';
  const organizationName = currentOrganization?.organizationName || 'Organization';
  const orgRole = currentOrganization?.role || user?.role || 'user';

  const isOrgAdmin = isPlatformAdmin || orgRole === 'admin' || user?.role === 'admin';
  const isTeacher = orgRole === 'teacher' || user?.role === 'creator';

  const {
    data: students = [],
    isLoading: isStudentsLoading,
    error: studentsError,
    refetch: refetchStudents,
  } = useOrganizationStudents(organizationId);

  const {
    data: creatorsData,
    isLoading: isCreatorsLoading,
    refetch: refetchCreators,
  } = useAdminOrganizationCreators(isOrgAdmin ? organizationId : '');

  const deleteMemberMutation = useDeleteOrgMember();

  const [activeTab, setActiveTab] = useState<'all' | 'teachers' | 'students'>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [isStudentModalOpen, setIsStudentModalOpen] = useState(false);
  const [isBulkImportOpen, setIsBulkImportOpen] = useState(false);
  const [isTeacherModalOpen, setIsTeacherModalOpen] = useState(false);
  const [editingMember, setEditingMember] = useState<{
    userId: string;
    username: string;
    email: string;
    phone?: string | null;
    parentPhone?: string | null;
    rollNumber?: string | null;
    role: 'admin' | 'teacher' | 'student';
    isActive?: boolean;
  } | null>(null);
  const [deletingMember, setDeletingMember] = useState<{
    userId: string;
    username: string;
    role: string;
  } | null>(null);
  const [bannerMessage, setBannerMessage] = useState<string | null>(null);

  const creators = useMemo(() => creatorsData?.items ?? [], [creatorsData?.items]);

  // Combine members list
  const combinedMembers = useMemo(() => {
    const list: Array<{
      id: string;
      userId: string;
      username: string;
      email: string;
      phone?: string | null;
      parentPhone?: string | null;
      rollNumber?: string | null;
      role: 'admin' | 'teacher' | 'student';
      joinedAt?: string;
    }> = [];

    // Add creators/teachers if loaded
    creators.forEach((c) => {
      list.push({
        id: c.id,
        userId: c.userId,
        username: c.username || 'User',
        email: c.email,
        phone: c.phone ?? null,
        parentPhone: c.parentPhone ?? null,
        rollNumber: c.rollNumber ?? null,
        role: c.role === 'admin' ? 'admin' : c.role === 'student' ? 'student' : 'teacher',
        joinedAt: c.createdAt,
      });
    });

    // Add students
    students.forEach((s) => {
      if (!list.some((existing) => existing.userId === s.userId)) {
        list.push({
          id: s.id,
          userId: s.userId,
          username: s.username,
          email: s.email,
          phone: s.phone ?? null,
          parentPhone: s.parentPhone ?? null,
          rollNumber: s.rollNumber ?? null,
          role: 'student',
          joinedAt: s.joinedAt,
        });
      }
    });

    return list;
  }, [creators, students]);

  const filteredMembers = useMemo(() => {
    let result = combinedMembers;

    if (activeTab === 'teachers') {
      result = result.filter((m) => m.role === 'teacher' || m.role === 'admin');
    } else if (activeTab === 'students') {
      result = result.filter((m) => m.role === 'student');
    }

    if (searchTerm.trim()) {
      const term = searchTerm.toLowerCase();
      result = result.filter(
        (m) =>
          m.username.toLowerCase().includes(term) ||
          m.email.toLowerCase().includes(term) ||
          (m.phone && m.phone.toLowerCase().includes(term)) ||
          (m.parentPhone && m.parentPhone.toLowerCase().includes(term)) ||
          (m.rollNumber && m.rollNumber.toLowerCase().includes(term)),
      );
    }

    return result;
  }, [combinedMembers, activeTab, searchTerm]);

  const isLoading = isStudentsLoading || (isOrgAdmin && isCreatorsLoading);

  if (!organizationId) {
    return (
      <div style={{ padding: '24px' }}>
        <Alert variant="warning">No active organization membership found for your account.</Alert>
      </div>
    );
  }

  if (isLoading) {
    return <LoadingSpinner message="Loading organization members directory..." />;
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
      {/* Top Header & Actions */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px' }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <h1 style={{ fontSize: '1.375rem', fontWeight: 600, margin: 0, color: 'var(--color-text-primary)', letterSpacing: '-0.02em' }}>
              Members & Roles
            </h1>
            <Badge variant="neutral" size="sm">
              {isOrgAdmin ? 'Admin View' : isTeacher ? 'Teacher View' : 'Member'}
            </Badge>
          </div>
          <p style={{ color: 'var(--color-text-secondary)', fontSize: '0.8125rem', margin: '4px 0 0 0' }}>
            Manage teachers, instructors, and student accounts under {organizationName}.
          </p>
        </div>

        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
          {(isTeacher || isOrgAdmin) && (
            <>
              <Button variant="primary" onClick={() => setIsBulkImportOpen(true)}>
                Bulk Import CSV
              </Button>
              <Button variant="outline" onClick={() => setIsStudentModalOpen(true)}>
                Register Student
              </Button>
            </>
          )}

          {isOrgAdmin && (
            <Button variant="outline" onClick={() => setIsTeacherModalOpen(true)}>
              Add Teacher
            </Button>
          )}
        </div>
      </div>

      {bannerMessage && <Alert variant="success">{bannerMessage}</Alert>}
      {studentsError && <Alert variant="danger">{(studentsError as Error)?.message}</Alert>}

      {/* Main Members Card */}
      <Card variant="default">
        <CardHeader style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
            <div>
              <CardTitle>Organization Members ({combinedMembers.length})</CardTitle>
              <CardDescription>
                {students.length} Students {creators.length > 0 ? `| ${creators.length} Staff/Teachers` : ''}
              </CardDescription>
            </div>

            {/* Filter Tabs */}
            <div style={{ display: 'flex', gap: '4px', backgroundColor: 'var(--color-bg-subtle)', border: '1px solid var(--color-border)', padding: '3px', borderRadius: 'var(--radius-sm)' }}>
              <button
                type="button"
                onClick={() => setActiveTab('all')}
                style={{
                  padding: '5px 12px',
                  borderRadius: 'var(--radius-xs)',
                  border: activeTab === 'all' ? '1px solid var(--color-border)' : '1px solid transparent',
                  fontSize: '0.8125rem',
                  fontWeight: activeTab === 'all' ? 600 : 500,
                  cursor: 'pointer',
                  backgroundColor: activeTab === 'all' ? 'var(--color-surface)' : 'transparent',
                  color: activeTab === 'all' ? 'var(--color-text-primary)' : 'var(--color-text-secondary)',
                }}
              >
                All ({combinedMembers.length})
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('teachers')}
                style={{
                  padding: '5px 12px',
                  borderRadius: 'var(--radius-xs)',
                  border: activeTab === 'teachers' ? '1px solid var(--color-border)' : '1px solid transparent',
                  fontSize: '0.8125rem',
                  fontWeight: activeTab === 'teachers' ? 600 : 500,
                  cursor: 'pointer',
                  backgroundColor: activeTab === 'teachers' ? 'var(--color-surface)' : 'transparent',
                  color: activeTab === 'teachers' ? 'var(--color-text-primary)' : 'var(--color-text-secondary)',
                }}
              >
                Teachers / Admins ({combinedMembers.filter((m) => m.role !== 'student').length})
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('students')}
                style={{
                  padding: '5px 12px',
                  borderRadius: 'var(--radius-xs)',
                  border: activeTab === 'students' ? '1px solid var(--color-border)' : '1px solid transparent',
                  fontSize: '0.8125rem',
                  fontWeight: activeTab === 'students' ? 600 : 500,
                  cursor: 'pointer',
                  backgroundColor: activeTab === 'students' ? 'var(--color-surface)' : 'transparent',
                  color: activeTab === 'students' ? 'var(--color-text-primary)' : 'var(--color-text-secondary)',
                }}
              >
                Students ({students.length})
              </button>
            </div>
          </div>

          {/* Search Box */}
          <Input
            placeholder="Search by name, email, phone, or roll number..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </CardHeader>

        <CardBody style={{ padding: 0 }}>
          {filteredMembers.length === 0 ? (
            <div style={{ padding: '36px', textAlign: 'center', color: 'var(--color-text-muted)', fontSize: '0.875rem' }}>
              No members found{searchTerm ? ` matching "${searchTerm}"` : ''}.
            </div>
          ) : (
            <TableContainer>
              <Table>
                <Thead>
                  <Tr>
                    <Th>Member</Th>
                    <Th>Email Address</Th>
                    <Th>Phone / WhatsApp</Th>
                    <Th>Organization Role</Th>
                    <Th>Joined Date</Th>
                    {(isOrgAdmin || isTeacher) && <Th style={{ textAlign: 'right' }}>Actions</Th>}
                  </Tr>
                </Thead>
                <Tbody>
                  {filteredMembers.map((m) => (
                    <Tr key={m.userId || m.id}>
                      <Td>
                        <div style={{ fontWeight: 600 }}>{m.username}</div>
                        {m.rollNumber && (
                          <div style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>
                            Roll: {m.rollNumber}
                          </div>
                        )}
                      </Td>
                      <Td style={{ fontSize: '0.875rem', color: 'var(--color-text-secondary)' }}>{m.email}</Td>
                      <Td style={{ fontSize: '0.8125rem', color: 'var(--color-text-secondary)' }}>
                        {m.phone || m.parentPhone ? (
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                            {m.phone && <span>{m.phone}</span>}
                            {m.parentPhone && (
                              <span style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>
                                Parent: {m.parentPhone}
                              </span>
                            )}
                          </div>
                        ) : (
                          <span style={{ color: 'var(--color-text-muted)' }}>—</span>
                        )}
                      </Td>
                      <Td>
                        <Badge
                          variant={m.role === 'admin' ? 'coral' : m.role === 'teacher' ? 'peach' : 'neutral'}
                          size="sm"
                        >
                          {m.role === 'admin'
                            ? 'Org Admin'
                            : m.role === 'teacher'
                            ? 'Teacher / Instructor'
                            : 'Student'}
                        </Badge>
                      </Td>
                      <Td style={{ fontSize: '0.8125rem', color: 'var(--color-text-secondary)' }}>
                        {m.joinedAt ? new Date(m.joinedAt).toLocaleDateString() : 'N/A'}
                      </Td>
                      {(isOrgAdmin || (isTeacher && m.role === 'student')) && (
                        <Td style={{ textAlign: 'right' }}>
                          <div style={{ display: 'inline-flex', gap: '6px', alignItems: 'center' }}>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => setEditingMember(m)}
                              aria-label={`Edit ${m.username}`}
                            >
                              Edit
                            </Button>
                            {isOrgAdmin && m.userId !== user?.userId && (
                              <Button
                                variant="danger"
                                size="sm"
                                onClick={() => setDeletingMember(m)}
                                aria-label={`Delete ${m.username}`}
                              >
                                Delete
                              </Button>
                            )}
                          </div>
                        </Td>
                      )}
                    </Tr>
                  ))}
                </Tbody>
              </Table>
            </TableContainer>
          )}
        </CardBody>
      </Card>

      {/* Bulk CSV Import Modal */}
      <BulkImportStudentsModal
        organizationId={organizationId}
        isOpen={isBulkImportOpen}
        onClose={() => setIsBulkImportOpen(false)}
        onImportComplete={(res) => {
          setBannerMessage(
            `Bulk import completed: ${res.createdCount} created, ${res.skippedCount} existing synced${
              res.failedCount > 0 ? `, ${res.failedCount} failed` : ''
            }.`,
          );
          refetchStudents();
          if (isOrgAdmin) refetchCreators();
        }}
      />

      {/* Modals for creating Students and Teachers */}
      <CreateStudentModal
        organizationId={organizationId}
        isOpen={isStudentModalOpen}
        onClose={() => setIsStudentModalOpen(false)}
        onStudentCreated={(newStudent) => {
          setBannerMessage(`Student account "${newStudent.username}" registered successfully!`);
          refetchStudents();
          setTimeout(() => setBannerMessage(null), 4000);
        }}
      />

      <CreateTeacherModal
        organizationId={organizationId}
        isOpen={isTeacherModalOpen}
        onClose={() => setIsTeacherModalOpen(false)}
        onTeacherCreated={() => {
          setBannerMessage('Teacher account created successfully!');
          refetchCreators();
          setTimeout(() => setBannerMessage(null), 4000);
        }}
      />

      {/* Edit Member Modal */}
      <EditMemberModal
        organizationId={organizationId}
        member={editingMember}
        isOpen={Boolean(editingMember)}
        onClose={() => setEditingMember(null)}
        onSuccess={() => {
          setBannerMessage('Member details updated successfully!');
          refetchStudents();
          if (isOrgAdmin) refetchCreators();
          setTimeout(() => setBannerMessage(null), 4000);
        }}
      />

      {/* Delete Member Confirmation Modal */}
      <DeleteConfirmModal
        isOpen={Boolean(deletingMember)}
        onClose={() => setDeletingMember(null)}
        onConfirm={() => {
          if (deletingMember) {
            deleteMemberMutation.mutate(
              {
                organizationId,
                userId: deletingMember.userId,
              },
              {
                onSuccess: () => {
                  setBannerMessage(`User "${deletingMember.username}" was permanently deleted.`);
                  setDeletingMember(null);
                  refetchStudents();
                  if (isOrgAdmin) refetchCreators();
                  setTimeout(() => setBannerMessage(null), 4000);
                },
                onError: (err) => {
                  setBannerMessage(err instanceof Error ? err.message : 'Failed to delete user');
                },
              },
            );
          }
        }}
        title="Delete User Account"
        description={`Are you sure you want to permanently delete "${deletingMember?.username}" from ${organizationName}? Their user account, enrollments, and attempt records will be permanently removed from the database.`}
        confirmText="Delete User"
        isLoading={deleteMemberMutation.isPending}
      />
    </div>
  );
};

export default OrganizationMembersPage;

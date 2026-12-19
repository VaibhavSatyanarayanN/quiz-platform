import React, { useState } from 'react';
import { useParams, Link } from 'react-router';
import {
  useClassroomDetails,
  useAddClassroomStudent,
  useRemoveClassroomStudent,
  useRegenerateInviteCode,
  useUpdateInviteSettings,
} from '../hooks/use-classrooms.js';
import { Button } from '@/components/ui/Button/Button';
import { Modal } from '@/components/ui/Modal/Modal';
import { LoadingSpinner } from '@/components/feedback/LoadingSpinner';
import { Alert } from '@/components/feedback/Alert';
import { StudentSearchSelect } from '../components/StudentSearchSelect';
import { BulkImportStudentsModal } from '@/features/organizations/components/BulkImportStudentsModal';
import {
  buildWhatsAppShareUrl,
  formatClassroomInviteWhatsAppMessage,
} from '@/lib/utils/whatsapp';
import styles from './ClassroomDetailPage.module.css';

// Stable palette tints for avatars (taste-skill v2 identity specification)
const AVATAR_PALETTES = [
  { bg: 'rgba(79, 70, 229, 0.1)', color: '#4338ca', border: 'rgba(79, 70, 229, 0.2)' },
  { bg: 'rgba(13, 148, 136, 0.1)', color: '#0f766e', border: 'rgba(13, 148, 136, 0.2)' },
  { bg: 'rgba(217, 119, 6, 0.1)', color: '#b45309', border: 'rgba(217, 119, 6, 0.2)' },
  { bg: 'rgba(225, 29, 72, 0.1)', color: '#be123c', border: 'rgba(225, 29, 72, 0.2)' },
  { bg: 'rgba(2, 132, 199, 0.1)', color: '#0369a1', border: 'rgba(2, 132, 199, 0.2)' },
  { bg: 'rgba(101, 163, 13, 0.1)', color: '#4d7c0f', border: 'rgba(101, 163, 13, 0.2)' },
  { bg: 'rgba(147, 51, 234, 0.1)', color: '#7e22ce', border: 'rgba(147, 51, 234, 0.2)' },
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

export const ClassroomDetailPage: React.FC = () => {
  const { classroomId } = useParams<{ classroomId: string }>();
  const { data: classroom, isLoading, error } = useClassroomDetails(classroomId ?? '');

  const addStudentMutation = useAddClassroomStudent();
  const removeStudentMutation = useRemoveClassroomStudent();
  const regenerateInviteMutation = useRegenerateInviteCode();
  const updateInviteSettingsMutation = useUpdateInviteSettings();

  const [isStudentModalOpen, setIsStudentModalOpen] = useState(false);
  const [isBulkImportOpen, setIsBulkImportOpen] = useState(false);
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null);
  const [modalError, setModalError] = useState<string | null>(null);
  const [copiedTarget, setCopiedTarget] = useState<'code' | 'link' | null>(null);

  if (isLoading) {
    return <LoadingSpinner message="Loading classroom details..." />;
  }

  if (error || !classroom) {
    return (
      <div className={styles.stateContainer}>
        <div className={styles.stateIconWrapper} aria-hidden="true">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="10" />
            <line x1="12" y1="8" x2="12" y2="12" />
            <line x1="12" y1="16" x2="12.01" y2="16" />
          </svg>
        </div>
        <h1 className={styles.stateTitle}>Classroom Not Found</h1>
        <p className={styles.stateMessage}>
          {(error as Error)?.message || 'The requested classroom could not be found or has been removed.'}
        </p>
        <div className={styles.stateActionRow}>
          <Link to="/classrooms">
            <Button variant="outline">
              <svg
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                style={{ marginRight: 6 }}
                aria-hidden="true"
              >
                <line x1="19" y1="12" x2="5" y2="12" />
                <polyline points="12 19 5 12 12 5" />
              </svg>
              Back to Classrooms
            </Button>
          </Link>
        </div>
      </div>
    );
  }

  const enrolledStudentIds = (classroom.students || [])
    .map((s) => s.studentId)
    .filter((id): id is string => Boolean(id));

  const studentCount = classroom.students?.length ?? 0;
  const teacherCount = classroom.teachers?.length ?? 0;
  const inviteCode = classroom.inviteCode || '';
  const inviteEnabled = classroom.inviteEnabled !== false;
  const joinUrl = inviteCode ? `${window.location.origin}/join/${inviteCode}` : '';
  const inviteWhatsAppUrl = inviteCode
    ? buildWhatsAppShareUrl(
        null,
        formatClassroomInviteWhatsAppMessage({
          classroomName: classroom.name,
          organizationName: classroom.organizationName,
          inviteCode,
          joinUrl,
          language: 'en',
        }),
      )
    : '';

  const copyText = async (value: string, target: 'code' | 'link') => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedTarget(target);
      setTimeout(() => setCopiedTarget(null), 2000);
    } catch {
      // Fallback ignored silently if clipboard API unavailable
    }
  };

  const handleAddStudent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedStudentId || !classroomId) return;

    setModalError(null);
    addStudentMutation.mutate(
      { classroomId, studentId: selectedStudentId },
      {
        onSuccess: () => {
          setIsStudentModalOpen(false);
          setSelectedStudentId(null);
        },
        onError: (err) => {
          setModalError((err as Error)?.message || 'Failed to enroll student');
        },
      },
    );
  };

  const handleRemoveStudent = (studentId: string, studentName?: string) => {
    if (!classroomId) return;
    const targetLabel = studentName ? `"${studentName}"` : 'this student';
    if (!window.confirm(`Remove ${targetLabel} from this classroom?`)) return;
    removeStudentMutation.mutate({ classroomId, studentId });
  };

  return (
    <div className={styles.pageContainer}>
      {/* 1. Header Bar & Navigation */}
      <header className={styles.headerBar}>
        <div className={styles.titleArea}>
          <nav className={styles.breadcrumbRow} aria-label="Breadcrumb">
            <Link to="/classrooms" className={styles.backLink}>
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
              <span>Classrooms</span>
            </Link>
            <span className={styles.breadcrumbDivider} aria-hidden="true">/</span>
            <span className={styles.breadcrumbCurrent}>{classroom.name}</span>
          </nav>

          <div className={styles.titleRow}>
            <h1 className={styles.pageTitle}>{classroom.name}</h1>
            <span className={classroom.isActive ? styles.statusPillActive : styles.statusPillInactive}>
              <span className={styles.statusDot} aria-hidden="true" />
              {classroom.isActive ? 'Active' : 'Inactive'}
            </span>
          </div>

          <p className={styles.pageSubtitle}>
            {classroom.description || 'No description provided for this classroom.'}
          </p>
        </div>

        <div className={styles.headerActions}>
          <Button
            variant="outline"
            onClick={() => setIsBulkImportOpen(true)}
            aria-label="Bulk Import Students CSV"
          >
            Bulk Import CSV
          </Button>
          <Button
            variant="primary"
            onClick={() => setIsStudentModalOpen(true)}
            aria-label="Enroll Student"
          >
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              style={{ marginRight: 6 }}
              aria-hidden="true"
            >
              <path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
              <circle cx="8.5" cy="7" r="4" />
              <line x1="20" y1="8" x2="20" y2="14" />
              <line x1="23" y1="11" x2="17" y2="11" />
            </svg>
            Enroll Student
          </Button>
        </div>
      </header>

      {/* 2. KPI Telemetry Strip */}
      <section className={styles.kpiStrip} aria-label="Classroom Metrics">
        <div className={styles.kpiCard}>
          <span className={styles.kpiLabel}>Enrolled Students</span>
          <span className={styles.kpiValue}>{studentCount}</span>
          <span className={styles.kpiSubtext}>Active enrolled learners</span>
        </div>

        <div className={styles.kpiCard}>
          <span className={styles.kpiLabel}>Teaching Faculty</span>
          <span className={styles.kpiValue}>{teacherCount}</span>
          <span className={styles.kpiSubtext}>Assigned instructors</span>
        </div>

        <div className={styles.kpiCard}>
          <span className={styles.kpiLabel}>Self-Join Link</span>
          <span className={styles.kpiValue}>{inviteEnabled ? 'Open' : 'Paused'}</span>
          <span className={styles.kpiSubtext}>
            {inviteCode ? `Code: ${inviteCode}` : 'Not generated'}
          </span>
        </div>

        <div className={styles.kpiCard}>
          <span className={styles.kpiLabel}>Created Date</span>
          <span className={styles.kpiValue}>
            {classroom.createdAt
              ? new Date(classroom.createdAt).toLocaleDateString(undefined, {
                  month: 'short',
                  day: 'numeric',
                  year: 'numeric',
                })
              : '—'}
          </span>
          <span className={styles.kpiSubtext}>Registered in workspace</span>
        </div>
      </section>

      {/* 3. Main Two-Column Layout */}
      <div className={styles.contentGrid}>
        {/* Main Column: Enrolled Students Roster */}
        <main className={styles.mainColumn}>
          <section className={styles.sectionCard} aria-labelledby="students-roster-title">
            <header className={styles.sectionHeader}>
              <div className={styles.sectionTitleRow}>
                <h2 id="students-roster-title" className={styles.sectionTitle}>Enrolled Students</h2>
                <span className={styles.countBadge}>{studentCount}</span>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setIsStudentModalOpen(true)}
              >
                <svg
                  width="12"
                  height="12"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  style={{ marginRight: 4 }}
                  aria-hidden="true"
                >
                  <line x1="12" y1="5" x2="12" y2="19" />
                  <line x1="5" y1="12" x2="19" y2="12" />
                </svg>
                Enroll Student
              </Button>
            </header>

            {!classroom.students || classroom.students.length === 0 ? (
              <div className={styles.emptyState}>
                <div className={styles.emptyStateIcon} aria-hidden="true">
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                    <circle cx="9" cy="7" r="4" />
                    <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
                    <path d="M16 3.13a4 4 0 0 1 0 7.75" />
                  </svg>
                </div>
                <h3 className={styles.emptyStateTitle}>No Students Enrolled</h3>
                <p className={styles.emptyStateText}>
                  Share the classroom invite link on WhatsApp, bulk import a CSV sheet, or enroll existing students.
                </p>
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', justifyContent: 'center' }}>
                  <Button variant="primary" size="sm" onClick={() => setIsBulkImportOpen(true)}>
                    Bulk Import CSV
                  </Button>
                  <Button variant="outline" size="sm" onClick={() => setIsStudentModalOpen(true)}>
                    Enroll Existing Student
                  </Button>
                </div>
              </div>
            ) : (
              <div className={styles.tableWrapper}>
                <table className={styles.rosterTable}>
                  <thead>
                    <tr>
                      <th>Student</th>
                      <th>Contact</th>
                      <th>Joined Date</th>
                      <th className={styles.thRight}>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {classroom.students.map((student) => {
                      const avatar = getAvatarStyle(student.username);
                      return (
                        <tr key={student.id}>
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
                                {getInitials(student.username)}
                              </div>
                              <div className={styles.userInfo}>
                                <span className={styles.userName}>{student.username}</span>
                                <span className={styles.userEmail}>{student.email}</span>
                              </div>
                            </div>
                          </td>
                          <td className={styles.dateCell}>
                            {student.phone || student.parentPhone ? (
                              <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                                {student.phone && <span>{student.phone}</span>}
                                {student.parentPhone && (
                                  <span className={styles.userEmail}>Parent: {student.parentPhone}</span>
                                )}
                              </div>
                            ) : (
                              '—'
                            )}
                          </td>
                          <td className={styles.dateCell}>
                            {student.joinedAt
                              ? new Date(student.joinedAt).toLocaleDateString(undefined, {
                                  year: 'numeric',
                                  month: 'short',
                                  day: 'numeric',
                                })
                              : '—'}
                          </td>
                          <td className={styles.tdRight}>
                            <button
                              type="button"
                              className={styles.actionButtonDanger}
                              onClick={() => student.studentId && handleRemoveStudent(student.studentId, student.username)}
                              disabled={removeStudentMutation.isPending}
                              aria-label={`Remove ${student.username} from classroom`}
                            >
                              Remove
                            </button>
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

        {/* Side Column: Invite Link, Faculty & Context Info */}
        <aside className={styles.sideColumn}>
          {/* Shareable Student Invite Link Card */}
          {inviteCode && (
            <section className={styles.sectionCard} aria-labelledby="invite-link-title">
              <header className={styles.sectionHeader}>
                <div className={styles.sectionTitleRow}>
                  <h2 id="invite-link-title" className={styles.sectionTitle}>Student Invite Link</h2>
                </div>
                <span className={inviteEnabled ? styles.statusPillActive : styles.statusPillInactive}>
                  <span className={styles.statusDot} aria-hidden="true" />
                  {inviteEnabled ? 'Open' : 'Paused'}
                </span>
              </header>

              <div className={styles.inviteBody}>
                <p className={styles.inviteHint}>
                  Share this link in your batch WhatsApp group so students can register and join automatically from their phones.
                </p>

                <div className={styles.inviteCodeRow}>
                  <span className={styles.inviteCodeText}>{inviteCode}</span>
                  <button
                    type="button"
                    className={styles.textBtn}
                    onClick={() => void copyText(inviteCode, 'code')}
                  >
                    {copiedTarget === 'code' ? 'Copied' : 'Copy Code'}
                  </button>
                </div>

                <div className={styles.inviteUrlBox} title={joinUrl}>
                  {joinUrl}
                </div>

                <div className={styles.inviteActions}>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => void copyText(joinUrl, 'link')}
                  >
                    {copiedTarget === 'link' ? 'Link Copied' : 'Copy Link'}
                  </Button>
                  <a
                    href={inviteWhatsAppUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={styles.whatsappBtn}
                  >
                    Share on WhatsApp
                  </a>
                </div>

                <div className={styles.inviteSecondaryRow}>
                  <button
                    type="button"
                    className={styles.textBtn}
                    disabled={updateInviteSettingsMutation.isPending}
                    onClick={() =>
                      classroomId &&
                      updateInviteSettingsMutation.mutate({
                        classroomId,
                        inviteEnabled: !inviteEnabled,
                      })
                    }
                  >
                    {inviteEnabled ? 'Pause Self-Join' : 'Enable Self-Join'}
                  </button>
                  <button
                    type="button"
                    className={styles.textBtn}
                    disabled={regenerateInviteMutation.isPending}
                    onClick={() => {
                      if (!classroomId) return;
                      if (!window.confirm('Generate a new invite code? The previous link will stop working.')) {
                        return;
                      }
                      regenerateInviteMutation.mutate(classroomId);
                    }}
                  >
                    Regenerate Code
                  </button>
                </div>
              </div>
            </section>
          )}

          {/* Assigned Teachers Card */}
          <section className={styles.sectionCard} aria-labelledby="faculty-title">
            <header className={styles.sectionHeader}>
              <div className={styles.sectionTitleRow}>
                <h2 id="faculty-title" className={styles.sectionTitle}>Teaching Staff</h2>
                <span className={styles.countBadge}>{teacherCount}</span>
              </div>
            </header>

            {!classroom.teachers || classroom.teachers.length === 0 ? (
              <p className={styles.emptyNote}>No instructors assigned yet.</p>
            ) : (
              <div className={styles.facultyList}>
                {classroom.teachers.map((teacher) => {
                  const avatar = getAvatarStyle(teacher.username);
                  return (
                    <div key={teacher.id} className={styles.facultyItem}>
                      <div
                        className={styles.userAvatar}
                        style={{
                          backgroundColor: avatar.bg,
                          color: avatar.color,
                          borderColor: avatar.border,
                        }}
                        aria-hidden="true"
                      >
                        {getInitials(teacher.username)}
                      </div>
                      <div className={styles.facultyInfo}>
                        <div className={styles.facultyName}>{teacher.username}</div>
                        <div className={styles.facultyEmail}>{teacher.email}</div>
                      </div>
                      <span className={styles.facultyTag}>Instructor</span>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Classroom Context Metadata Card (clean, no raw DB UUIDs) */}
          <section className={styles.sectionCard} aria-labelledby="context-title">
            <header className={styles.sectionHeader}>
              <h2 id="context-title" className={styles.sectionTitle}>Classroom Details</h2>
            </header>
            <div className={styles.metaList}>
              <div className={styles.metaRow}>
                <span className={styles.metaLabel}>Organization</span>
                <span className={styles.metaValue}>
                  {classroom.organizationName || 'Workspace'}
                </span>
              </div>
              <div className={styles.metaRow}>
                <span className={styles.metaLabel}>Status</span>
                <span className={classroom.isActive ? styles.statusPillActive : styles.statusPillInactive}>
                  <span className={styles.statusDot} aria-hidden="true" />
                  {classroom.isActive ? 'Active' : 'Archived'}
                </span>
              </div>
              <div className={styles.metaRow}>
                <span className={styles.metaLabel}>Updated</span>
                <span className={styles.metaValue}>
                  {classroom.updatedAt
                    ? new Date(classroom.updatedAt).toLocaleDateString(undefined, {
                        month: 'short',
                        day: 'numeric',
                        year: 'numeric',
                      })
                    : '—'}
                </span>
              </div>
            </div>
          </section>
        </aside>
      </div>

      {/* 4. Modal to Enroll Existing Student */}
      <Modal
        isOpen={isStudentModalOpen}
        onClose={() => {
          setIsStudentModalOpen(false);
          setModalError(null);
        }}
        title="Enroll Student"
      >
        <form onSubmit={handleAddStudent} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {modalError && <Alert variant="danger">{modalError}</Alert>}
          <StudentSearchSelect
            organizationId={classroom.organizationId}
            enrolledStudentIds={enrolledStudentIds}
            selectedStudentId={selectedStudentId}
            onSelectStudent={(id) => setSelectedStudentId(id)}
          />
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '12px' }}>
            <Button
              type="button"
              variant="ghost"
              onClick={() => {
                setIsStudentModalOpen(false);
                setModalError(null);
              }}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              disabled={!selectedStudentId}
              isLoading={addStudentMutation.isPending}
            >
              Enroll Student
            </Button>
          </div>
        </form>
      </Modal>

      {/* 5. Bulk Import CSV Modal scoped to this Classroom */}
      <BulkImportStudentsModal
        organizationId={classroom.organizationId}
        defaultClassroomId={classroom.id}
        isOpen={isBulkImportOpen}
        onClose={() => setIsBulkImportOpen(false)}
      />
    </div>
  );
};

export default ClassroomDetailPage;

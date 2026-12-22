import React from 'react';
import { Link } from 'react-router';
import { useStudentDashboard } from '../hooks/use-dashboards.js';
import { Card, CardBody, CardHeader, CardTitle } from '@/components/ui/Card/Card';
import { Badge } from '@/components/ui/Badge/Badge';
import { Button } from '@/components/ui/Button/Button';
import { LoadingSpinner } from '@/components/feedback/LoadingSpinner';
import { Alert } from '@/components/feedback/Alert';
import { TableContainer, Table, Thead, Tbody, Tr, Th, Td } from '@/components/ui/Table/Table';
import { PwaInstallBanner } from '@/components/pwa/PwaInstallBanner';
import styles from './StudentDashboardPage.module.css';

export const StudentDashboardPage: React.FC = () => {
  const { data, isLoading, error } = useStudentDashboard();

  if (isLoading) {
    return <LoadingSpinner message="Loading your student dashboard..." />;
  }

  if (error || !data) {
    return <Alert variant="danger">{(error as Error)?.message || 'Failed to load student dashboard.'}</Alert>;
  }

  const { metrics, recentQuizzes } = data;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
      {/* Welcome Banner */}
      <div>
        <h1 style={{ fontSize: '1.375rem', fontWeight: 600, margin: 0, color: 'var(--color-text-primary)', letterSpacing: '-0.02em' }}>
          Student Dashboard
        </h1>
        <p style={{ color: 'var(--color-text-secondary)', fontSize: '0.8125rem', margin: '4px 0 0 0' }}>
          Overview of your assigned quizzes, completion status, and assessment performance.
        </p>
      </div>

      <PwaInstallBanner />

      {/* KPI Strip — Unified Hairline-Divided Container (tasteskill v2 §5) */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))',
          gap: '1px',
          background: 'var(--color-border)',
          border: '1px solid var(--color-border)',
          borderRadius: '8px',
          overflow: 'hidden',
        }}
      >
        {[
          {
            label: 'Assigned Quizzes',
            value: metrics.assignedQuizzes,
            sub: `${metrics.completedQuizzes} completed · ${metrics.pendingQuizzes} pending`,
          },
          {
            label: 'Average Score',
            value: `${metrics.avgPercentage}%`,
            sub: `${metrics.avgScore} pts avg`,
            accent: true,
          },
          {
            label: 'Accuracy Rate',
            value: `${metrics.accuracy}%`,
            sub: `${metrics.correctAnswers} of ${metrics.totalQuestionsAnswered} answered`,
          },
          {
            label: 'Questions Answered',
            value: metrics.totalQuestionsAnswered,
            sub: `${metrics.wrongAnswers} wrong · ${metrics.unansweredQuestions} unanswered`,
          },
        ].map((kpi) => (
          <div
            key={kpi.label}
            style={{
              background: 'var(--color-surface)',
              padding: '18px 20px',
              display: 'flex',
              flexDirection: 'column',
              gap: '6px',
            }}
          >
            <div style={{ fontSize: '0.8125rem', color: 'var(--color-text-muted)', fontWeight: 500 }}>
              {kpi.label}
            </div>
            <div
              style={{
                fontSize: '1.75rem',
                fontWeight: 400,
                lineHeight: 1.1,
                fontVariantNumeric: 'tabular-nums',
                letterSpacing: '-0.02em',
                color: kpi.accent ? 'var(--accent)' : 'var(--color-text-primary)',
              }}
            >
              {kpi.value}
            </div>
            <div style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>{kpi.sub}</div>
          </div>
        ))}
      </div>

      {/* Assigned Assessments Table */}
      <Card variant="default">
        <CardHeader>
          <CardTitle>My Quiz Assignments</CardTitle>
        </CardHeader>
        <CardBody style={{ padding: 0 }}>
          {recentQuizzes.length === 0 ? (
            <div style={{ padding: '32px', textAlign: 'center', color: 'var(--color-text-muted)', fontSize: '0.875rem' }}>
              No quiz assignments available.
            </div>
          ) : (
            <>
              <div className={styles.desktopTable}>
                <TableContainer>
                  <Table>
                    <Thead>
                      <Tr>
                        <Th>Quiz Title</Th>
                        <Th>Classroom</Th>
                        <Th>Status</Th>
                        <Th>Score</Th>
                        <Th>Due Date</Th>
                        <Th style={{ textAlign: 'right' }}>Action</Th>
                      </Tr>
                    </Thead>
                    <Tbody>
                      {recentQuizzes.map((q) => (
                        <Tr key={q.assignmentId}>
                          <Td style={{ fontWeight: 600 }}>{q.quizTitle}</Td>
                          <Td style={{ fontSize: '0.875rem', color: 'var(--color-text-secondary)' }}>
                            {q.classroomName || 'Individual'}
                          </Td>
                          <Td>
                            <Badge
                              variant={
                                q.status === 'completed' ? 'success' : q.status === 'pending' ? 'brand' : 'danger'
                              }
                              size="sm"
                            >
                              {q.status === 'completed'
                                ? 'Completed'
                                : q.status === 'pending'
                                ? 'Pending'
                                : 'Missed'}
                            </Badge>
                          </Td>
                          <Td style={{ fontSize: '0.875rem', fontWeight: 600 }}>
                            {q.percentage !== null ? `${q.percentage}%` : '—'}
                          </Td>
                          <Td style={{ fontSize: '0.8125rem', color: 'var(--color-text-secondary)' }}>
                            {q.dueAt ? new Date(q.dueAt).toLocaleDateString() : 'No Due Date'}
                          </Td>
                          <Td style={{ textAlign: 'right' }}>
                            {q.status === 'pending' ? (
                              <Link to={`/quizzes/${q.quizId}/versions/${q.quizVersionId}`}>
                                <Button variant="primary" size="sm">
                                  Start Quiz
                                </Button>
                              </Link>
                            ) : (
                              <Link to="/attempts">
                                <Button variant="outline" size="sm">
                                  View Results
                                </Button>
                              </Link>
                            )}
                          </Td>
                        </Tr>
                      ))}
                    </Tbody>
                  </Table>
                </TableContainer>
              </div>

              <div className={styles.mobileCards}>
                {recentQuizzes.map((q) => (
                  <div key={q.assignmentId} className={styles.mobileCard}>
                    <div className={styles.mobileCardTop}>
                      <span className={styles.mobileCardTitle}>{q.quizTitle}</span>
                      <Badge
                        variant={
                          q.status === 'completed' ? 'success' : q.status === 'pending' ? 'brand' : 'danger'
                        }
                        size="sm"
                      >
                        {q.status === 'completed'
                          ? 'Completed'
                          : q.status === 'pending'
                          ? 'Pending'
                          : 'Missed'}
                      </Badge>
                    </div>
                    <div className={styles.mobileCardMeta}>
                      <span>{q.classroomName || 'Individual'}</span>
                      <span>Score: {q.percentage !== null ? `${q.percentage}%` : '—'}</span>
                      <span>Due: {q.dueAt ? new Date(q.dueAt).toLocaleDateString() : 'No Due Date'}</span>
                    </div>
                    <div className={styles.mobileCardAction}>
                      {q.status === 'pending' ? (
                        <Link to={`/quizzes/${q.quizId}/versions/${q.quizVersionId}`} style={{ width: '100%' }}>
                          <Button variant="primary" size="md" style={{ width: '100%', minHeight: 44 }}>
                            Start Quiz
                          </Button>
                        </Link>
                      ) : (
                        <Link to="/attempts" style={{ width: '100%' }}>
                          <Button variant="outline" size="md" style={{ width: '100%', minHeight: 44 }}>
                            View Results
                          </Button>
                        </Link>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </CardBody>
      </Card>
    </div>
  );
};

export default StudentDashboardPage;

import React, { useEffect } from 'react';
import { Link, useNavigate } from 'react-router';
import { useAuth } from '@/features/auth/hooks/use-auth';
import { Button } from '../ui/Button/Button';
import { Badge } from '../ui/Badge/Badge';
import { Avatar } from '../ui/Avatar/Avatar';
import styles from './Layout.module.css';

interface MobileNavProps {
  onClose: () => void;
}

export const MobileNav: React.FC<MobileNavProps> = ({ onClose }) => {
  const { user, isPlatformAdmin, logout } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  if (!user) return null;
  const isCreatorOrAdmin = user.role === 'creator' || user.role === 'admin' || isPlatformAdmin;

  return (
    <div className={styles.mobileDrawer}>
      <div className={styles.mobileDrawerBackdrop} onClick={onClose} aria-hidden="true" />
      <div className={styles.mobileDrawerContent} role="dialog" aria-modal="true" aria-label="Navigation menu">
        <div className={styles.mobileDrawerHeader}>
          <div className={styles.mobileDrawerUser}>
            <Avatar email={user.email} username={user.username} size="md" />
            <div style={{ minWidth: 0 }}>
              <div className={styles.mobileDrawerEmail}>
                {user.email || user.username || 'Account'}
              </div>
              <Badge variant="neutral" size="sm">
                {isPlatformAdmin ? 'Super Admin' : user.role === 'admin' ? 'Org Admin' : user.role === 'creator' ? 'Teacher' : 'Student'}
              </Badge>
            </div>
          </div>
          <button type="button" className={styles.mobileToggleBtn} onClick={onClose} aria-label="Close drawer">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>

        <div className={styles.dropdownDivider} />

        <Link to="/dashboard" className={styles.dropdownItem} onClick={onClose}>
          Dashboard
        </Link>

        {isCreatorOrAdmin ? (
          <>
            <Link to="/quizzes" className={styles.dropdownItem} onClick={onClose}>
              Quizzes
            </Link>
            <Link to="/classrooms" className={styles.dropdownItem} onClick={onClose}>
              Classrooms
            </Link>
            <Link to="/attempts" className={styles.dropdownItem} onClick={onClose}>
              Submissions
            </Link>
          </>
        ) : (
          <Link to="/attempts" className={styles.dropdownItem} onClick={onClose}>
            My Past Attempts
          </Link>
        )}

        <Link to="/live" className={styles.dropdownItem} onClick={onClose}>
          Live Quiz
        </Link>

        <Link to="/study/flashcards" className={styles.dropdownItem} onClick={onClose}>
          Flashcards
        </Link>

        {isCreatorOrAdmin && (
          <>
            <div className={styles.dropdownDivider} />
            <Link to="/organization/members" className={styles.dropdownItem} onClick={onClose}>
              Members & Roles
            </Link>
            <Link to="/organization/billing" className={styles.dropdownItem} onClick={onClose}>
              Billing & Plan
            </Link>
          </>
        )}

        {isPlatformAdmin && (
          <>
            <div className={styles.dropdownDivider} />
            <Link to="/admin" className={styles.dropdownItem} onClick={onClose}>
              Platform Admin
            </Link>
            <Link to="/admin/organizations" className={styles.dropdownItem} onClick={onClose}>
              Organizations
            </Link>
            <Link to="/admin/users" className={styles.dropdownItem} onClick={onClose}>
              Platform Users
            </Link>
          </>
        )}

        <div className={styles.dropdownDivider} />

        <Link to="/profile" className={styles.dropdownItem} onClick={onClose}>
          Profile & Settings
        </Link>

        <div className={styles.dropdownDivider} />

        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            onClose();
            logout();
            navigate('/', { replace: true });
          }}
          style={{ marginTop: 'auto' }}
        >
          Log out
        </Button>
      </div>
    </div>
  );
};

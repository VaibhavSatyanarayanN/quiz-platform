import { useState, type FormEvent } from 'react';
import { useUpdateOrgMember } from '@/features/classrooms/hooks/use-classrooms';
import { Modal } from '@/components/ui/Modal/Modal';
import { Input } from '@/components/ui/Input/Input';
import { Button } from '@/components/ui/Button/Button';
import { Alert } from '@/components/feedback/Alert';

interface EditMemberModalProps {
  organizationId: string;
  member: {
    userId: string;
    username: string;
    email: string;
    role: 'admin' | 'teacher' | 'student';
    isActive?: boolean;
  } | null;
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}

interface EditMemberFormProps {
  organizationId: string;
  member: {
    userId: string;
    username: string;
    email: string;
    role: 'admin' | 'teacher' | 'student';
    isActive?: boolean;
  };
  onClose: () => void;
  onSuccess?: () => void;
}

function EditMemberForm({ organizationId, member, onClose, onSuccess }: EditMemberFormProps) {
  const updateMemberMutation = useUpdateOrgMember();

  const [email, setEmail] = useState(member.email || '');
  const [username, setUsername] = useState(member.username || '');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<'admin' | 'teacher' | 'student'>(member.role || 'student');
  const [isActive, setIsActive] = useState(member.isActive !== false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!email.trim() || !username.trim()) {
      setError('Username and email are required.');
      return;
    }

    if (password && password.length < 6) {
      setError('Password must be at least 6 characters if updating.');
      return;
    }

    updateMemberMutation.mutate(
      {
        organizationId,
        userId: member.userId,
        data: {
          email: email.trim().toLowerCase(),
          username: username.trim(),
          role,
          isActive,
          password: password.trim() ? password.trim() : undefined,
        },
      },
      {
        onSuccess: () => {
          setPassword('');
          onClose();
          onSuccess?.();
        },
        onError: (err) => {
          setError(err instanceof Error ? err.message : 'Failed to update member');
        },
      },
    );
  };

  return (
    <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      {error && <Alert variant="danger">{error}</Alert>}

      <Input
        label="Username *"
        id="edit-member-username"
        type="text"
        value={username}
        onChange={(e) => setUsername(e.target.value)}
        placeholder="e.g. rahul_sharma"
        required
        disabled={updateMemberMutation.isPending}
      />

      <Input
        label="Email Address *"
        id="edit-member-email"
        type="email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        placeholder="user@organization.com"
        required
        disabled={updateMemberMutation.isPending}
      />

      <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
        <label
          htmlFor="edit-member-role"
          style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--color-text-primary)' }}
        >
          Organization Role *
        </label>
        <select
          id="edit-member-role"
          value={role}
          onChange={(e) => setRole(e.target.value as 'admin' | 'teacher' | 'student')}
          disabled={updateMemberMutation.isPending}
          style={{
            height: '38px',
            padding: '0 12px',
            borderRadius: '8px',
            border: '1px solid var(--color-border, #cbd5e1)',
            backgroundColor: 'var(--color-surface, #ffffff)',
            color: 'var(--color-text-primary, #0f172a)',
            fontSize: '0.875rem',
          }}
        >
          <option value="student">Student / Learner</option>
          <option value="teacher">Teacher / Instructor</option>
          <option value="admin">Organization Admin</option>
        </select>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
        <label
          htmlFor="edit-member-status"
          style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--color-text-primary)' }}
        >
          Account Status *
        </label>
        <select
          id="edit-member-status"
          value={isActive ? 'active' : 'inactive'}
          onChange={(e) => setIsActive(e.target.value === 'active')}
          disabled={updateMemberMutation.isPending}
          style={{
            height: '38px',
            padding: '0 12px',
            borderRadius: '8px',
            border: '1px solid var(--color-border, #cbd5e1)',
            backgroundColor: 'var(--color-surface, #ffffff)',
            color: 'var(--color-text-primary, #0f172a)',
            fontSize: '0.875rem',
          }}
        >
          <option value="active">Active (Access enabled)</option>
          <option value="inactive">Deactivated (Access revoked)</option>
        </select>
      </div>

      <Input
        label="Reset Password"
        id="edit-member-password"
        type="password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        placeholder="Leave blank to keep existing password"
        helperText="Min 6 characters. Only provide if you want to set a new password."
        minLength={6}
        disabled={updateMemberMutation.isPending}
      />

      <div
        style={{
          display: 'flex',
          justifyContent: 'flex-end',
          gap: '12px',
          marginTop: '16px',
          paddingTop: '16px',
          borderTop: '1px solid var(--color-border, #e5e7eb)',
        }}
      >
        <Button
          type="button"
          variant="ghost"
          onClick={onClose}
          disabled={updateMemberMutation.isPending}
        >
          Cancel
        </Button>
        <Button
          type="submit"
          variant="primary"
          isLoading={updateMemberMutation.isPending}
        >
          Save Changes
        </Button>
      </div>
    </form>
  );
}

export function EditMemberModal({
  organizationId,
  member,
  isOpen,
  onClose,
  onSuccess,
}: EditMemberModalProps) {
  if (!member) return null;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Edit Member Account"
      description={`Update account details, role permissions, or status for ${member.username}.`}
      size="md"
    >
      <EditMemberForm
        key={member.userId}
        organizationId={organizationId}
        member={member}
        onClose={onClose}
        onSuccess={onSuccess}
      />
    </Modal>
  );
}

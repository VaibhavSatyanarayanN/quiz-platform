import { useState, type FormEvent } from 'react';
import { useUpdateCreator } from '../hooks/use-admin';
import { Modal } from '@/components/ui/Modal/Modal';
import { Input } from '@/components/ui/Input/Input';
import { Button } from '@/components/ui/Button/Button';
import { Alert } from '@/components/feedback/Alert';

interface EditCreatorModalProps {
  organizationId: string;
  creator: {
    userId: string;
    username: string;
    email: string;
    role: string;
    isActive: boolean;
  } | null;
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}

interface EditCreatorFormProps {
  organizationId: string;
  creator: {
    userId: string;
    username: string;
    email: string;
    role: string;
    isActive: boolean;
  };
  onClose: () => void;
  onSuccess?: () => void;
}

function EditCreatorForm({ organizationId, creator, onClose, onSuccess }: EditCreatorFormProps) {
  const updateCreatorMutation = useUpdateCreator();

  const [email, setEmail] = useState(creator.email || '');
  const [username, setUsername] = useState(creator.username || '');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<'admin' | 'teacher'>(creator.role === 'admin' ? 'admin' : 'teacher');
  const [isActive, setIsActive] = useState(Boolean(creator.isActive));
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

    updateCreatorMutation.mutate(
      {
        organizationId,
        userId: creator.userId,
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
          setError(err instanceof Error ? err.message : 'Failed to update creator');
        },
      },
    );
  };

  return (
    <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      {error && <Alert variant="danger">{error}</Alert>}

      <Input
        label="Username *"
        id="edit-creator-username"
        type="text"
        value={username}
        onChange={(e) => setUsername(e.target.value)}
        placeholder="e.g. prof_sharma"
        required
        disabled={updateCreatorMutation.isPending}
      />

      <Input
        label="Email Address *"
        id="edit-creator-email"
        type="email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        placeholder="user@organization.com"
        required
        disabled={updateCreatorMutation.isPending}
      />

      <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
        <label
          htmlFor="edit-creator-role"
          style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--color-text-primary)' }}
        >
          Organization Role *
        </label>
        <select
          id="edit-creator-role"
          value={role}
          onChange={(e) => setRole(e.target.value as 'admin' | 'teacher')}
          disabled={updateCreatorMutation.isPending}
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
          <option value="teacher">Teacher / Instructor</option>
          <option value="admin">Organization Admin</option>
        </select>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
        <label
          htmlFor="edit-creator-status"
          style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--color-text-primary)' }}
        >
          Account Status *
        </label>
        <select
          id="edit-creator-status"
          value={isActive ? 'active' : 'inactive'}
          onChange={(e) => setIsActive(e.target.value === 'active')}
          disabled={updateCreatorMutation.isPending}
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
        id="edit-creator-password"
        type="password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        placeholder="Leave blank to keep existing password"
        helperText="Min 6 characters. Only provide if you want to set a new password."
        minLength={6}
        disabled={updateCreatorMutation.isPending}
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
          disabled={updateCreatorMutation.isPending}
        >
          Cancel
        </Button>
        <Button
          type="submit"
          variant="primary"
          isLoading={updateCreatorMutation.isPending}
        >
          Save Changes
        </Button>
      </div>
    </form>
  );
}

export function EditCreatorModal({
  organizationId,
  creator,
  isOpen,
  onClose,
  onSuccess,
}: EditCreatorModalProps) {
  if (!creator) return null;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Edit Creator Account"
      description={`Update account details, role permissions, or status for ${creator.username}.`}
      size="md"
    >
      <EditCreatorForm
        key={creator.userId}
        organizationId={organizationId}
        creator={creator}
        onClose={onClose}
        onSuccess={onSuccess}
      />
    </Modal>
  );
}

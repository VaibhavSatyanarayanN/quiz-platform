import { useState, type FormEvent } from 'react';
import { useUpdateUser } from '../hooks/use-admin';
import type { AdminUserItem } from '../types/admin.types';
import { Modal } from '@/components/ui/Modal/Modal';
import { Input } from '@/components/ui/Input/Input';
import { Button } from '@/components/ui/Button/Button';
import { Alert } from '@/components/feedback/Alert';

interface EditUserModalProps {
  user: AdminUserItem | null;
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}

interface EditUserFormProps {
  user: AdminUserItem;
  onClose: () => void;
  onSuccess?: () => void;
}

function EditUserForm({ user, onClose, onSuccess }: EditUserFormProps) {
  const updateUserMutation = useUpdateUser();

  const [email, setEmail] = useState(user.email || '');
  const [username, setUsername] = useState(user.username || '');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<'USER' | 'CREATOR' | 'ADMIN'>(user.role || 'USER');
  const [isActive, setIsActive] = useState(Boolean(user.isActive));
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

    updateUserMutation.mutate(
      {
        userId: user.id,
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
          setError(err instanceof Error ? err.message : 'Failed to update user account');
        },
      },
    );
  };

  return (
    <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      {error && <Alert variant="danger">{error}</Alert>}

      <Input
        label="Username *"
        id="edit-global-username"
        type="text"
        value={username}
        onChange={(e) => setUsername(e.target.value)}
        placeholder="e.g. rahul_sharma"
        required
        disabled={updateUserMutation.isPending}
      />

      <Input
        label="Email Address *"
        id="edit-global-email"
        type="email"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        placeholder="rahul@nalandaacademy.in"
        required
        disabled={updateUserMutation.isPending}
      />

      <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
        <label
          htmlFor="edit-global-role"
          style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--color-text-primary)' }}
        >
          System Role *
        </label>
        <select
          id="edit-global-role"
          value={role}
          onChange={(e) => setRole(e.target.value as 'USER' | 'CREATOR' | 'ADMIN')}
          disabled={updateUserMutation.isPending}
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
          <option value="USER">USER (Student / Learner)</option>
          <option value="CREATOR">CREATOR (Teacher / Assessment Author)</option>
          <option value="ADMIN">ADMIN (Platform Superadmin)</option>
        </select>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
        <label
          htmlFor="edit-global-status"
          style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--color-text-primary)' }}
        >
          Account Status *
        </label>
        <select
          id="edit-global-status"
          value={isActive ? 'active' : 'inactive'}
          onChange={(e) => setIsActive(e.target.value === 'active')}
          disabled={updateUserMutation.isPending}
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
        id="edit-global-password"
        type="password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        placeholder="Leave blank to preserve current password"
        helperText="Min 6 characters. Only provide if you want to set a new password."
        minLength={6}
        disabled={updateUserMutation.isPending}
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
          disabled={updateUserMutation.isPending}
        >
          Cancel
        </Button>
        <Button
          type="submit"
          variant="primary"
          isLoading={updateUserMutation.isPending}
        >
          Save Changes
        </Button>
      </div>
    </form>
  );
}

export function EditUserModal({
  user,
  isOpen,
  onClose,
  onSuccess,
}: EditUserModalProps) {
  if (!user) return null;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Edit Platform User"
      description={`Update account profile, global authorization role, or status for ${user.username}.`}
      size="md"
    >
      <EditUserForm
        key={user.id}
        user={user}
        onClose={onClose}
        onSuccess={onSuccess}
      />
    </Modal>
  );
}

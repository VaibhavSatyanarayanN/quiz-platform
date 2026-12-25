import { useState, type FormEvent } from 'react';
import { useCreateOrganizationCreator } from '../hooks/use-admin';
import { Modal } from '@/components/ui/Modal/Modal';
import { Input } from '@/components/ui/Input/Input';
import { Button } from '@/components/ui/Button/Button';
import { Alert } from '@/components/feedback/Alert';

type MemberRoleChoice = 'admin:principal' | 'admin:manager' | 'teacher' | 'student';

interface CreateCreatorModalProps {
  organizationId: string;
  organizationName?: string;
  isOpen: boolean;
  onClose: () => void;
}

export function CreateCreatorModal({
  organizationId,
  organizationName,
  isOpen,
  onClose,
}: CreateCreatorModalProps) {
  const createCreatorMutation = useCreateOrganizationCreator();

  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [roleChoice, setRoleChoice] = useState<MemberRoleChoice>('teacher');
  const [rollNumber, setRollNumber] = useState('');
  const [phone, setPhone] = useState('');
  const [parentPhone, setParentPhone] = useState('');
  const [error, setError] = useState<string | null>(null);

  const isStudent = roleChoice === 'student';

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!email.trim() || !username.trim() || !password.trim()) {
      setError('Email, username, and password are required.');
      return;
    }

    const role: 'admin' | 'teacher' | 'student' =
      roleChoice === 'admin:principal' || roleChoice === 'admin:manager'
        ? 'admin'
        : roleChoice;

    const adminType: 'principal' | 'manager' | undefined =
      roleChoice === 'admin:principal'
        ? 'principal'
        : roleChoice === 'admin:manager'
          ? 'manager'
          : undefined;

    createCreatorMutation.mutate(
      {
        organizationId,
        data: {
          email: email.trim().toLowerCase(),
          username: username.trim(),
          password: password.trim(),
          role,
          ...(adminType ? { adminType } : {}),
          ...(isStudent && rollNumber.trim() ? { rollNumber: rollNumber.trim() } : {}),
          ...(phone.trim() ? { phone: phone.trim() } : {}),
          ...(isStudent && parentPhone.trim() ? { parentPhone: parentPhone.trim() } : {}),
        },
      },
      {
        onSuccess: () => {
          setEmail('');
          setUsername('');
          setPassword('');
          setRoleChoice('teacher');
          setRollNumber('');
          setPhone('');
          setParentPhone('');
          onClose();
        },
        onError: (err) => {
          setError(err instanceof Error ? err.message : 'Failed to create member');
        },
      },
    );
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Add Organization Member"
      description={`Create an admin, teacher, or student account in ${organizationName || 'this organization'}.`}
      size="md"
    >
      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
        {error && <Alert variant="danger">{error}</Alert>}

        <Input
          label="Organization"
          id="org-display"
          type="text"
          value={organizationName || 'Current Organization'}
          disabled
        />

        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          <label
            htmlFor="create-member-role"
            style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--color-text-primary)' }}
          >
            Organization Role *
          </label>
          <select
            id="create-member-role"
            value={roleChoice}
            onChange={(e) => setRoleChoice(e.target.value as MemberRoleChoice)}
            disabled={createCreatorMutation.isPending}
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
            <option value="admin:principal">Organization Admin (Principal)</option>
            <option value="admin:manager">Organization Admin (Manager)</option>
            <option value="teacher">Teacher / Instructor</option>
            <option value="student">Student / Learner</option>
          </select>
        </div>

        <Input
          label="Email Address *"
          id="creator-email"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="user@organization.com"
          required
          disabled={createCreatorMutation.isPending}
        />

        <Input
          label="Username *"
          id="creator-username"
          type="text"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          placeholder="e.g. rahul_sharma"
          required
          disabled={createCreatorMutation.isPending}
        />

        <Input
          label="Member Password *"
          id="creator-password"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          placeholder="Enter member password"
          helperText="Min 6 characters. Required for account login."
          required
          minLength={6}
          disabled={createCreatorMutation.isPending}
        />

        {isStudent && (
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
            <Input
              label="Roll Number (Optional)"
              id="student-roll"
              type="text"
              value={rollNumber}
              onChange={(e) => setRollNumber(e.target.value)}
              placeholder="e.g. R-101"
              disabled={createCreatorMutation.isPending}
            />
            <Input
              label="Student Phone (Optional)"
              id="student-phone"
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="e.g. 9876543210"
              disabled={createCreatorMutation.isPending}
            />
            <div style={{ gridColumn: '1 / -1' }}>
              <Input
                label="Parent WhatsApp Phone (Optional)"
                id="student-parent-phone"
                type="tel"
                value={parentPhone}
                onChange={(e) => setParentPhone(e.target.value)}
                placeholder="For WhatsApp result reports"
                disabled={createCreatorMutation.isPending}
              />
            </div>
          </div>
        )}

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
          <Button type="button" variant="outline" onClick={onClose} disabled={createCreatorMutation.isPending}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" isLoading={createCreatorMutation.isPending}>
            Add Member
          </Button>
        </div>
      </form>
    </Modal>
  );
}

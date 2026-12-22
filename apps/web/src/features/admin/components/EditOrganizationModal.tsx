import { useState, type FormEvent } from 'react';
import { useUpdateOrganization } from '../hooks/use-admin';
import { Modal } from '@/components/ui/Modal/Modal';
import { Input } from '@/components/ui/Input/Input';
import { Button } from '@/components/ui/Button/Button';
import { Alert } from '@/components/feedback/Alert';

interface EditOrganizationModalProps {
  isOpen: boolean;
  onClose: () => void;
  organization: {
    id: string;
    name: string;
    isActive: boolean;
  } | null;
  onSuccess?: () => void;
}

interface EditOrganizationFormProps {
  organization: {
    id: string;
    name: string;
    isActive: boolean;
  };
  onClose: () => void;
  onSuccess?: () => void;
}

function EditOrganizationForm({ organization, onClose, onSuccess }: EditOrganizationFormProps) {
  const updateOrgMutation = useUpdateOrganization();
  const [name, setName] = useState(organization.name);
  const [isActive, setIsActive] = useState(organization.isActive);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!name.trim()) {
      setError('Organization name is required.');
      return;
    }

    updateOrgMutation.mutate(
      {
        organizationId: organization.id,
        data: {
          name: name.trim(),
          isActive,
        },
      },
      {
        onSuccess: () => {
          onClose();
          onSuccess?.();
        },
        onError: (err) => {
          setError(err instanceof Error ? err.message : 'Failed to update organization');
        },
      },
    );
  };

  return (
    <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      {error && <Alert variant="danger">{error}</Alert>}

      <Input
        label="Organization Name *"
        id="edit-org-name"
        type="text"
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder="e.g. Nalanda Science Academy"
        required
        maxLength={100}
        disabled={updateOrgMutation.isPending}
      />

      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginTop: '4px' }}>
        <label
          htmlFor="org-is-active"
          style={{ fontSize: '0.875rem', fontWeight: 600, color: 'var(--color-text-primary)', cursor: 'pointer' }}
        >
          Operational Status:
        </label>
        <select
          id="org-is-active"
          value={isActive ? 'active' : 'inactive'}
          onChange={(e) => setIsActive(e.target.value === 'active')}
          disabled={updateOrgMutation.isPending}
          style={{
            padding: '6px 12px',
            borderRadius: '6px',
            border: '1px solid var(--color-border)',
            backgroundColor: 'var(--color-surface)',
            color: 'var(--color-text-primary)',
            fontSize: '0.875rem',
          }}
        >
          <option value="active">Active (Enrollments & Quizzes enabled)</option>
          <option value="inactive">Inactive / Suspended</option>
        </select>
      </div>

      <div
        style={{
          display: 'flex',
          justifyContent: 'flex-end',
          gap: '12px',
          marginTop: '16px',
          paddingTop: '16px',
          borderTop: '1px solid var(--color-border)',
        }}
      >
        <Button
          type="button"
          variant="ghost"
          onClick={onClose}
          disabled={updateOrgMutation.isPending}
        >
          Cancel
        </Button>
        <Button
          type="submit"
          variant="primary"
          isLoading={updateOrgMutation.isPending}
        >
          Save Changes
        </Button>
      </div>
    </form>
  );
}

export function EditOrganizationModal({
  isOpen,
  onClose,
  organization,
  onSuccess,
}: EditOrganizationModalProps) {
  if (!organization) return null;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Edit Organization"
      description="Update tenant organization name or operational status."
      size="md"
    >
      <EditOrganizationForm
        key={organization.id}
        organization={organization}
        onClose={onClose}
        onSuccess={onSuccess}
      />
    </Modal>
  );
}

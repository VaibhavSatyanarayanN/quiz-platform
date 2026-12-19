import React, { useState } from 'react';
import { useCreateOrgStudent } from '../hooks/use-classrooms';
import { Modal } from '@/components/ui/Modal/Modal';
import { Input } from '@/components/ui/Input/Input';
import { Button } from '@/components/ui/Button/Button';
import { Alert } from '@/components/feedback/Alert';

interface CreateStudentModalProps {
  organizationId: string;
  classroomId?: string;
  isOpen: boolean;
  onClose: () => void;
  onStudentCreated?: (newStudent: { userId: string; username: string; email: string }) => void;
}

export const CreateStudentModal: React.FC<CreateStudentModalProps> = ({
  organizationId,
  classroomId,
  isOpen,
  onClose,
  onStudentCreated,
}) => {
  const createStudentMutation = useCreateOrgStudent();

  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [phone, setPhone] = useState('');
  const [parentPhone, setParentPhone] = useState('');
  const [rollNumber, setRollNumber] = useState('');
  const [tempPassword, setTempPassword] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!username.trim() || !tempPassword.trim()) {
      setError('Student username and password are required.');
      return;
    }

    if (!email.trim() && !phone.trim()) {
      setError('Please provide either a student email or a mobile phone number.');
      return;
    }

    createStudentMutation.mutate(
      {
        organizationId,
        email: email.trim() ? email.trim().toLowerCase() : undefined,
        username: username.trim(),
        tempPassword: tempPassword.trim(),
        phone: phone.trim() || undefined,
        parentPhone: parentPhone.trim() || undefined,
        rollNumber: rollNumber.trim() || undefined,
        classroomId,
      },
      {
        onSuccess: (res) => {
          setEmail('');
          setUsername('');
          setPhone('');
          setParentPhone('');
          setRollNumber('');
          setTempPassword('');
          onClose();
          if (onStudentCreated && res) {
            onStudentCreated({
              userId: res.userId,
              username: res.username,
              email: res.email,
            });
          }
        },
        onError: (err) => {
          setError((err as Error)?.message || 'Failed to create student');
        },
      },
    );
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Register New Student"
      description="Create a new student account under this organization."
      size="md"
    >
      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
        {error && <Alert variant="danger">{error}</Alert>}

        <Input
          label="Student Name / Username *"
          type="text"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          placeholder="e.g. aarav_sharma"
          required
          disabled={createStudentMutation.isPending}
        />

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
          <Input
            label="Student Mobile"
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="9876543210"
            helperText="10-digit mobile or +91..."
            disabled={createStudentMutation.isPending}
          />

          <Input
            label="Parent WhatsApp"
            type="tel"
            value={parentPhone}
            onChange={(e) => setParentPhone(e.target.value)}
            placeholder="9811122233"
            helperText="For 1-click result sharing"
            disabled={createStudentMutation.isPending}
          />
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
          <Input
            label="Student Email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Optional if mobile entered"
            disabled={createStudentMutation.isPending}
          />

          <Input
            label="Roll Number"
            type="text"
            value={rollNumber}
            onChange={(e) => setRollNumber(e.target.value)}
            placeholder="e.g. R-101"
            disabled={createStudentMutation.isPending}
          />
        </div>

        <Input
          label="Student Password *"
          type="password"
          value={tempPassword}
          onChange={(e) => setTempPassword(e.target.value)}
          placeholder="Enter student password"
          helperText="Min 6 characters. Required for student login."
          required
          minLength={6}
          disabled={createStudentMutation.isPending}
        />

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '8px' }}>
          <Button type="button" variant="ghost" onClick={onClose} disabled={createStudentMutation.isPending}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" isLoading={createStudentMutation.isPending}>
            Register Student
          </Button>
        </div>
      </form>
    </Modal>
  );
};

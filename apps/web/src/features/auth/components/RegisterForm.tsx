import { useState, type FormEvent } from 'react';
import type { RegisterRequest } from '../types/auth.types';
import { Input } from '@/components/ui/Input/Input';
import { Button } from '@/components/ui/Button/Button';
import { Alert } from '@/components/feedback/Alert';
import styles from '../styles/Auth.module.css';

interface RegisterFormProps {
  onSubmit: (data: RegisterRequest) => void;
  isLoading: boolean;
  error: string | null;
  isPublicQuizJoin?: boolean;
}

export function RegisterForm({
  onSubmit,
  isLoading,
  error,
  isPublicQuizJoin = false,
}: RegisterFormProps) {
  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [organizationName, setOrganizationName] = useState('');

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmedOrg = organizationName.trim();
    onSubmit({
      email,
      username,
      password,
      ...(!isPublicQuizJoin && trimmedOrg ? { organizationName: trimmedOrg } : {}),
    });
  };

  return (
    <form onSubmit={handleSubmit} className={styles.authForm}>
      {error && <Alert variant="danger">{error}</Alert>}

      <Input
        id="register-email"
        type="email"
        label="Email Address"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        required
        disabled={isLoading}
        placeholder="ananya@nalandaacademy.in"
        autoComplete="email"
      />

      <Input
        id="register-username"
        type="text"
        label="Username"
        value={username}
        onChange={(e) => setUsername(e.target.value)}
        required
        disabled={isLoading}
        minLength={3}
        maxLength={30}
        pattern="^[a-zA-Z0-9_]+$"
        helperText="3-30 alphanumeric characters or underscores"
        placeholder="ananya_verma"
        autoComplete="username"
      />

      {!isPublicQuizJoin && (
        <Input
          id="register-organization"
          type="text"
          label="Organization or Workspace Name (Optional)"
          value={organizationName}
          onChange={(e) => setOrganizationName(e.target.value)}
          disabled={isLoading}
          maxLength={120}
          helperText="Leave blank to create a personal workspace automatically. You start as Principal Admin with a 14-day free trial."
          placeholder="e.g., Nalanda Coaching Classes"
          autoComplete="organization"
        />
      )}

      <Input
        id="register-password"
        type="password"
        label="Password"
        value={password}
        onChange={(e) => setPassword(e.target.value)}
        required
        disabled={isLoading}
        minLength={8}
        helperText="Minimum 8 characters"
        placeholder="••••••••"
        autoComplete="new-password"
      />

      <div className={styles.formActions}>
        <Button
          type="submit"
          variant="primary"
          size="lg"
          isLoading={isLoading}
          className={styles.submitBtn}
        >
          {isPublicQuizJoin ? 'Create Free Account & Continue' : 'Create Workspace Account'}
        </Button>
      </div>
    </form>
  );
}

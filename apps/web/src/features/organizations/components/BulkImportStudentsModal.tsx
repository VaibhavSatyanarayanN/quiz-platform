import React, { useMemo, useState } from 'react';
import {
  useBulkImportStudents,
  useClassrooms,
} from '@/features/classrooms/hooks/use-classrooms';
import type { BulkImportStudentsResponse } from '@/features/classrooms/types/classroom.types';
import { Modal } from '@/components/ui/Modal/Modal';
import { Input } from '@/components/ui/Input/Input';
import { Button } from '@/components/ui/Button/Button';
import { Badge } from '@/components/ui/Badge/Badge';
import { Alert } from '@/components/feedback/Alert';
import {
  buildStudentCredentialsCsv,
  SAMPLE_STUDENTS_CSV,
  triggerCsvDownload,
} from '@/lib/utils/whatsapp';
import styles from './BulkImportStudentsModal.module.css';

interface BulkImportStudentsModalProps {
  organizationId: string;
  defaultClassroomId?: string;
  isOpen: boolean;
  onClose: () => void;
  onImportComplete?: (result: BulkImportStudentsResponse) => void;
}

export const BulkImportStudentsModal: React.FC<BulkImportStudentsModalProps> = ({
  organizationId,
  defaultClassroomId,
  isOpen,
  onClose,
  onImportComplete,
}) => {
  const bulkImportMutation = useBulkImportStudents();
  const { data: classrooms = [] } = useClassrooms(organizationId);

  const [csvText, setCsvText] = useState('');
  const [selectedFileName, setSelectedFileName] = useState<string | null>(null);
  const [classroomId, setClassroomId] = useState(defaultClassroomId || '');
  const [defaultPassword, setDefaultPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<BulkImportStudentsResponse | null>(null);

  const estimatedRows = useMemo(() => {
    const lines = csvText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length === 0) return 0;
    const first = lines[0].toLowerCase();
    const looksLikeHeader =
      first.includes('name') || first.includes('email') || first.includes('phone');
    return looksLikeHeader ? Math.max(0, lines.length - 1) : lines.length;
  }, [csvText]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSelectedFileName(file.name);
    setError(null);
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      setCsvText(content);
    };
    reader.onerror = () => {
      setError('Could not read the selected CSV file.');
    };
    reader.readAsText(file);
  };

  const handleDownloadTemplate = () => {
    triggerCsvDownload('inquizia_students_template.csv', SAMPLE_STUDENTS_CSV);
  };

  const handleDownloadCredentials = () => {
    if (!result || result.credentials.length === 0) return;
    const csv = buildStudentCredentialsCsv(result.credentials);
    const stamp = new Date().toISOString().slice(0, 10);
    triggerCsvDownload(`inquizia_student_credentials_${stamp}.csv`, csv);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!csvText.trim()) {
      setError('Upload a CSV file or paste at least one student row.');
      return;
    }

    if (defaultPassword.trim() && defaultPassword.trim().length < 6) {
      setError('Default password must be at least 6 characters (or leave blank to auto-generate).');
      return;
    }

    bulkImportMutation.mutate(
      {
        organizationId,
        data: {
          csvText: csvText.trim(),
          classroomId: classroomId || undefined,
          defaultPassword: defaultPassword.trim() || undefined,
        },
      },
      {
        onSuccess: (res) => {
          setResult(res);
          onImportComplete?.(res);
        },
        onError: (err) => {
          setError(err instanceof Error ? err.message : 'Bulk student import failed.');
        },
      },
    );
  };

  const handleClose = () => {
    if (bulkImportMutation.isPending) return;
    setResult(null);
    setError(null);
    setCsvText('');
    setSelectedFileName(null);
    setDefaultPassword('');
    onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title="Bulk Import Students (CSV)"
      description="Register up to 500 students at once with phone numbers, parent WhatsApp contacts, roll numbers, and classroom enrollment."
      size="lg"
    >
      {result ? (
        <div className={styles.form}>
          <div className={styles.summaryGrid}>
            <div className={styles.summaryCard}>
              <div className={styles.summaryLabel}>Created</div>
              <div className={`${styles.summaryNumber} ${styles.summaryNumberSuccess}`}>
                {result.createdCount}
              </div>
            </div>
            <div className={styles.summaryCard}>
              <div className={styles.summaryLabel}>Already Enrolled</div>
              <div className={`${styles.summaryNumber} ${styles.summaryNumberWarning}`}>
                {result.skippedCount}
              </div>
            </div>
            <div className={styles.summaryCard}>
              <div className={styles.summaryLabel}>Errors</div>
              <div className={`${styles.summaryNumber} ${styles.summaryNumberDanger}`}>
                {result.failedCount}
              </div>
            </div>
          </div>

          {result.credentials.length > 0 && (
            <>
              <div className={styles.topBar}>
                <p className={styles.topBarText}>
                  <strong>Save these temporary passwords now.</strong> Download the credentials CSV to share logins with students or parents.
                </p>
                <Button variant="primary" size="sm" onClick={handleDownloadCredentials}>
                  Download Credentials CSV
                </Button>
              </div>

              <div className={styles.resultTableWrap}>
                <table className={styles.resultTable}>
                  <thead>
                    <tr>
                      <th>Student</th>
                      <th>Login Email</th>
                      <th>Parent WhatsApp</th>
                      <th>Temp Password</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {result.credentials.slice(0, 50).map((cred) => (
                      <tr key={`${cred.rowNumber}-${cred.userId}`}>
                        <td>
                          <strong>{cred.username}</strong>
                          {cred.rollNumber && (
                            <div className={styles.fileName}>Roll: {cred.rollNumber}</div>
                          )}
                        </td>
                        <td className={styles.mono}>{cred.email}</td>
                        <td className={styles.mono}>{cred.parentPhone || cred.phone || '—'}</td>
                        <td className={styles.mono}>{cred.tempPassword}</td>
                        <td>
                          <Badge
                            size="sm"
                            variant={cred.status === 'created' ? 'success' : 'neutral'}
                          >
                            {cred.status === 'created' ? 'Created' : 'Existing'}
                          </Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}

          {result.errors.length > 0 && (
            <div className={styles.errorList}>
              <strong>Rows with errors ({result.errors.length}):</strong>
              {result.errors.map((err, i) => (
                <div key={`${err.rowNumber}-${i}`}>
                  Row {err.rowNumber} ({err.name || err.email || err.phone || 'Unnamed'}): {err.reason}
                </div>
              ))}
            </div>
          )}

          <div className={styles.footer}>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setResult(null);
                setCsvText('');
                setSelectedFileName(null);
              }}
            >
              Import Another Batch
            </Button>
            <Button type="button" variant="primary" onClick={handleClose}>
              Done
            </Button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className={styles.form}>
          {error && <Alert variant="danger">{error}</Alert>}

          <div className={styles.topBar}>
            <p className={styles.topBarText}>
              Columns: <strong>name</strong>, <strong>email</strong> (optional if phone provided),{' '}
              <strong>phone</strong>, <strong>parent_phone</strong>, <strong>roll_number</strong>,{' '}
              <strong>classroom</strong>.
            </p>
            <Button type="button" variant="outline" size="sm" onClick={handleDownloadTemplate}>
              Download Sample CSV
            </Button>
          </div>

          <div className={styles.fileRow}>
            <label className={styles.fileLabel}>
              <input
                type="file"
                accept=".csv,text/csv"
                className={styles.fileInput}
                onChange={handleFileChange}
                disabled={bulkImportMutation.isPending}
              />
              Upload CSV File
            </label>
            {selectedFileName && <span className={styles.fileName}>{selectedFileName}</span>}
            {estimatedRows > 0 && (
              <Badge variant="brand" size="sm">
                {estimatedRows} student {estimatedRows === 1 ? 'row' : 'rows'} detected
              </Badge>
            )}
          </div>

          <div className={styles.fieldGroup}>
            <label htmlFor="bulk-csv-text" className={styles.fieldLabel}>
              CSV Data (upload above or paste rows directly)
            </label>
            <textarea
              id="bulk-csv-text"
              className={styles.textarea}
              value={csvText}
              onChange={(e) => setCsvText(e.target.value)}
              placeholder={SAMPLE_STUDENTS_CSV}
              disabled={bulkImportMutation.isPending}
            />
            <p className={styles.fieldHint}>
              Students without an email address will automatically get an organization login email from their mobile number.
            </p>
          </div>

          <div className={styles.twoCol}>
            <div className={styles.fieldGroup}>
              <label htmlFor="bulk-default-classroom" className={styles.fieldLabel}>
                Default Classroom (optional)
              </label>
              <select
                id="bulk-default-classroom"
                className={styles.select}
                value={classroomId}
                onChange={(e) => setClassroomId(e.target.value)}
                disabled={bulkImportMutation.isPending}
              >
                <option value="">Use CSV classroom column / none</option>
                {classrooms.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <Input
              label="Default Password (optional)"
              id="bulk-default-password"
              type="text"
              value={defaultPassword}
              onChange={(e) => setDefaultPassword(e.target.value)}
              placeholder="Leave blank to auto-generate"
              helperText="Min 6 chars. Auto-generates unique passwords if empty."
              disabled={bulkImportMutation.isPending}
            />
          </div>

          <div className={styles.footer}>
            <Button
              type="button"
              variant="ghost"
              onClick={handleClose}
              disabled={bulkImportMutation.isPending}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              isLoading={bulkImportMutation.isPending}
              disabled={estimatedRows === 0}
            >
              Import {estimatedRows > 0 ? `${estimatedRows} Students` : 'Students'}
            </Button>
          </div>
        </form>
      )}
    </Modal>
  );
};

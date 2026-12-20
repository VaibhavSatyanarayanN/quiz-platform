import type { EntityManager } from 'typeorm';
import { User } from '../entities/user.entity.js';

/**
 * Permanently deletes a user and all personal records from PostgreSQL inside an active transaction.
 * If `reassignToUserId` is supplied (and differs from `userId`), shared authored entities
 * (classrooms, quizzes, quiz_assignments, quiz_question_generations) are reassigned to the
 * administrator performing the deletion so existing organization content stays intact while
 * satisfying all ON DELETE RESTRICT foreign keys.
 */
export async function permanentlyDeleteUserInTransaction(
  manager: EntityManager,
  userId: string,
  reassignToUserId?: string | null,
): Promise<void> {
  const canReassign = Boolean(reassignToUserId && reassignToUserId !== userId);

  // 1. Delete user participation, attempts, sessions, live sessions, flashcards & memberships
  await manager.query(
    `DELETE FROM "classroom_students" WHERE "student_id" = $1`,
    [userId],
  );
  await manager.query(
    `DELETE FROM "classroom_teachers" WHERE "teacher_id" = $1`,
    [userId],
  );
  await manager.query(
    `DELETE FROM "quiz_assignment_recipients" WHERE "student_id" = $1`,
    [userId],
  );
  await manager.query(
    `DELETE FROM "quiz_attempts" WHERE "user_id" = $1`,
    [userId],
  );
  await manager.query(
    `DELETE FROM "live_sessions" WHERE "host_user_id" = $1`,
    [userId],
  );
  await manager.query(
    `UPDATE "live_participants" SET "user_id" = NULL WHERE "user_id" = $1`,
    [userId],
  );
  await manager.query(
    `DELETE FROM "flashcard_decks" WHERE "creator_id" = $1`,
    [userId],
  );
  await manager.query(
    `DELETE FROM "flashcard_progress" WHERE "user_id" = $1`,
    [userId],
  );
  await manager.query(
    `DELETE FROM "sessions" WHERE "user_id" = $1`,
    [userId],
  );
  await manager.query(
    `DELETE FROM "organization_members" WHERE "user_id" = $1`,
    [userId],
  );

  // 2. Reassign or remove authored resources that have ON DELETE RESTRICT FKs to users(id)
  if (canReassign) {
    await manager.query(
      `UPDATE "classrooms" SET "created_by" = $2 WHERE "created_by" = $1`,
      [userId, reassignToUserId],
    );
    await manager.query(
      `UPDATE "quizzes" SET "creator_id" = $2 WHERE "creator_id" = $1`,
      [userId, reassignToUserId],
    );
    await manager.query(
      `UPDATE "quiz_assignments" SET "assigned_by" = $2 WHERE "assigned_by" = $1`,
      [userId, reassignToUserId],
    );
    await manager.query(
      `UPDATE "quiz_question_generations" SET "creator_id" = $2 WHERE "creator_id" = $1`,
      [userId, reassignToUserId],
    );
  } else {
    await manager.query(
      `DELETE FROM "quiz_assignments" WHERE "assigned_by" = $1`,
      [userId],
    );
    await manager.query(
      `DELETE FROM "quiz_question_generations" WHERE "creator_id" = $1`,
      [userId],
    );
    await manager.query(
      `DELETE FROM "classrooms" WHERE "created_by" = $1`,
      [userId],
    );
    await manager.query(
      `DELETE FROM "quiz_assignments" WHERE "quiz_id" IN (SELECT "id" FROM "quizzes" WHERE "creator_id" = $1)`,
      [userId],
    );
    await manager.query(
      `DELETE FROM "quiz_attempts" WHERE "quiz_id" IN (SELECT "id" FROM "quizzes" WHERE "creator_id" = $1)`,
      [userId],
    );
    await manager.query(
      `DELETE FROM "quiz_question_generations" WHERE "quiz_id" IN (SELECT "id" FROM "quizzes" WHERE "creator_id" = $1)`,
      [userId],
    );
    await manager.query(
      `DELETE FROM "options" WHERE "question_id" IN (
         SELECT q."id" FROM "questions" q
         INNER JOIN "quiz_versions" qv ON qv."id" = q."quiz_version_id"
         INNER JOIN "quizzes" qz ON qz."id" = qv."quiz_id"
         WHERE qz."creator_id" = $1
       )`,
      [userId],
    );
    await manager.query(
      `DELETE FROM "questions" WHERE "quiz_version_id" IN (
         SELECT qv."id" FROM "quiz_versions" qv
         INNER JOIN "quizzes" qz ON qz."id" = qv."quiz_id"
         WHERE qz."creator_id" = $1
       )`,
      [userId],
    );
    await manager.query(
      `DELETE FROM "quiz_versions" WHERE "quiz_id" IN (SELECT "id" FROM "quizzes" WHERE "creator_id" = $1)`,
      [userId],
    );
    await manager.query(
      `DELETE FROM "quizzes" WHERE "creator_id" = $1`,
      [userId],
    );
  }

  // 3. Permanently delete the user record itself from the database
  await manager.delete(User, { id: userId });
}

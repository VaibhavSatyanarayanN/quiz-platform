import { NotFoundException, ForbiddenException, ConflictException } from '@nestjs/common';
import { OrganizationService } from './organization.service.js';
import { OrganizationRole } from './enums/organization-role.enum.js';
import { UserRole } from '../users/enums/user-role.enum.js';
import { QuizStatus } from '../quizzes/enums/quiz-status.enum.js';
import { AttemptStatus } from '../quizzes/enums/attempt-status.enum.js';
import type { AuthenticatedUser } from '../auth/types/authenticated-user.type.js';

describe('OrganizationService Analytics & Verification', () => {
  let service: OrganizationService;
  let mockOrgRepo: any;
  let mockMemberRepo: any;
  let mockDataSource: any;
  let mockQuizRepo: any;
  let mockAttemptRepo: any;
  let mockUserService: any;

  const adminUser: AuthenticatedUser = {
    userId: 'admin-1',
    email: 'admin@test.com',
    role: UserRole.ADMIN,
    platformRole: 'platform_admin',
  };

  const orgAdminUser: AuthenticatedUser = {
    userId: 'org-admin-1',
    email: 'orgadmin@test.com',
    role: UserRole.CREATOR,
  };

  const outsiderUser: AuthenticatedUser = {
    userId: 'outsider-1',
    email: 'outsider@test.com',
    role: UserRole.LEARNER,
  };

  const testOrg = {
    id: 'org-1',
    name: 'Acme Academy',
    slug: 'acme-academy',
    isActive: true,
  };

  beforeEach(() => {
    mockOrgRepo = {
      findOne: vi.fn(),
      save: vi.fn((entity) => Promise.resolve(entity)),
    };

    mockMemberRepo = {
      findOne: vi.fn(),
      count: vi.fn().mockResolvedValue(10),
      save: vi.fn((entity) => Promise.resolve(entity)),
      delete: vi.fn().mockResolvedValue({ affected: 1 }),
    };

    mockQuizRepo = {
      find: vi.fn().mockResolvedValue([]),
    };

    mockAttemptRepo = {
      find: vi.fn().mockResolvedValue([]),
    };

    mockDataSource = {
      getRepository: vi.fn((entity) => {
        if (entity.name === 'Quiz') return mockQuizRepo;
        if (entity.name === 'QuizAttempt') return mockAttemptRepo;
        return { find: vi.fn().mockResolvedValue([]) };
      }),
      transaction: vi.fn(async (cb) => {
        return cb({
          query: vi.fn().mockResolvedValue([]),
          delete: vi.fn().mockResolvedValue({ affected: 1 }),
        });
      }),
    };

    mockUserService = {
      findByUsername: vi.fn().mockResolvedValue(null),
      findByEmail: vi.fn().mockResolvedValue(null),
      save: vi.fn((user) => Promise.resolve(user)),
    };

    service = new OrganizationService(mockOrgRepo, mockMemberRepo, mockDataSource, mockUserService);
  });

  describe('getOrganizationAnalytics', () => {
    it('throws NotFoundException if organization does not exist', async () => {
      mockOrgRepo.findOne.mockResolvedValue(null);

      await expect(
        service.getOrganizationAnalytics('non-existent', orgAdminUser),
      ).rejects.toThrow(NotFoundException);
    });

    it('throws ForbiddenException if user is not member and not platform admin', async () => {
      mockOrgRepo.findOne.mockResolvedValue(testOrg);
      mockMemberRepo.findOne.mockResolvedValue(null);

      await expect(
        service.getOrganizationAnalytics('org-1', outsiderUser),
      ).rejects.toThrow(ForbiddenException);
    });

    it('allows platform admin to view organization analytics', async () => {
      mockOrgRepo.findOne.mockResolvedValue(testOrg);
      mockMemberRepo.findOne.mockResolvedValue(null);

      const analytics = await service.getOrganizationAnalytics('org-1', adminUser);
      expect(analytics.organizationId).toBe('org-1');
    });

    it('calculates metrics accurately for organization quizzes using batch In query', async () => {
      mockOrgRepo.findOne.mockResolvedValue(testOrg);
      mockMemberRepo.findOne.mockResolvedValue({ role: OrganizationRole.ADMIN });

      mockQuizRepo.find.mockResolvedValue([
        { id: 'q-1', title: 'Quiz 1', status: QuizStatus.PUBLISHED },
        { id: 'q-2', title: 'Quiz 2', status: QuizStatus.DRAFT },
      ]);

      mockAttemptRepo.find.mockResolvedValue([
        { id: 'a-1', quizId: 'q-1', status: AttemptStatus.SUBMITTED, percentage: 80 },
        { id: 'a-2', quizId: 'q-1', status: AttemptStatus.EXPIRED, percentage: 40 },
      ]);

      const analytics = await service.getOrganizationAnalytics('org-1', orgAdminUser);

      expect(analytics.organizationId).toBe('org-1');
      expect(analytics.totalQuizzes).toBe(2);
      expect(analytics.publishedQuizzes).toBe(1);
      expect(analytics.totalAttempts).toBe(2);
      expect(analytics.completedAttempts).toBe(2);
      expect(analytics.avgPercentage).toBe(60);
      expect(analytics.topQuizzes).toHaveLength(2);
      expect(analytics.topQuizzes[0].quizId).toBe('q-1');
      expect(analytics.topQuizzes[0].attemptCount).toBe(2);
    });
  });

  describe('updateOrganization & deleteOrganization', () => {
    it('updates organization name and status successfully', async () => {
      mockOrgRepo.findOne.mockResolvedValue({ ...testOrg });

      const updated = await service.updateOrganization('org-1', {
        name: 'New Acme Name',
        isActive: false,
      });

      expect(updated.name).toBe('New Acme Name');
      expect(updated.isActive).toBe(false);
      expect(mockOrgRepo.save).toHaveBeenCalled();
    });

    it('throws ConflictException when updating slug to an existing one', async () => {
      mockOrgRepo.findOne
        .mockResolvedValueOnce({ ...testOrg }) // for findById
        .mockResolvedValueOnce({ id: 'org-2', slug: 'taken-slug' }); // for findOne where slug

      await expect(
        service.updateOrganization('org-1', { slug: 'taken-slug' }),
      ).rejects.toThrow(ConflictException);
    });

    it('deletes organization transactionally', async () => {
      mockOrgRepo.findOne.mockResolvedValue({ ...testOrg });

      const res = await service.deleteOrganization('org-1');
      expect(res.success).toBe(true);
      expect(mockDataSource.transaction).toHaveBeenCalled();
    });
  });

  describe('updateMember & deleteMember', () => {
    const testMember = {
      id: 'mem-1',
      organizationId: 'org-1',
      userId: 'user-1',
      role: OrganizationRole.TEACHER,
      isActive: true,
      user: {
        id: 'user-1',
        username: 'teach1',
        email: 'teach1@test.com',
        role: UserRole.CREATOR,
        isActive: true,
      },
    };

    it('updates member username, email, and role successfully', async () => {
      mockOrgRepo.findOne.mockResolvedValue(testOrg);
      mockMemberRepo.findOne.mockResolvedValue({ ...testMember });

      const result = await service.updateMember(
        'org-1',
        'user-1',
        { username: 'newname', role: 'admin' },
        adminUser,
      );

      expect(result.username).toBe('newname');
      expect(result.role).toBe(OrganizationRole.ADMIN);
      expect(mockUserService.save).toHaveBeenCalled();
      expect(mockMemberRepo.save).toHaveBeenCalled();
    });

    it('prevents self-deletion from organization', async () => {
      mockOrgRepo.findOne.mockResolvedValue(testOrg);

      await expect(
        service.deleteMember('org-1', 'admin-1', adminUser),
      ).rejects.toThrow(ConflictException);
    });

    it('deletes member and permanently deletes user from database when no other org memberships remain', async () => {
      mockOrgRepo.findOne.mockResolvedValue(testOrg);
      mockMemberRepo.findOne.mockResolvedValue(testMember);
      const executedQueries: string[] = [];
      const deletedEntities: Array<{ entity: string; criteria: unknown }> = [];
      mockDataSource.transaction.mockImplementationOnce(async (cb: any) =>
        cb({
          query: vi.fn((sql: string) => {
            executedQueries.push(sql);
            if (sql.includes('COUNT(*)')) {
              return Promise.resolve([{ count: 0 }]);
            }
            return Promise.resolve([]);
          }),
          delete: vi.fn((entity: { name?: string }, criteria: unknown) => {
            deletedEntities.push({ entity: entity?.name ?? 'unknown', criteria });
            return Promise.resolve({ affected: 1 });
          }),
        }),
      );

      const res = await service.deleteMember('org-1', 'user-1', adminUser);
      expect(res.success).toBe(true);
      expect(res.deletedUser).toBe(true);
      expect(mockDataSource.transaction).toHaveBeenCalled();
      expect(executedQueries.some((q) => q.includes('quiz_assignment_recipients'))).toBe(true);
      expect(deletedEntities).toContainEqual({ entity: 'OrganizationMember', criteria: { id: testMember.id } });
      expect(deletedEntities).toContainEqual({ entity: 'User', criteria: { id: 'user-1' } });
    });
  });
});

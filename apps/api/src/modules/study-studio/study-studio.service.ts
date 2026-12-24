import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { FlashcardDeck } from './entities/flashcard-deck.entity.js';
import { Flashcard } from './entities/flashcard.entity.js';
import { FlashcardProgress } from './entities/flashcard-progress.entity.js';
import { ReadingPassage } from './entities/reading-passage.entity.js';
import { OrganizationMember } from '../organizations/entities/organization-member.entity.js';
import { OrganizationRole } from '../organizations/enums/organization-role.enum.js';
import { QuizVersion } from '../quizzes/entities/quiz-version.entity.js';
import { User } from '../users/entities/user.entity.js';
import { UserRole } from '../users/enums/user-role.enum.js';
import { BillingService } from '../billing/billing.service.js';
import type { AuthenticatedUser } from '../auth/types/authenticated-user.type.js';
import {
  CreateFlashcardDeckDto,
  CreateReadingPassageDto,
  ReviewFlashcardDto,
  UpdateAccommodationsDto,
} from './dto/study-studio.dto.js';

@Injectable()
export class StudyStudioService {
  private readonly logger = new Logger(StudyStudioService.name);

  constructor(
    @InjectRepository(FlashcardDeck)
    private readonly deckRepository: Repository<FlashcardDeck>,

    @InjectRepository(Flashcard)
    private readonly cardRepository: Repository<Flashcard>,

    @InjectRepository(FlashcardProgress)
    private readonly progressRepository: Repository<FlashcardProgress>,

    @InjectRepository(ReadingPassage)
    private readonly passageRepository: Repository<ReadingPassage>,

    private readonly dataSource: DataSource,

    @Optional()
    private readonly configService?: ConfigService,

    @Optional()
    private readonly billingService?: BillingService,
  ) {}

  private async getUserPrimaryOrgId(userId: string): Promise<string | null> {
    const member = await this.dataSource
      .getRepository(OrganizationMember)
      .findOne({ where: { userId, isActive: true } });
    return member?.organizationId ?? null;
  }

  async listDecks(user: AuthenticatedUser) {
    const orgId = await this.getUserPrimaryOrgId(user.userId);
    const isAdmin =
      user.role === UserRole.ADMIN || user.platformRole === 'platform_admin';

    const allDecks = await this.deckRepository.find({
      relations: { cards: true },
      order: { createdAt: 'DESC' },
    });

    const visible = allDecks.filter((d) => {
      if (isAdmin || d.creatorId === user.userId) return true;
      if (!d.isPublished) return false;
      if (d.organizationId && orgId) {
        return d.organizationId === orgId;
      }
      return d.organizationId === null;
    });

    const userProgress = await this.progressRepository.find({
      where: { userId: user.userId },
    });
    const masteredByDeck = new Map<string, number>();
    for (const p of userProgress) {
      if (p.mastery === 'mastered') {
        masteredByDeck.set(p.deckId, (masteredByDeck.get(p.deckId) ?? 0) + 1);
      }
    }

    return visible.map((d) => ({
      id: d.id,
      title: d.title,
      description: d.description,
      topic: d.topic,
      language: d.language,
      isPublished: d.isPublished,
      creatorId: d.creatorId,
      cardCount: d.cards?.length ?? 0,
      masteredCount: masteredByDeck.get(d.id) ?? 0,
      createdAt: d.createdAt,
    }));
  }

  async createDeck(dto: CreateFlashcardDeckDto, user: AuthenticatedUser) {
    const orgId = await this.getUserPrimaryOrgId(user.userId);

    let cardsToCreate = (dto.cards ?? [])
      .filter((c) => c.front.trim() && c.back.trim())
      .map((c) => ({
        front: c.front.trim(),
        back: c.back.trim(),
        hint: c.hint?.trim() || null,
      }));

    if (dto.generateWithAi) {
      await this.billingService?.assertAndConsumeAiGenerationQuota(orgId);
      const aiCards = await this.generateAiFlashcards({
        topic: dto.topic || dto.title,
        cardCount: dto.aiCardCount ?? 8,
        language: dto.language ?? 'en',
        sourceText: dto.sourceText,
      });
      cardsToCreate = [...cardsToCreate, ...aiCards];
    }

    if (cardsToCreate.length === 0) {
      throw new BadRequestException(
        'Provide at least one flashcard or enable AI generation with a topic.',
      );
    }

    const deck = this.deckRepository.create({
      organizationId: orgId,
      creatorId: user.userId,
      title: dto.title.trim(),
      description: dto.description?.trim() || null,
      topic: dto.topic?.trim() || null,
      language: dto.language ?? 'en',
      isPublished: dto.isPublished ?? true,
    });
    const savedDeck = await this.deckRepository.save(deck);

    const savedCards: Flashcard[] = [];
    for (let i = 0; i < cardsToCreate.length; i++) {
      const c = cardsToCreate[i];
      const entity = this.cardRepository.create({
        deckId: savedDeck.id,
        front: c.front,
        back: c.back,
        hint: c.hint,
        order: i + 1,
      });
      savedCards.push(await this.cardRepository.save(entity));
    }

    return {
      id: savedDeck.id,
      title: savedDeck.title,
      description: savedDeck.description,
      topic: savedDeck.topic,
      language: savedDeck.language,
      isPublished: savedDeck.isPublished,
      cardCount: savedCards.length,
      cards: savedCards,
      createdAt: savedDeck.createdAt,
    };
  }

  async getDeck(deckId: string, user: AuthenticatedUser) {
    const deck = await this.deckRepository.findOne({
      where: { id: deckId },
      relations: { cards: true },
    });
    if (!deck) {
      throw new NotFoundException('Flashcard deck not found');
    }

    const orgId = await this.getUserPrimaryOrgId(user.userId);
    const isAdmin =
      user.role === UserRole.ADMIN || user.platformRole === 'platform_admin';
    if (
      !isAdmin &&
      deck.creatorId !== user.userId &&
      deck.organizationId &&
      deck.organizationId !== orgId
    ) {
      throw new ForbiddenException('You do not have access to this flashcard deck');
    }

    const progressList = await this.progressRepository.find({
      where: { deckId: deck.id, userId: user.userId },
    });
    const progressByCard = new Map(progressList.map((p) => [p.cardId, p]));

    const orderedCards = [...(deck.cards ?? [])].sort((a, b) => a.order - b.order);

    return {
      id: deck.id,
      title: deck.title,
      description: deck.description,
      topic: deck.topic,
      language: deck.language,
      isPublished: deck.isPublished,
      creatorId: deck.creatorId,
      createdAt: deck.createdAt,
      cards: orderedCards.map((c) => {
        const p = progressByCard.get(c.id);
        return {
          id: c.id,
          front: c.front,
          back: c.back,
          hint: c.hint,
          order: c.order,
          mastery: p?.mastery ?? 'new',
          reviewCount: p?.reviewCount ?? 0,
        };
      }),
    };
  }

  async reviewCard(
    deckId: string,
    cardId: string,
    dto: ReviewFlashcardDto,
    user: AuthenticatedUser,
  ) {
    const card = await this.cardRepository.findOne({
      where: { id: cardId, deckId },
    });
    if (!card) {
      throw new NotFoundException('Flashcard not found in this deck');
    }

    let progress = await this.progressRepository.findOne({
      where: { cardId, userId: user.userId },
    });

    if (!progress) {
      progress = this.progressRepository.create({
        deckId,
        cardId,
        userId: user.userId,
        mastery: dto.mastery,
        reviewCount: 1,
        lastReviewedAt: new Date(),
      });
    } else {
      progress.mastery = dto.mastery;
      progress.reviewCount = Number(progress.reviewCount ?? 0) + 1;
      progress.lastReviewedAt = new Date();
    }

    const saved = await this.progressRepository.save(progress);
    return {
      cardId: saved.cardId,
      mastery: saved.mastery,
      reviewCount: saved.reviewCount,
      lastReviewedAt: saved.lastReviewedAt,
    };
  }

  async deleteDeck(deckId: string, user: AuthenticatedUser) {
    const deck = await this.deckRepository.findOne({ where: { id: deckId } });
    if (!deck) throw new NotFoundException('Flashcard deck not found');

    const isAdmin =
      user.role === UserRole.ADMIN || user.platformRole === 'platform_admin';
    if (!isAdmin && deck.creatorId !== user.userId) {
      throw new ForbiddenException('Only the deck creator can delete this deck');
    }

    await this.deckRepository.delete({ id: deck.id });
    return { deleted: true, id: deck.id };
  }

  // ---- Reading Passages ----
  async listPassages(quizVersionId: string) {
    return this.passageRepository.find({
      where: { quizVersionId },
      order: { order: 'ASC' },
    });
  }

  async createPassage(
    quizVersionId: string,
    dto: CreateReadingPassageDto,
    user: AuthenticatedUser,
  ) {
    if (user.role !== UserRole.CREATOR && user.role !== UserRole.ADMIN) {
      throw new ForbiddenException('Only teachers or admins can add reading passages');
    }

    const version = await this.dataSource
      .getRepository(QuizVersion)
      .findOne({ where: { id: quizVersionId } });
    if (!version) {
      throw new NotFoundException('Quiz version not found');
    }

    const existingCount = await this.passageRepository.count({
      where: { quizVersionId },
    });

    const passage = this.passageRepository.create({
      quizVersionId,
      title: dto.title.trim(),
      content: dto.content.trim(),
      order: dto.order ?? existingCount + 1,
    });
    return this.passageRepository.save(passage);
  }

  async deletePassage(passageId: string, user: AuthenticatedUser) {
    if (user.role !== UserRole.CREATOR && user.role !== UserRole.ADMIN) {
      throw new ForbiddenException('Only teachers or admins can delete reading passages');
    }
    const existing = await this.passageRepository.findOne({ where: { id: passageId } });
    if (!existing) throw new NotFoundException('Reading passage not found');
    await this.passageRepository.delete({ id: passageId });
    return { deleted: true, id: passageId };
  }

  // ---- Discreet Student Accommodations ----
  async getMyAccommodations(user: AuthenticatedUser) {
    const userEntity = await this.dataSource
      .getRepository(User)
      .findOne({ where: { id: user.userId } });
    return {
      timeMultiplier: userEntity?.accommodations?.timeMultiplier ?? 1,
      ttsReadAloud: Boolean(userEntity?.accommodations?.ttsReadAloud),
      fontScale: userEntity?.accommodations?.fontScale ?? 1,
    };
  }

  async updateStudentAccommodations(
    targetUserId: string,
    dto: UpdateAccommodationsDto,
    user: AuthenticatedUser,
  ) {
    const isAdmin =
      user.role === UserRole.ADMIN || user.platformRole === 'platform_admin';

    if (!isAdmin) {
      if (user.role !== UserRole.CREATOR) {
        throw new ForbiddenException('Only teachers or administrators can update student accommodations');
      }
      const myMember = await this.dataSource.getRepository(OrganizationMember).findOne({
        where: { userId: user.userId, isActive: true },
      });
      const targetMember = myMember
        ? await this.dataSource.getRepository(OrganizationMember).findOne({
            where: { organizationId: myMember.organizationId, userId: targetUserId },
          })
        : null;
      if (
        !myMember ||
        !targetMember ||
        (myMember.role !== OrganizationRole.ADMIN &&
          myMember.role !== OrganizationRole.TEACHER)
      ) {
        throw new ForbiddenException(
          'You can only configure accommodations for students in your organization',
        );
      }
    }

    const userRepo = this.dataSource.getRepository(User);
    const targetUser = await userRepo.findOne({ where: { id: targetUserId } });
    if (!targetUser) {
      throw new NotFoundException('Student user not found');
    }

    const current = targetUser.accommodations ?? {};
    targetUser.accommodations = {
      timeMultiplier: dto.timeMultiplier ?? current.timeMultiplier ?? 1,
      ttsReadAloud:
        dto.ttsReadAloud !== undefined
          ? dto.ttsReadAloud
          : Boolean(current.ttsReadAloud),
      fontScale: dto.fontScale ?? current.fontScale ?? 1,
    };

    await userRepo.save(targetUser);
    return {
      userId: targetUser.id,
      accommodations: targetUser.accommodations,
    };
  }

  private async generateAiFlashcards(params: {
    topic: string;
    cardCount: number;
    language: string;
    sourceText?: string;
  }): Promise<Array<{ front: string; back: string; hint: string | null }>> {
    const aiUrl = this.configService?.get<string>('AI_SERVICE_URL') || 'http://127.0.0.1:8000';
    const internalApiKey = (
      this.configService?.get<string>('AI_INTERNAL_API_KEY') ?? ''
    ).trim();
    try {
      const response = await fetch(`${aiUrl.replace(/\/+$/, '')}/generate-flashcards`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(internalApiKey ? { 'X-Internal-Api-Key': internalApiKey } : {}),
        },
        body: JSON.stringify({
          topic: params.topic,
          card_count: params.cardCount,
          language: params.language,
          source_text: params.sourceText || null,
        }),
      });

      if (response.ok) {
        const data = (await response.json()) as {
          cards?: Array<{ front?: string; back?: string; hint?: string | null }>;
        };
        const valid = (data.cards ?? [])
          .filter((c) => c.front?.trim() && c.back?.trim())
          .map((c) => ({
            front: c.front!.trim(),
            back: c.back!.trim(),
            hint: c.hint?.trim() || null,
          }));
        if (valid.length > 0) {
          return valid;
        }
      }
    } catch (err) {
      this.logger.warn(
        `AI flashcard service unavailable (${err instanceof Error ? err.message : String(err)}); using structured fallback deck.`,
      );
    }

    // Structured fallback when AI service isn't running locally so deck creation still works cleanly
    return [
      {
        front: `Core definition of ${params.topic}`,
        back: `Summarize the fundamental concept and key principles of ${params.topic}.`,
        hint: 'Focus on the primary formula or definition.',
      },
      {
        front: `Key formula or rule in ${params.topic}`,
        back: `Recall the main equation, theorem, or governing principle for ${params.topic}.`,
        hint: 'Check units and edge conditions.',
      },
      {
        front: `Common exam pitfall in ${params.topic}`,
        back: `Identify the most frequent mistake students make when solving ${params.topic} problems.`,
        hint: 'Watch out for sign conventions or boundary cases.',
      },
    ];
  }
}

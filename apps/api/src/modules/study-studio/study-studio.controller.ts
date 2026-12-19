import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import { StudyStudioService } from './study-studio.service.js';
import {
  CreateFlashcardDeckDto,
  CreateReadingPassageDto,
  ReviewFlashcardDto,
  UpdateAccommodationsDto,
} from './dto/study-studio.dto.js';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import type { AuthenticatedUser } from '../auth/types/authenticated-user.type.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { UserRole } from '../users/enums/user-role.enum.js';

@Controller('study')
export class StudyStudioController {
  constructor(private readonly studyStudioService: StudyStudioService) {}

  @Get('flashcards')
  listDecks(@CurrentUser() user: AuthenticatedUser) {
    return this.studyStudioService.listDecks(user);
  }

  @Post('flashcards')
  createDeck(
    @Body() dto: CreateFlashcardDeckDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.studyStudioService.createDeck(dto, user);
  }

  @Get('flashcards/:deckId')
  getDeck(
    @Param('deckId') deckId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.studyStudioService.getDeck(deckId, user);
  }

  @Post('flashcards/:deckId/cards/:cardId/review')
  reviewCard(
    @Param('deckId') deckId: string,
    @Param('cardId') cardId: string,
    @Body() dto: ReviewFlashcardDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.studyStudioService.reviewCard(deckId, cardId, dto, user);
  }

  @Delete('flashcards/:deckId')
  deleteDeck(
    @Param('deckId') deckId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.studyStudioService.deleteDeck(deckId, user);
  }

  @Get('quizzes/:quizVersionId/passages')
  listPassages(@Param('quizVersionId') quizVersionId: string) {
    return this.studyStudioService.listPassages(quizVersionId);
  }

  @Roles(UserRole.CREATOR, UserRole.ADMIN)
  @Post('quizzes/:quizVersionId/passages')
  createPassage(
    @Param('quizVersionId') quizVersionId: string,
    @Body() dto: CreateReadingPassageDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.studyStudioService.createPassage(quizVersionId, dto, user);
  }

  @Roles(UserRole.CREATOR, UserRole.ADMIN)
  @Delete('passages/:passageId')
  deletePassage(
    @Param('passageId') passageId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.studyStudioService.deletePassage(passageId, user);
  }

  @Get('accommodations/me')
  getMyAccommodations(@CurrentUser() user: AuthenticatedUser) {
    return this.studyStudioService.getMyAccommodations(user);
  }

  @Roles(UserRole.CREATOR, UserRole.ADMIN)
  @Patch('accommodations/:userId')
  updateStudentAccommodations(
    @Param('userId') userId: string,
    @Body() dto: UpdateAccommodationsDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.studyStudioService.updateStudentAccommodations(userId, dto, user);
  }
}

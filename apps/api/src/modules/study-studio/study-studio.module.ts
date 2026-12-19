import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { FlashcardDeck } from './entities/flashcard-deck.entity.js';
import { Flashcard } from './entities/flashcard.entity.js';
import { FlashcardProgress } from './entities/flashcard-progress.entity.js';
import { ReadingPassage } from './entities/reading-passage.entity.js';
import { StudyStudioService } from './study-studio.service.js';
import { StudyStudioController } from './study-studio.controller.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      FlashcardDeck,
      Flashcard,
      FlashcardProgress,
      ReadingPassage,
    ]),
  ],
  controllers: [StudyStudioController],
  providers: [StudyStudioService],
  exports: [StudyStudioService],
})
export class StudyStudioModule {}

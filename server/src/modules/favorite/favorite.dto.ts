import { ApiProperty } from '@nestjs/swagger';
import { IsString, Length } from 'class-validator';

export class FavoriteCreateDto {
  @ApiProperty({ description: '测评 ID（biz_quiz.quiz_id 或量表 code）' })
  @IsString()
  @Length(1, 64)
  quizId: string;
}

import type { Request, Response } from 'express';
import { AssistantService } from '../../services/assistant.service';
import type { AssistantChatInput } from '../../schemas/assistant.schema';
import { getValidated } from '../middlewares/validate';
import { toEventResponse } from '../response-mappers';

export class AssistantController {
  constructor(private readonly assistant: AssistantService) {}

  chat = async (_req: Request, res: Response): Promise<void> => {
    const input = getValidated<AssistantChatInput>(_req, 'body');
    const result = await this.assistant.chat(input);
    res.status(200).json({
      success: true,
      data: {
        reply: result.reply,
        events: result.events.map(toEventResponse),
        bookingProposal: result.bookingProposal
      }
    });
  };
}

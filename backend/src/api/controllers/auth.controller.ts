/**
 * AuthController — thin HTTP adapter: read validated input, delegate to the service,
 * shape the response. No business rules live here (SRP).
 * Handlers are arrow properties so they can be passed to the router without losing `this`.
 */
import type { Request, Response } from 'express';
import type { AuthService } from '../../services/auth.service';
import type { LoginInput, RegisterInput } from '../../schemas/auth.schema';
import { getValidated } from '../middlewares/validate';
import { toUserResponse } from '../response-mappers';

export class AuthController {
  constructor(private readonly auth: AuthService) {}

  /** POST /api/auth/register -> 201 { user, token } */
  register = async (req: Request, res: Response): Promise<void> => {
    const input = getValidated<RegisterInput>(req, 'body');
    const result = await this.auth.register(input);
    res.status(201).json({
      success: true,
      data: { user: toUserResponse(result.user), token: result.token }
    });
  };

  /** POST /api/auth/login -> 200 { user, token } */
  login = async (req: Request, res: Response): Promise<void> => {
    const input = getValidated<LoginInput>(req, 'body');
    const result = await this.auth.login(input);
    res.status(200).json({
      success: true,
      data: { user: toUserResponse(result.user), token: result.token }
    });
  };
}

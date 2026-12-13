/**
 * AuthService — registration and login business rules (TDD target).
 * Depends only on ports (UserRepository, PasswordHasher, TokenIssuer).
 *
 * Security notes:
 * - Login failures are identical for unknown email and wrong password (no user enumeration).
 * - Passwords are stored only as bcrypt hashes; the hash never leaves the service layer.
 */
import { ConflictError, UnauthorizedError } from '../domain/errors';
import { toPublicUser } from '../domain/ports';
import type {
  PasswordHasher,
  PublicUser,
  TokenIssuer,
  UserRepository
} from '../domain/ports';

export interface RegisterInput {
  name: string;
  email: string;
  password: string;
}

export interface LoginInput {
  email: string;
  password: string;
}

export class AuthService {
  constructor(
    private readonly users: UserRepository,
    private readonly hasher: PasswordHasher,
    private readonly tokens: TokenIssuer
  ) {}

  async register(input: RegisterInput): Promise<{ user: PublicUser; token: string }> {
    const email = input.email.toLowerCase().trim();
    const existing = await this.users.findByEmail(email);
    if (existing) {
      throw new ConflictError('An account with this email already exists', 'EMAIL_ALREADY_EXISTS');
    }
    const passwordHash = await this.hasher.hash(input.password);
    const user = await this.users.create({
      name: input.name.trim(),
      email,
      passwordHash,
      role: 'USER'
    });
    return { user: toPublicUser(user), token: this.tokens.issue(user) };
  }

  async login(input: LoginInput): Promise<{ user: PublicUser; token: string }> {
    const email = input.email.toLowerCase().trim();
    const user = await this.users.findByEmail(email);
    if (!user) {
      throw new UnauthorizedError('Invalid email or password');
    }
    const passwordMatches = await this.hasher.compare(input.password, user.passwordHash);
    if (!passwordMatches) {
      throw new UnauthorizedError('Invalid email or password');
    }
    return { user: toPublicUser(user), token: this.tokens.issue(user) };
  }
}

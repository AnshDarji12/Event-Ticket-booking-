/**
 * Password hashing abstraction (SOLID: services depend on the interface, not on bcrypt).
 */
import { compare, hash } from 'bcryptjs';
import { env } from '../config/env';

export interface PasswordHasher {
  hash(plain: string): Promise<string>;
  compare(plain: string, passwordHash: string): Promise<boolean>;
}

export class BcryptPasswordHasher implements PasswordHasher {
  hash(plain: string): Promise<string> {
    return hash(plain, env.BCRYPT_ROUNDS);
  }

  compare(plain: string, passwordHash: string): Promise<boolean> {
    return compare(plain, passwordHash);
  }
}

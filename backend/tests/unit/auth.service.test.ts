/**
 * Unit tests — AuthService business rules (RED -> GREEN per rule).
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { AuthService } from '../../src/services/auth.service';
import { UnauthorizedError, ConflictError } from '../../src/domain/errors';
import {
  FakePasswordHasher,
  FakeTokenIssuer,
  InMemoryUserRepository
} from '../fakes/in-memory-repos';

let users: InMemoryUserRepository;
let hasher: FakePasswordHasher;
let tokens: FakeTokenIssuer;
let service: AuthService;

beforeEach(() => {
  users = new InMemoryUserRepository();
  hasher = new FakePasswordHasher();
  tokens = new FakeTokenIssuer();
  service = new AuthService(users, hasher, tokens);
});

describe('AuthService.register', () => {
  it('creates a USER account with a hashed password and returns a token', async () => {
    const result = await service.register({
      name: 'Ada Lovelace',
      email: 'ada@test.dev',
      password: 'Passw0rd!123'
    });

    expect(result.user).toMatchObject({ name: 'Ada Lovelace', email: 'ada@test.dev', role: 'USER' });
    expect(result.token).toBe(`token:${result.user.id}:USER`);
    expect(result.user).not.toHaveProperty('passwordHash');

    const stored = await users.findByEmail('ada@test.dev');
    expect(stored?.passwordHash).toBe('hashed:Passw0rd!123');
  });

  it('normalizes the email to lowercase and trims the name', async () => {
    const result = await service.register({
      name: '  Ada Lovelace  ',
      email: '  Ada@Test.DEV ',
      password: 'Passw0rd!123'
    });
    expect(result.user.email).toBe('ada@test.dev');
    expect(result.user.name).toBe('Ada Lovelace');
  });

  it('rejects a duplicate email with EMAIL_ALREADY_EXISTS', async () => {
    await service.register({ name: 'First', email: 'dupe@test.dev', password: 'Passw0rd!123' });
    await expect(
      service.register({ name: 'Second', email: 'dupe@test.dev', password: 'OtherPass1' })
    ).rejects.toMatchObject({ code: 'EMAIL_ALREADY_EXISTS', statusCode: 409 });
    expect((await users.findByEmail('dupe@test.dev'))?.name).toBe('First');
  });
});

describe('AuthService.login', () => {
  beforeEach(async () => {
    await service.register({ name: 'Ada', email: 'ada@test.dev', password: 'Passw0rd!123' });
  });

  it('returns the user and a token for valid credentials', async () => {
    const result = await service.login({ email: 'ada@test.dev', password: 'Passw0rd!123' });
    expect(result.user.email).toBe('ada@test.dev');
    expect(result.token).toBe(`token:${result.user.id}:USER`);
  });

  it('accepts the email in any casing', async () => {
    const result = await service.login({ email: 'ADA@Test.Dev', password: 'Passw0rd!123' });
    expect(result.user.email).toBe('ada@test.dev');
  });

  it('rejects a wrong password with INVALID_CREDENTIALS', async () => {
    await expect(
      service.login({ email: 'ada@test.dev', password: 'WrongPass1' })
    ).rejects.toMatchObject({ code: 'UNAUTHORIZED', statusCode: 401 });
  });

  it('gives the same error for an unknown email (no user enumeration)', async () => {
    const unknown = service.login({ email: 'nobody@test.dev', password: 'WrongPass1' });
    const wrongPassword = service.login({ email: 'ada@test.dev', password: 'WrongPass1' });
    await expect(unknown).rejects.toBeInstanceOf(UnauthorizedError);
    await expect(wrongPassword).rejects.toBeInstanceOf(UnauthorizedError);
    await expect(unknown).rejects.toMatchObject({ message: 'Invalid email or password' });
    await expect(wrongPassword).rejects.toMatchObject({ message: 'Invalid email or password' });
  });
});

describe('AuthService — error instances', () => {
  it('throws ConflictError (409) for duplicates', async () => {
    await service.register({ name: 'A', email: 'x@test.dev', password: 'Passw0rd!123' });
    await expect(
      service.register({ name: 'B', email: 'x@test.dev', password: 'Passw0rd!456' })
    ).rejects.toBeInstanceOf(ConflictError);
  });
});

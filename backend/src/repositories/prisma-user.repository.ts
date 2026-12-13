/**
 * Prisma implementation of the UserRepository port.
 * Maps DB rows to the domain model and strips the password hash from returned users.
 */
import type { User as DbUser } from '@prisma/client';
import { prisma } from '../lib/prisma';
import type { User, UserRole, UserRepository } from '../domain/ports';

function toDomain(row: DbUser): User {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    passwordHash: row.passwordHash,
    role: row.role as UserRole,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt
  };
}

export class PrismaUserRepository implements UserRepository {
  findByEmail(email: string): Promise<User | null> {
    return prisma.user.findUnique({ where: { email } }).then((row) => (row ? toDomain(row) : null));
  }

  findById(id: string): Promise<User | null> {
    return prisma.user.findUnique({ where: { id } }).then((row) => (row ? toDomain(row) : null));
  }

  create(data: { name: string; email: string; passwordHash: string; role: UserRole }): Promise<User> {
    return prisma.user.create({ data }).then(toDomain);
  }
}

import type { TestUserConfig } from 'vitest/config';

export type Floor = Partial<
  Record<'lines' | 'branches' | 'functions' | 'statements', number>
>;

export declare function coverage(
  packageDir: string,
  floor?: Floor,
): NonNullable<TestUserConfig['coverage']>;

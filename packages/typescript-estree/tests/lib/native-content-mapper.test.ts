import type { TSESTree } from '@typescript-eslint/types';

import fs from 'node:fs';

import { parseAndGenerateServices } from '../../src/index.js';
import { nativeBackendName } from '../test-utils/nativeBackend.js';
import { isolateNativeBackend, nativePath } from './nativeTestUtils';

isolateNativeBackend();

const fixtures = nativePath(__dirname, '../fixtures/contentMapperProject');

function totalType(runExternalCode: boolean) {
  const { ast, services } = parseAndGenerateServices(
    `
      import { count } from './component.vue';

      export const total = count;
    `,
    {
      filePath: nativePath(fixtures, 'file.ts'),
      projectService: {
        EXPERIMENTAL_backend: { runExternalCode, type: nativeBackendName },
      },
      tsconfigRootDir: fixtures,
    },
  );
  assert.isNotNull(services.program);
  const declaration = ast.body[1] as TSESTree.ExportNamedDeclaration;
  const variable = declaration.declaration as TSESTree.VariableDeclaration;

  return services.program
    .getTypeChecker()
    .typeToString(services.getTypeAtLocation(variable.declarations[0].id));
}

function programFor(fileName: string) {
  const filePath = nativePath(fixtures, fileName);
  const { services } = parseAndGenerateServices(
    fs.readFileSync(filePath, 'utf8'),
    {
      filePath,
      projectService: {
        EXPERIMENTAL_backend: {
          runExternalCode: true,
          type: nativeBackendName,
        },
      },
      tsconfigRootDir: fixtures,
    },
  );
  assert.isNotNull(services.program);

  return services.program;
}

describe('native content mappers', () => {
  it('keeps the program when a mapped file has the text that is on disk', () => {
    const program = programFor('file.ts');

    // A failed `toBe` prints the program, which throws on its unsupported members.
    expect(programFor('component.vue') === program).toBe(true);
  });

  it('resolves types from a mapped file when runExternalCode is true', () => {
    const type = totalType(true);

    expect(type).toBe('1');
  });

  it('does not resolve types from a mapped file when runExternalCode is false', () => {
    const type = totalType(false);

    expect(type).toBe('any');
  });
});

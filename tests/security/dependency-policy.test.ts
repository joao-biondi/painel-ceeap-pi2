import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const manifest = JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8')) as {
  dependencies: Record<string, string>;
  overrides?: Record<string, string>;
};

describe('security dependency policy', () => {
  it('uses the patched SheetJS distribution', () => {
    expect(manifest.dependencies.xlsx).toBe(
      'https://cdn.sheetjs.com/xlsx-0.20.3/xlsx-0.20.3.tgz',
    );
  });

  it('uses the patched jsPDF release', () => {
    expect(manifest.dependencies.jspdf).toBe('^4.2.1');
  });

  it('uses an AutoTable version compatible with jsPDF 4', () => {
    expect(manifest.dependencies['jspdf-autotable']).toBe('^5.0.9');
  });

  it('uses the audited Firebase major release', () => {
    expect(manifest.dependencies.firebase).toBe('^13.4.0');
  });

  it('pins the Firebase Node-only gRPC dependency to a patched release', () => {
    expect(manifest.overrides?.['@grpc/grpc-js']).toBe('1.14.7');
  });
});

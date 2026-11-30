import {
  APP_DESCRIPTION,
  APP_DISPLAY_NAME,
  APPLICATION_UNIVERSAL_IDENTIFIER,
} from 'src/constants/universal-identifiers';
import { slugify } from 'src/datacircle/client';
import { describe, expect, it } from 'vitest';

describe('application identifiers', () => {
  it('should expose the application metadata constants', () => {
    expect(APP_DISPLAY_NAME).toBe('Datacircle');
    expect(typeof APP_DESCRIPTION).toBe('string');
    expect(APPLICATION_UNIVERSAL_IDENTIFIER).toBeTruthy();
  });
});

describe('slugify', () => {
  it('makes a name the API slug', () => {
    expect(slugify('Bright Data')).toBe('bright-data');
    expect(slugify('Société Info')).toBe('societe-info');
  });
});

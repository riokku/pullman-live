import { describe, expect, it } from 'vitest';
import { tidyName } from '../src/drive/places';

describe('passenger place names', () => {
  it('drops stray dashes and spaces from the end of a name', () => {
    expect(tidyName('Chinook Village -')).toBe('Chinook Village');
    expect(tidyName('  Holland Library – ')).toBe('Holland Library');
  });

  it('leaves ordinary names alone, abbreviations and dashes inside included', () => {
    expect(tidyName('The Learning Center, Inc.')).toBe('The Learning Center, Inc.');
    expect(tidyName('Wysup Chrysler Jeep Dodge - Pullman')).toBe('Wysup Chrysler Jeep Dodge - Pullman');
  });
});

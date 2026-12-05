import {
  focusable,
  tabbable,
  isFocusable,
  isTabbable,
} from '../../src/index.js';
import { setupTestDocument } from './e2e.helpers';

describe('contenteditable values', () => {
  let document;
  beforeEach(() => {
    setupTestDocument((doc) => {
      document = doc;
    });
  });

  [
    ['', true],
    ['true', true],
    ['TRUE', true],
    ['plaintext-only', true],
    ['PLAINTEXT-ONLY', true],
    ['bogus', false],
    ['inherit', false],
    ['0', false],
    ['false', false],
  ].forEach(([value, expected]) => {
    it(`matches native focus for contenteditable="${value}"`, () => {
      const reset = document.createElement('button');
      const container = document.createElement('div');
      const element = document.createElement('div');
      element.setAttribute('contenteditable', value);
      element.textContent = 'Text';
      container.appendChild(element);
      document.body.append(reset, container);
      reset.focus();
      element.focus();
      expect(document.activeElement === element).to.eql(expected);
      expect(isFocusable(element)).to.eql(expected);
      expect(isTabbable(element)).to.eql(expected);
      expect(focusable(container)).to.eql(expected ? [element] : []);
      expect(tabbable(container)).to.eql(expected ? [element] : []);

      element.tabIndex = 0;
      element.focus();
      expect(document.activeElement).to.eql(element);
      expect(focusable(container)).to.eql([element]);
      expect(tabbable(container)).to.eql([element]);
    });
  });
});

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
    ['false', false],
    ['FALSE', false],
    ['bogus', false],
    ['inherit', false],
    ['0', false],
    ['true ', false],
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

      // an explicit tabindex still makes it focusable and tabbable
      element.tabIndex = 0;
      element.focus();
      expect(document.activeElement).to.eql(element);
      expect(focusable(container)).to.eql([element]);
      expect(tabbable(container)).to.eql([element]);
    });
  });

  it('matches native focus for an invalid value inside an editing host', () => {
    const reset = document.createElement('button');
    const container = document.createElement('div');
    container.innerHTML =
      '<div id="host" contenteditable="true"><span id="child" contenteditable="inherit">Text</span></div>';
    document.body.append(reset, container);

    const host = container.querySelector('#host');
    const child = container.querySelector('#child');

    reset.focus();
    child.focus();
    expect(document.activeElement === child).to.eql(false);
    expect(isFocusable(child)).to.eql(false);
    expect(focusable(container)).to.eql([host]);
    expect(tabbable(container)).to.eql([host]);
  });
});

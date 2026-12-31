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

  it('matches native focus for nested editable elements', () => {
    const container = document.createElement('div');
    container.innerHTML =
      '<div contenteditable="true"><div contenteditable="true">Text</div></div>';
    document.body.append(container);
    const host = container.firstElementChild;
    const child = host.firstElementChild;

    host.focus();
    expect(document.activeElement).to.eql(host);
    child.focus();
    expect(document.activeElement === child).to.eql(false);
    expect(isFocusable(child)).to.eql(false);
    expect(isTabbable(child)).to.eql(false);
    expect(focusable(container)).to.eql([host]);
    expect(tabbable(container)).to.eql([host]);

    child.tabIndex = 0;
    child.focus();
    expect(document.activeElement).to.eql(child);
    expect(tabbable(container)).to.eql([host, child]);
  });

  it('keeps independent focus targets inside an editor', () => {
    const container = document.createElement('div');
    container.innerHTML =
      '<div contenteditable>Text' +
      '<button contenteditable>Save</button>' +
      '<div contenteditable style="height:16px; overflow:auto"><div style="height:80px">Text</div></div>' +
      '<div contenteditable="false"><div contenteditable>Note</div></div></div>';
    document.body.append(container);
    const host = container.firstElementChild;
    const [button, scroller, boundary] = host.children;
    const editor = boundary.firstElementChild;

    expect(tabbable(container)).to.eql([host, button, scroller, editor]);
    expect(focusable(container)).to.eql([host, button, scroller, editor]);

    scroller.style.overflow = 'hidden';
    expect(isTabbable(scroller)).to.eql(false);
    expect(isFocusable(scroller)).to.eql(false);
  });

  it('preserves an editor in a form with named controls', () => {
    const container = document.createElement('div');
    container.innerHTML =
      '<form><input type="hidden" name="getAttribute">' +
      '<input type="hidden" name="isContentEditable">' +
      '<input type="hidden" name="parentElement">' +
      '<div contenteditable>Notes</div></form>';
    document.body.append(container);
    const editor = container.querySelector('div');
    expect(tabbable(container)).to.eql([editor]);
    expect(focusable(container)).to.eql([editor]);

    expect(tabbable(container, { getShadowRoot: true })).to.eql([editor]);
    // A masked parentElement must not send the visibility walk back into the form.
    let visits = 0;
    const getShadowRoot = () => {
      if (++visits > 40) {
        throw new Error('Repeated form traversal');
      }
      return false;
    };
    expect(tabbable(container, { getShadowRoot })).to.eql([editor]);
    expect(focusable(container, { getShadowRoot })).to.eql([editor]);

    const form = container.firstElementChild;
    form.contentEditable = 'true';
    expect(tabbable(container)).to.eql([form]);
    expect(focusable(container)).to.eql([form]);
  });

  it('follows a slotted form when a control masks nodeType', () => {
    const host = document.createElement('div');
    host.innerHTML =
      '<form tabindex="0"><input type="hidden" name="nodeType"></form>';
    const form = host.firstElementChild;
    const root = host.attachShadow({ mode: 'open' });
    root.innerHTML = '<details><summary>More</summary><slot></slot></details>';
    document.body.append(host);
    const check = (expected) => {
      for (const getShadowRoot of [false, true]) {
        const options = { displayCheck: 'none', getShadowRoot };
        expect(isTabbable(form, options)).to.eql(expected);
        expect(isFocusable(form, options)).to.eql(expected);
        expect(tabbable(host, options).includes(form)).to.eql(expected);
        expect(focusable(host, options).includes(form)).to.eql(expected);
      }
    };
    check(false);
    root.firstElementChild.open = true;
    check(true);
  });

  it('respects a detached editing boundary with named form controls', () => {
    const container = document.createElement('div');
    container.innerHTML =
      '<div contenteditable><form contenteditable="false">' +
      '<input type="hidden" name="namespaceURI">' +
      '<div contenteditable>Notes</div></form></div>';
    const host = container.firstElementChild;
    const form = host.firstElementChild;
    const editor = form.lastElementChild;

    for (const displayCheck of ['none', 'legacy-full']) {
      const options = { displayCheck };
      expect(tabbable(container, options)).to.eql([host, editor]);
      expect(focusable(container, options)).to.eql([host, editor]);
      expect(isTabbable(editor, options)).to.eql(true);
      expect(isFocusable(editor, options)).to.eql(true);
    }

    form.removeAttribute('contenteditable');
    expect(tabbable(container, { displayCheck: 'none' })).to.eql([host]);
  });

  it('uses the parent state when a nested editor moves', () => {
    const container = document.createElement('div');
    container.innerHTML =
      '<div contenteditable="plaintext-only"><span>Text</span></div><div contenteditable>Note</div>';
    document.body.append(container);
    const [host, editor] = container.children;

    expect(tabbable(container)).to.eql([host, editor]);
    host.firstElementChild.append(editor);
    expect(tabbable(container)).to.eql([host]);
    expect(isFocusable(editor)).to.eql(false);
    host.firstElementChild.contentEditable = 'false';
    editor.focus();
    expect(document.activeElement).to.eql(editor);
    expect(isFocusable(editor)).to.eql(true);
    expect(tabbable(container)).to.eql([host, editor]);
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

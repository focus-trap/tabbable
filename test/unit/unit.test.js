const fixtures = require('../fixtures/fixtures');
const {
  tabbable,
  focusable,
  isTabbable,
  isFocusable,
  getTabIndex,
} = require('../../src/index.js');

const getElementIds = function (elements) {
  return elements.map((el) => el.id);
};

const expectElementsInOrder = function (receivedIds, expectedIds) {
  expect(receivedIds).toStrictEqual(expectedIds);
};

describe('unit tests', () => {
  let options;

  beforeEach(() => {
    // NOTE: in jest, the only display check that's expected to work is 'none' because
    //  jsDom doesn't support the APIs needed to make the other modes work
    options = { displayCheck: 'none' };
  });

  describe('tabbable', () => {
    // NOTE: the attached node check only applies when displayCheck is NOT 'none'
    //  and since that's the only displayCheck we can use in JSDom, we expect to
    //  find the same nodes regardless of whether they're attached or not

    describe('basic example', () => {
      let container;

      beforeEach(() => {
        container = document.createElement('div');
        container.innerHTML = fixtures.basic;
        document.body.append(container);
      });

      it('correctly identifies tabbable elements', () => {
        const elements = tabbable(container, options);

        expectElementsInOrder(getElementIds(elements), [
          'tabindex-hrefless-anchor',
          'contenteditable-true', // JSDom doesn't appear to support contenteditable
          'contenteditable-nesting', // JSDom doesn't appear to support contenteditable
          'contenteditable-NaN-tabindex',
          'input',
          'input-readonly',
          'select',
          'select-readonly',
          'href-anchor',
          'textarea',
          'textarea-readonly',
          'button',
          'tabindex-div',
          'displaynone-textarea',
          'hiddenParentVisible-button',
          'contentVisibilityHidden-button',
          'contentVisibilityHiddenParent-button',
          'opacityZero-button',
          'opacityZeroParent-button',
          'displaycontents',
          'displaycontents-child',
          'displaycontents-child-displaynone',
          'audio-control',
          'audio-control-NaN-tabindex',
          'video-control',
          'video-control-NaN-tabindex',
        ]);
      });
    });

    it('includes links in a visible summary but not in a hidden one', () => {
      const container = document.createElement('div');
      container.innerHTML = fixtures.details;
      document.body.append(container);

      const ids = getElementIds(tabbable(container, options));
      expect(ids).toContain('summary-link');
      expect(ids).not.toContain('hidden-summary-link');
    });

    it('hides links outside the summary in closed XHTML details', () => {
      const doc = new DOMParser().parseFromString(
        '<details xmlns="http://www.w3.org/1999/xhtml"><summary>Title</summary><a href="#help">Help</a></details>',
        'application/xhtml+xml'
      );
      const details = doc.documentElement;
      const link = details.querySelector('a');

      expect(tabbable(details, options)).not.toContain(link);
      expect(focusable(details, options)).not.toContain(link);
      expect(isTabbable(link, options)).toBe(false);
      expect(isFocusable(link, options)).toBe(false);
      details.open = true;
      expect(tabbable(details, options)).toContain(link);
      expect(focusable(details, options)).toContain(link);
      expect(isTabbable(link, options)).toBe(true);
      expect(isFocusable(link, options)).toBe(true);
    });

    it('does not treat a detached link as a shadow root', () => {
      const link = document.createElement('a');
      link.href = 'https://example.com';
      expect(isTabbable(link, { ...options, getShadowRoot: true })).toBe(true);
    });

    it('checks closed details outside a summary link’s shadow root', () => {
      const outer = document.createElement('details');
      const host = document.createElement('div');
      outer.append(host);
      document.body.append(outer);
      const root = host.attachShadow({ mode: 'open' });
      root.innerHTML =
        '<details><summary><a href="#help">Help</a></summary></details>';
      const link = root.querySelector('a');
      const opts = { ...options, getShadowRoot: true };

      expect(tabbable(outer, opts)).not.toContain(link);
      expect(focusable(outer, opts)).not.toContain(link);
      // Checking a node directly doesn't require enabling shadow DOM traversal.
      expect(isTabbable(link, options)).toBe(false);
      expect(isFocusable(link, options)).toBe(false);
      outer.open = true;
      expect(tabbable(outer, opts)).toContain(link);
      expect(focusable(outer, opts)).toContain(link);
      expect(isTabbable(link, options)).toBe(true);
      expect(isFocusable(link, options)).toBe(true);
    });

    describe('inert example', () => {
      let container;

      beforeEach(() => {
        container = document.createElement('div');
        container.innerHTML = fixtures.inert;
        document.body.append(container);
      });

      it('correctly identifies tabbable elements', () => {
        const elements = tabbable(container, options);

        expectElementsInOrder(getElementIds(elements), []);
      });
    });
  });

  describe('focusable', () => {
    // NOTE: the attached node check only applies when displayCheck is NOT 'none'
    //  and since that's the only displayCheck we can use in JSDom, we expect to
    //  find the same nodes regardless of whether they're attached or not

    describe('basic example', () => {
      let container;

      beforeEach(() => {
        container = document.createElement('div');
        container.innerHTML = fixtures.basic;
        document.body.append(container);
      });

      it('correctly identifies focusable elements', () => {
        const elements = focusable(container, options);

        expectElementsInOrder(getElementIds(elements), [
          'contenteditable-true',
          'contenteditable-nesting',
          'contenteditable-negative-tabindex',
          'contenteditable-NaN-tabindex',
          'input',
          'input-readonly',
          'select',
          'select-readonly',
          'href-anchor',
          'tabindex-hrefless-anchor',
          'textarea',
          'textarea-readonly',
          'button',
          'tabindex-div',
          'negative-select',
          'displaynone-textarea',
          'hiddenParentVisible-button',
          'contentVisibilityHidden-button',
          'contentVisibilityHiddenParent-button',
          'opacityZero-button',
          'opacityZeroParent-button',
          'displaycontents',
          'displaycontents-child',
          'displaycontents-child-displaynone',
          'audio-control',
          'audio-control-NaN-tabindex',
          'video-control',
          'video-control-NaN-tabindex',
        ]);
      });
    });

    describe('inert example', () => {
      let container;

      beforeEach(() => {
        container = document.createElement('div');
        container.innerHTML = fixtures.inert;
        document.body.append(container);
      });

      it('correctly identifies focusable elements', () => {
        const elements = focusable(container, options);

        expectElementsInOrder(getElementIds(elements), []);
      });
    });

    describe('displayCheck option', () => {
      it('falls back to full option if full-native is specified but Element#checkVisibility is unsupported', () => {
        // This test is here as an alternative to testing the fallback in e2e
        // tests. Cypress only supports Chrome or Firefox < 105 (versions
        // without checkVisibility) in their Node 16 docker image
        const container = document.createElement('div');
        const button = document.createElement('button');
        button.innerText = 'foo';
        container.appendChild(button);
        document.body.append(container);

        if (typeof container.checkVisibility !== 'undefined') {
          // a tacit assumption in this test is that checkVisibility() is unsupported in JSDOM
          throw new Error(
            'checkVisibility seems to be supported in this version of JSDOM, making the test invalid. Consider changing to an end-to-end test with sufficiently old browsers.'
          );
        }

        // we use getComputedStyle() as a proxy for manual display checks being made
        const getComputedStyleSpy = jest.spyOn(window, 'getComputedStyle');

        focusable(container, { displayCheck: 'full-native' });

        expect(getComputedStyleSpy).toHaveBeenCalledTimes(1);
        expect(getComputedStyleSpy).toHaveBeenNthCalledWith(1, button);
      });
    });
  });

  describe('getTabIndex', () => {
    it.each(['plaintext-only', 'PLAINTEXT-ONLY', 'TRUE'])(
      'recognizes contenteditable=%s without an explicit tab index',
      (value) => {
        const editable = document.createElement('div');
        editable.setAttribute('contenteditable', value);
        expect(getTabIndex(editable)).toBe(0);
        expect(
          tabbable(editable, { ...options, includeContainer: true })
        ).toEqual([editable]);
        editable.tabIndex = -1;
        expect(getTabIndex(editable)).toBe(-1);
      }
    );

    describe('tabindex example', () => {
      let container;

      beforeEach(() => {
        container = document.createElement('div');
        container.innerHTML = fixtures.tabindex;
        document.body.append(container);
      });

      it('correctly identifies tab index of elements', () => {
        const results = Array.from(container.children).map((child) => [
          child.id,
          getTabIndex(child),
        ]);

        expect(results).toEqual([
          ['anchor-tabindex-none', 0],
          ['btn-tabindex-1', 1],
          ['contenteditable-tabindex-none', 0],
          ['contenteditable-tabindex-neg', -1],
          ['audio-control-tabindex-none', 0],
          ['audio-nocontrol-tabindex-none', 0],
          ['audio-control-tabindex-invalid', 0],
          ['audio-control-tabindex-2', 2],
          ['video-control-tabindex-none', 0],
          ['video-nocontrol-tabindex-none', 0],
          ['video-control-tabindex-invalid', 0],
          ['video-control-tabindex-3', 3],
          ['details-tabindex-none', 0],
          ['details-tabindex-neg', -1],
        ]);
      });
    });
  });

  describe('inert shadow hosts', () => {
    let container;

    // creates a shadow host inside `parent` with a button in its (open) shadow tree
    const createHost = function (parent) {
      const host = document.createElement('div');
      host.attachShadow({ mode: 'open' }).innerHTML = '<button>inside</button>';
      parent.appendChild(host);
      return { host, button: host.shadowRoot.querySelector('button') };
    };

    beforeEach(() => {
      options = { ...options, getShadowRoot: true };
      container = document.createElement('div');
      document.body.append(container);
    });

    afterEach(() => {
      container.remove();
    });

    // `inert` is a boolean attribute so any value, even 'false', makes the host inert
    describe.each(['', 'true', 'false', 'inert', '1'])(
      'inert="%s"',
      (value) => {
        it('excludes the shadow tree of an inert host', () => {
          const { host, button } = createHost(container);
          host.setAttribute('inert', value);

          expect(tabbable(container, options)).toEqual([]);
          expect(focusable(container, options)).toEqual([]);
          expect(isTabbable(button, options)).toBe(false);
          expect(isFocusable(button, options)).toBe(false);

          host.removeAttribute('inert');

          expect(tabbable(container, options)).toEqual([button]);
          expect(focusable(container, options)).toEqual([button]);
          expect(isTabbable(button, options)).toBe(true);
          expect(isFocusable(button, options)).toBe(true);
        });

        it('excludes the shadow tree of a host with an inert ancestor', () => {
          const wrapper = document.createElement('div');
          wrapper.setAttribute('inert', value);
          container.appendChild(wrapper);
          const { button } = createHost(wrapper);

          expect(tabbable(container, options)).toEqual([]);
          expect(focusable(container, options)).toEqual([]);
          expect(isTabbable(button, options)).toBe(false);
          expect(isFocusable(button, options)).toBe(false);
        });

        it('excludes the shadow tree of a host nested in an inert host', () => {
          const { host: outerHost } = createHost(container);
          const { button } = createHost(outerHost.shadowRoot);
          outerHost.setAttribute('inert', value);

          expect(tabbable(container, options)).toEqual([]);
          expect(focusable(container, options)).toEqual([]);
          expect(isTabbable(button, options)).toBe(false);
          expect(isFocusable(button, options)).toBe(false);
        });

        it('excludes the shadow tree of an inert host nested in a shadow tree', () => {
          const { host: outerHost, button: outerButton } =
            createHost(container);
          const { host: innerHost, button } = createHost(outerHost.shadowRoot);
          innerHost.setAttribute('inert', value);

          expect(tabbable(container, options)).toEqual([outerButton]);
          expect(focusable(container, options)).toEqual([outerButton]);
          expect(isTabbable(button, options)).toBe(false);
          expect(isFocusable(button, options)).toBe(false);
        });
        it.each(['slot', 'slot container'])(
          'excludes content slotted into an inert %s',
          (target) => {
            const host = document.createElement('div');
            host.attachShadow({ mode: 'open' }).innerHTML =
              '<div><slot></slot></div>';
            host.innerHTML = '<button>slotted</button>';
            container.appendChild(host);
            const button = host.querySelector('button');
            const slot = host.shadowRoot.querySelector('slot');
            const inertElement = target === 'slot' ? slot : slot.parentElement;
            inertElement.setAttribute('inert', value);

            expect(tabbable(container, options)).toEqual([]);
            expect(focusable(container, options)).toEqual([]);
            expect(isTabbable(button, options)).toBe(false);
            expect(isFocusable(button, options)).toBe(false);

            inertElement.removeAttribute('inert');

            expect(tabbable(container, options)).toEqual([button]);
            expect(focusable(container, options)).toEqual([button]);
            expect(isTabbable(button, options)).toBe(true);
            expect(isFocusable(button, options)).toBe(true);
          }
        );

        // NOTE: JSDom doesn't support `showModal()` so the modal case is covered by E2E tests
        it('excludes content of a non-modal dialog inside an inert host', () => {
          const { host } = createHost(container);
          host.shadowRoot.innerHTML =
            '<dialog open><button>in</button></dialog>';
          host.setAttribute('inert', value);
          const button = host.shadowRoot.querySelector('button');

          expect(isTabbable(button, options)).toBe(false);
          expect(isFocusable(button, options)).toBe(false);
        });
      }
    );
  });
});

describe('contenteditable values', () => {
  const options = { displayCheck: 'none' };

  describe.each(['', 'true', 'TRUE', 'plaintext-only', 'PLAINTEXT-ONLY'])(
    'valid contenteditable="%s"',
    (value) => {
      it('makes a div focusable and tabbable', () => {
        const container = document.createElement('div');
        const element = document.createElement('div');
        element.setAttribute('contenteditable', value);
        container.appendChild(element);
        document.body.appendChild(container);

        expect(isFocusable(element, options)).toBe(true);
        expect(isTabbable(element, options)).toBe(true);
        expect(getTabIndex(element)).toBe(0);
        expect(focusable(container, options)).toEqual([element]);
        expect(tabbable(container, options)).toEqual([element]);

        container.remove();
      });
    }
  );

  describe.each(['false', 'FALSE', 'bogus', 'inherit', '0', 'true '])(
    'non-editable contenteditable="%s"',
    (value) => {
      it('does not make a div focusable', () => {
        const container = document.createElement('div');
        const element = document.createElement('div');
        element.setAttribute('contenteditable', value);
        container.appendChild(element);
        document.body.appendChild(container);

        expect(isFocusable(element, options)).toBe(false);
        expect(isTabbable(element, options)).toBe(false);
        expect(getTabIndex(element)).toBe(-1);
        expect(focusable(container, options)).toEqual([]);
        expect(tabbable(container, options)).toEqual([]);

        // an explicit tabindex still makes it a candidate
        element.tabIndex = -1;
        expect(isFocusable(element, options)).toBe(true);
        expect(isTabbable(element, options)).toBe(false);
        element.tabIndex = 0;
        expect(focusable(container, options)).toEqual([element]);
        expect(tabbable(container, options)).toEqual([element]);

        container.remove();
      });
    }
  );

  it('does not add a nested editable element to the tab order by default', () => {
    const container = document.createElement('div');
    container.innerHTML =
      '<div contenteditable><div contenteditable="inherit"><span contenteditable="TRUE">Text</span></div></div>';
    const host = container.firstElementChild;
    const child = container.querySelector('span');

    expect(tabbable(container, options)).toEqual([host]);
    expect(focusable(container, options)).toEqual([host]);
    expect(isTabbable(child, options)).toBe(false);
    expect(isFocusable(child, options)).toBe(false);
    expect(getTabIndex(child)).toBe(-1);

    child.tabIndex = -1;
    expect(isFocusable(child, options)).toBe(true);
    expect(isTabbable(child, options)).toBe(false);
    child.tabIndex = 0;
    expect(tabbable(container, options)).toEqual([host, child]);

    child.removeAttribute('tabindex');
    child.parentElement.setAttribute('contenteditable', 'FALSE');
    expect(focusable(container, options)).toEqual([host, child]);
    expect(tabbable(container, options)).toEqual([host, child]);
  });

  it('follows a slotted form when a control masks nodeType', () => {
    const host = document.createElement('div');
    host.innerHTML =
      '<form tabindex="0"><input type="hidden" name="nodeType"></form>';
    const form = host.firstElementChild;
    const root = host.attachShadow({ mode: 'open' });
    root.innerHTML = '<details><summary>More</summary><slot></slot></details>';
    // jsdom does not expose named controls as form properties.
    Object.defineProperty(form, 'nodeType', { value: form.firstElementChild });
    expect(isTabbable(form, options)).toBe(false);
    expect(isFocusable(form, options)).toBe(false);
    root.firstElementChild.open = true;
    expect(isTabbable(form, options)).toBe(true);
    expect(isFocusable(form, options)).toBe(true);
  });

  it('reads the namespace of an editing boundary even if a field masks it', () => {
    const container = document.createElement('div');
    container.innerHTML =
      '<div contenteditable><form contenteditable="false">' +
      '<input type="hidden" name="namespaceURI">' +
      '<div contenteditable>Notes</div></form></div>';
    const form = container.querySelector('form');
    // jsdom does not expose named controls as form properties.
    Object.defineProperty(form, 'namespaceURI', {
      value: form.firstElementChild,
    });
    const editor = form.lastElementChild;
    expect(getTabIndex(editor)).toBe(0);
    expect(isFocusable(editor, options)).toBe(true);
    expect(isTabbable(editor, options)).toBe(true);
  });

  it('does not inherit editable attributes from SVG ancestors', () => {
    const container = document.createElement('div');
    container.innerHTML =
      '<svg contenteditable><foreignObject><div contenteditable>Text</div></foreignObject></svg>';
    const editor = container.querySelector('div');
    expect(getTabIndex(editor)).toBe(0);
    expect(isFocusable(editor, options)).toBe(true);
    expect(isTabbable(editor, options)).toBe(true);
  });

  it('does not include a descendant with an invalid value inside an editing host', () => {
    const container = document.createElement('div');
    container.innerHTML =
      '<div id="host" contenteditable="true"><span id="child" contenteditable="inherit">Text</span></div>';
    document.body.appendChild(container);

    const host = container.querySelector('#host');
    const child = container.querySelector('#child');
    expect(isFocusable(child, options)).toBe(false);
    expect(focusable(container, options)).toEqual([host]);
    expect(tabbable(container, options)).toEqual([host]);

    container.remove();
  });
});

describe('radio groups', () => {
  const options = { displayCheck: 'none' };
  let container;

  beforeEach(() => {
    container = document.createElement('div');
    document.body.append(container);
  });

  afterEach(() => {
    container.remove();
  });

  // NOTE: in JSDom, `form.elements` is always the collection so the case of a control named
  //  "elements" is covered by E2E tests
  it.each([
    [
      'the checked radio is outside of the form element',
      `<form id="form1"><input type="radio" name="group" id="a" /></form>
      <input type="radio" name="group" form="form1" id="b" checked />`,
      ['b'],
    ],
    [
      'the checked radio is in the form element and the unchecked one is outside of it',
      `<form id="form1"><input type="radio" name="group" id="a" checked /></form>
      <input type="radio" name="group" form="form1" id="b" />`,
      ['a'],
    ],
    [
      'there is no form and the name has special characters',
      `<input type="radio" name="&quot;group&quot;[1]\\" id="a" />
      <input type="radio" name="&quot;group&quot;[1]\\" id="b" checked />`,
      ['b'],
    ],
    [
      'the radios have different form owners',
      `<form id="form1"></form>
      <form id="form2"></form>
      <input type="radio" name="group" form="form1" id="a" checked />
      <input type="radio" name="group" form="form2" id="b" checked />
      <input type="radio" name="group" form="form2" id="c" />
      <input type="radio" name="group" id="d" />`,
      ['a', 'b', 'd'],
    ],
    [
      'a radio is in a form element and belongs to another form',
      `<form id="form1"><input type="radio" name="group" form="form2" id="a" /></form>
      <form id="form2"><input type="radio" name="group" id="b" checked /></form>`,
      ['b'],
    ],
    [
      'the names only differ in case',
      `<input type="radio" name="group" id="a" />
      <input type="radio" name="Group" id="b" checked />`,
      ['a', 'b'],
    ],
    [
      'the radios have no name',
      `<input type="radio" id="a" checked />
      <input type="radio" id="b" />`,
      ['a', 'b'],
    ],
    [
      'only a checkbox and a radio of another group are checked',
      `<form>
        <input type="checkbox" name="group" id="a" checked />
        <input type="radio" name="other" id="b" checked />
        <input type="radio" name="group" id="c" />
        <input type="radio" name="group" id="d" />
      </form>`,
      ['a', 'b', 'c', 'd'],
    ],
    [
      'the id of a text input is the name of the group',
      `<form>
        <input type="text" id="group" />
        <input type="radio" name="group" id="a" checked />
        <input type="radio" name="group" id="b" />
      </form>`,
      ['group', 'a'],
    ],
    [
      'the id of a checked radio in another group is the name of the group',
      `<form>
        <input type="radio" name="other" id="group" checked />
        <input type="radio" name="group" id="a" />
        <input type="radio" name="group" id="b" />
      </form>`,
      ['group', 'a', 'b'],
    ],
  ])('identifies tabbable elements when %s', (_, html, expectedIds) => {
    container.innerHTML = html;

    expectElementsInOrder(
      getElementIds(tabbable(container, options)),
      expectedIds
    );
  });

  it('identifies tabbable elements when another radio gets checked later', () => {
    container.innerHTML = `<form>
        <input type="radio" name="group" id="a" checked />
        <input type="radio" name="group" id="b" />
      </form>
      <input type="radio" name="group" id="c" checked />
      <input type="radio" name="group" id="d" />`;
    container.querySelector('#b').checked = true;
    container.querySelector('#d').checked = true;

    expectElementsInOrder(getElementIds(tabbable(container, options)), [
      'b',
      'd',
    ]);
  });
});

import {
  isTabbable,
  isFocusable,
  tabbable,
  focusable,
} from '../../src/index.js';
import {
  setupTestDocument,
  removeAllChildNodes,
  setupFixture,
  getFixtures,
  getIdsFromElementsArray,
} from './e2e.helpers';

describe('web-components', () => {
  let window, document, fixtures;
  before(() => {
    setupTestDocument((doc) => {
      document = doc;
    });
    cy.window().then((win) => {
      window = win;
    });
    getFixtures((f) => {
      fixtures = f;
    });
  });

  afterEach(() => {
    removeAllChildNodes(document.body);
  });

  describe('negative-tabindex slot scopes', () => {
    ['assigned', 'wrapped', 'fallback'].forEach((content) => {
      it(`should exclude ${content} content without making it unfocusable`, () => {
        setupTestDocument((activeDocument) => {
          const container = activeDocument.createElement('div');
          container.innerHTML =
            '<input id="before"><div id="host"></div><input id="after">';
          activeDocument.body.appendChild(container);
          const host = container.querySelector('#host');
          const shadowRoot = host.attachShadow({ mode: 'open' });
          shadowRoot.innerHTML = '<slot tabindex="-1"></slot>';
          const slot = shadowRoot.querySelector('slot');
          const inputHTML = '<input id="inside">';
          if (content === 'fallback') {
            slot.innerHTML = inputHTML;
          } else {
            host.innerHTML =
              content === 'wrapped' ? `<div>${inputHTML}</div>` : inputHTML;
          }
          const inside = (
            content === 'fallback' ? shadowRoot : host
          ).querySelector('#inside');

          [true, () => false].forEach((getShadowRoot) => {
            const options = { getShadowRoot };
            expect(
              getIdsFromElementsArray(tabbable(container, options)),
              'tabbable'
            ).to.eql(['before', 'after']);
            expect(
              getIdsFromElementsArray(focusable(container, options)),
              'focusable'
            ).to.eql(['before', 'inside', 'after']);
          });

          inside.focus();
          expect(
            inside.getRootNode().activeElement,
            'programmatic focus'
          ).to.equal(inside);

          slot.removeAttribute('tabindex');

          expect(
            getIdsFromElementsArray(
              tabbable(container, { getShadowRoot: true })
            ),
            'tabbable after removing tabindex'
          ).to.eql(['before', 'inside', 'after']);
        });
      });
    });
  });

  describe('inert shadow hosts', () => {
    const options = { displayCheck: 'none', getShadowRoot: true };

    // creates a shadow host inside `parent` with a button in its (open) shadow tree
    const createHost = function (parent) {
      const host = document.createElement('div');
      host.attachShadow({ mode: 'open' }).innerHTML = '<button>inside</button>';
      parent.appendChild(host);
      return { host, button: host.shadowRoot.querySelector('button') };
    };

    // `inert` is a boolean attribute so any value, even 'false', makes the host inert
    ['', 'true', 'false', 'inert', '1'].forEach((value) => {
      describe(`inert="${value}"`, () => {
        it('should exclude the shadow tree of an inert host', () => {
          const container = document.createElement('div');
          document.body.appendChild(container);
          const { host, button } = createHost(container);
          host.setAttribute('inert', value);

          expect(host.inert, 'browser treats host as inert').to.eql(true);
          expect(tabbable(container, options), 'tabbable').to.eql([]);
          expect(focusable(container, options), 'focusable').to.eql([]);
          expect(isTabbable(button, options), 'isTabbable').to.eql(false);
          expect(isFocusable(button, options), 'isFocusable').to.eql(false);

          host.removeAttribute('inert');

          expect(tabbable(container, options), 'tabbable (active)').to.eql([
            button,
          ]);
          expect(focusable(container, options), 'focusable (active)').to.eql([
            button,
          ]);
          expect(isTabbable(button, options), 'isTabbable (active)').to.eql(
            true
          );
          expect(isFocusable(button, options), 'isFocusable (active)').to.eql(
            true
          );
        });

        it('should exclude the shadow tree of a host nested in an inert host', () => {
          const container = document.createElement('div');
          document.body.appendChild(container);
          const { host: outerHost } = createHost(container);
          const { button } = createHost(outerHost.shadowRoot);
          outerHost.setAttribute('inert', value);

          expect(tabbable(container, options), 'tabbable').to.eql([]);
          expect(focusable(container, options), 'focusable').to.eql([]);
          expect(isTabbable(button, options), 'isTabbable').to.eql(false);
          expect(isFocusable(button, options), 'isFocusable').to.eql(false);
        });
        ['slot', 'slot container'].forEach((target) => {
          it(`should exclude content slotted into an inert ${target}`, () => {
            const container = document.createElement('div');
            document.body.appendChild(container);
            const host = document.createElement('div');
            host.attachShadow({ mode: 'open' }).innerHTML =
              '<div><slot></slot></div>';
            host.innerHTML = '<button>slotted</button>';
            container.appendChild(host);
            const button = host.querySelector('button');
            const slot = host.shadowRoot.querySelector('slot');
            const inertElement = target === 'slot' ? slot : slot.parentElement;
            inertElement.setAttribute('inert', value);

            expect(tabbable(container, options), 'tabbable').to.eql([]);
            expect(focusable(container, options), 'focusable').to.eql([]);
            expect(isTabbable(button, options), 'isTabbable').to.eql(false);
            expect(isFocusable(button, options), 'isFocusable').to.eql(false);

            inertElement.removeAttribute('inert');

            expect(isTabbable(button, options), 'isTabbable (active)').to.eql(
              true
            );
            expect(isFocusable(button, options), 'isFocusable (active)').to.eql(
              true
            );
          });
        });

        const runModalDialogTest = function (activeDocument) {
          const host = activeDocument.createElement('div');
          host.attachShadow({ mode: 'open' });
          activeDocument.body.appendChild(host);
          host.shadowRoot.innerHTML =
            '<dialog><button id="active">active</button><div inert><button id="inert">inert</button></div></dialog>';
          host.setAttribute('inert', value);
          const dialog = host.shadowRoot.querySelector('dialog');
          const activeButton = host.shadowRoot.querySelector('#active');
          const inertButton = host.shadowRoot.querySelector('#inert');

          dialog.showModal();

          expect(isTabbable(activeButton, options), 'isTabbable').to.eql(true);
          expect(isFocusable(activeButton, options), 'isFocusable').to.eql(
            true
          );
          expect(
            isTabbable(inertButton, options),
            'isTabbable (inert in dialog)'
          ).to.eql(false);
          expect(
            isFocusable(inertButton, options),
            'isFocusable (inert in dialog)'
          ).to.eql(false);

          dialog.close();
          dialog.show(); // non-modal

          expect(
            isTabbable(activeButton, options),
            'isTabbable (non-modal)'
          ).to.eql(false);
          expect(
            isFocusable(activeButton, options),
            'isFocusable (non-modal)'
          ).to.eql(false);

          dialog.close();
          dialog.setAttribute('inert', '');
          dialog.showModal();

          expect(
            isTabbable(activeButton, options),
            'isTabbable (inert dialog)'
          ).to.eql(false);
          expect(
            isFocusable(activeButton, options),
            'isFocusable (inert dialog)'
          ).to.eql(false);

          dialog.close();
          activeDocument.body.removeChild(host);
        };

        // a modal dialog escapes the inertness of its ancestors, but not its own, nor the
        //  inertness of elements inside it
        it('should not exclude content of a modal dialog inside an inert host', () => {
          // NOTE: `showModal()` requires a fully active document, which the shared `document`
          //  set in `before()` no longer is once Cypress has isolated the first test, so this
          //  test loads its own
          setupTestDocument((activeDocument) => {
            runModalDialogTest(activeDocument);
          });
        });
      });
    });
  });

  describe('isFocusable/isTabbable', () => {
    it('should separate shadow/light radio button groups', () => {
      const { container } = setupFixture(fixtures.shadowDomRadio, { window });
      const shadowRoot = container.querySelector('#webComp').shadowRoot;
      const shadowRadio1 = shadowRoot.querySelector('#shadow-radio1');
      const shadowRadio2 = shadowRoot.querySelector('#shadow-radio2');
      const lightRadio1 = container.querySelector('#light-radio1');
      const radio2Slotted = container.querySelector('#light-radio2-slotted');
      const lightRadio3 = container.querySelector('#light-radio3');

      // always focusable
      expect(isFocusable(shadowRadio1), '(focusable) checked in shadow').to.eql(
        true
      );
      expect(
        isFocusable(shadowRadio2),
        '(focusable) not checked in shadow'
      ).to.eql(true);
      expect(isFocusable(lightRadio1), '(focusable) checked in light').to.eql(
        true
      );
      expect(
        isFocusable(radio2Slotted),
        '(focusable) not checked slotted'
      ).to.eql(true);
      expect(
        isFocusable(lightRadio3),
        '(focusable) not checked in light'
      ).to.eql(true);

      // only the first checked is tabbable
      expect(isTabbable(shadowRadio1), '(tabbable) checked in shadow').to.eql(
        true
      );
      expect(
        isTabbable(shadowRadio2),
        '(tabbable) not checked in shadow'
      ).to.eql(false);
      expect(isTabbable(lightRadio1), '(tabbable) checked in light').to.eql(
        true
      );
      expect(
        isTabbable(radio2Slotted),
        '(tabbable) not checked slotted'
      ).to.eql(false);
      expect(isTabbable(lightRadio3), '(tabbable) not checked in light').to.eql(
        false
      );
    });

    it('should not match elements in shadow root with a "display=none" ancestor', () => {
      const { container } = setupFixture(fixtures.shadowDomDisplay, {
        window,
        caseId: 'light-display-none',
      });
      const shadowRoot = container.querySelector('test-shadow').shadowRoot;
      const shadowInput = shadowRoot.querySelector('#shadow-input');
      const lightInputSlotted = container.querySelector('#light-input-slotted');

      // focusable
      expect(isFocusable(shadowInput), '(focusable) non display shadow').to.eql(
        false
      );
      expect(
        isFocusable(lightInputSlotted),
        '(focusable) non display slotted'
      ).to.eql(false);

      // tabbable
      expect(isTabbable(shadowInput), '(tabbable) non display shadow').to.eql(
        false
      );
      expect(
        isTabbable(lightInputSlotted),
        '(tabbable) non display slotted'
      ).to.eql(false);
    });

    it('should not match elements in a non display slot', () => {
      const { container } = setupFixture(fixtures.shadowDomDisplay, {
        window,
        caseId: 'slot-display-none',
      });
      const lightInputSlotted = container.querySelector('#light-input-slotted');

      expect(isFocusable(lightInputSlotted)).to.eql(false);
      expect(isTabbable(lightInputSlotted)).to.eql(false);
    });

    it('should not match elements in a closed shadow root with inner display="none" (fallback to zero-area-size)', () => {
      const { container } = setupFixture(fixtures.shadowDomDisplay, {
        window,
        caseId: 'slot-display-none-closed-shadow',
      });
      const webComp = container.querySelector('test-shadow');
      const lightDisplayNoneSlotted = container.querySelector(
        '#light-input-slotted'
      );

      // focusable
      expect(
        isFocusable(lightDisplayNoneSlotted),
        'slotted into non-displayed container so not focusable'
      ).to.eql(false);
      expect(
        isFocusable(lightDisplayNoneSlotted, {
          getShadowRoot: (node) => node === webComp,
        }),
        'fallback to zero size check for unreached shadow root but still not focusable'
      ).to.eql(false);

      // tabbable
      expect(
        isTabbable(lightDisplayNoneSlotted),
        'slotted into non-displayed container so not tabbable'
      ).to.eql(false);
      expect(
        isTabbable(lightDisplayNoneSlotted, {
          getShadowRoot: (node) => node === webComp,
        }),
        'fallback to zero size for unreached shadow root but still not tabbable'
      ).to.eql(false);
    });

    it('should not match slot elements', () => {
      const { container } = setupFixture(fixtures.shadowDomQuery, {
        window,
        caseId: 'slots-tab-index',
      });
      const shadowRoot = container.querySelector('test-shadow').shadowRoot;
      const slotWithTabIndex = shadowRoot.querySelector(
        'slot[name="slot-first"]'
      );

      expect(isFocusable(slotWithTabIndex), 'slot not focusable').to.eql(false);
      expect(isTabbable(slotWithTabIndex), 'slot not tabbable').to.eql(false);
    });

    it('should not find elements inside shadow dom that browsers will skip due to -1 tabindex on host', () => {
      const { container } = setupFixture(fixtures['shadow-dom-untabbable'], {
        window,
      });
      const shadowElement = container.querySelector('test-shadow');

      expect(isFocusable(shadowElement), 'shadow is focusable').to.eql(true);
      expect(isTabbable(shadowElement), 'shadow is not tabbable').to.eql(false);
    });

    it('should not match elements in nested shadow roots once the outer host is detached', () => {
      const doc = window.document;
      const outerHost = doc.createElement('div');
      const innerHost = doc.createElement('div');
      const button = doc.createElement('button');
      outerHost.attachShadow({ mode: 'open' }).appendChild(innerHost);
      innerHost.attachShadow({ mode: 'open' }).appendChild(button);
      doc.body.appendChild(outerHost);

      expect(isTabbable(button), 'tabbable while attached').to.eql(true);
      expect(isFocusable(button), 'focusable while attached').to.eql(true);

      outerHost.remove();

      expect(isTabbable(button), 'not tabbable once detached').to.eql(false);
      expect(isFocusable(button), 'not focusable once detached').to.eql(false);
    });
  });

  describe('tabbable/focusable', () => {
    it('excludes a summary and its link slotted into closed details', () => {
      const host = document.createElement('div');
      const root = host.attachShadow({ mode: 'open' });
      root.innerHTML =
        '<details><summary>Card</summary><slot></slot></details>';
      host.innerHTML =
        '<details><summary>Inner <a href="#help">Help</a></summary></details>';
      document.body.appendChild(host);

      const outer = root.querySelector('details');
      const visible = root.querySelector('summary');
      const inner = host.querySelector('summary');
      const link = host.querySelector('a');
      const options = { displayCheck: 'none', getShadowRoot: true };

      expect(tabbable(host, options)).to.eql([visible]);
      expect(focusable(host, options)).to.eql([visible]);
      outer.open = true;
      expect(tabbable(host, options)).to.eql([visible, inner, link]);
      expect(focusable(host, options)).to.eql([visible, inner, link]);
    });

    describe('common', () => {
      it('should not find elements inside shadow dom that browsers will skip due to -1 tabindex on host', () => {
        const expected = [];
        const { container } = setupFixture(fixtures['shadow-dom-untabbable'], {
          window,
        });
        const shadowElement = container.querySelector('test-shadow');

        let result = tabbable(shadowElement, { getShadowRoot() {} });
        expect(getIdsFromElementsArray(result), 'using `() => {}`').to.eql(
          expected
        );

        result = tabbable(shadowElement, { getShadowRoot: true });
        expect(getIdsFromElementsArray(result), 'using `true`').to.eql(
          expected
        );
      });

      it('should sort shadow and light elements separately', () => {
        const expected = [
          'light-first',
          'light-middle',
          'light-last',
          'shadow-first',
          'shadow-middle',
          'shadow-last',
        ];
        const { container } = setupFixture(fixtures.shadowDomQuery, {
          window,
          caseId: 'light-shadow-tab-index',
        });

        let result = tabbable(container, { getShadowRoot() {} });
        expect(getIdsFromElementsArray(result), 'using `() => {}`').to.eql(
          expected
        );

        result = tabbable(container, { getShadowRoot() {} });
        expect(getIdsFromElementsArray(result), 'using `true`').to.eql(
          expected
        );
      });

      it('should sort slots content by slots tabindex', () => {
        const { container } = setupFixture(fixtures.shadowDomQuery, {
          window,
          caseId: 'slots-tab-index',
        });

        let tabbableList = tabbable(container, { getShadowRoot() {} });
        let focusableList = focusable(container, { getShadowRoot() {} });

        expect(
          getIdsFromElementsArray(tabbableList),
          'tabbable, using `() => {}`'
        ).to.eql([
          'light-1',
          'shadow-1',
          'shadow-2',
          'light-2',
          'shadow-3',
          'light-3',
        ]);
        expect(
          getIdsFromElementsArray(focusableList),
          'focusable, using `() => {}`'
        ).to.eql([
          'shadow-3',
          'light-3',
          'light-2',
          'light-1',
          'shadow-2',
          'shadow-1',
        ]);

        tabbableList = tabbable(container, { getShadowRoot: true });
        focusableList = focusable(container, { getShadowRoot: true });

        expect(
          getIdsFromElementsArray(tabbableList),
          'tabbable, using `true`'
        ).to.eql([
          'light-1',
          'shadow-1',
          'shadow-2',
          'light-2',
          'shadow-3',
          'light-3',
        ]);
        expect(
          getIdsFromElementsArray(focusableList),
          'focusable, using `true`'
        ).to.eql([
          'shadow-3',
          'light-3',
          'light-2',
          'light-1',
          'shadow-2',
          'shadow-1',
        ]);
      });

      it('should insert slots nested content according to slot positions', () => {
        const expected = [
          'light-1',
          'light-2',
          'light-3',
          'shadow-between',
          'light-4',
          'light-5',
          'light-6',
        ];
        const { container } = setupFixture(fixtures.shadowDomQuery, {
          window,
          caseId: 'slots-nested-tab-index',
        });

        let result = tabbable(container, { getShadowRoot() {} });
        expect(getIdsFromElementsArray(result), 'using `() => {}`').to.eql(
          expected
        );

        result = tabbable(container, { getShadowRoot: true });
        expect(getIdsFromElementsArray(result), 'using `true`').to.eql(
          expected
        );
      });

      // (i.e. slot with tabindex should be ignored; only slotted element should be found)
      it('should not find slot with tabindex', () => {
        const expected = ['light-slotter-before'];
        const { container } = setupFixture(fixtures.shadowDomQuery, {
          window,
          caseId: 'light-shadow-with-slots',
        });
        const shadowElement = container.querySelector('test-shadow');
        const slot = shadowElement.shadowRoot.querySelector(
          'slot[name="before"]'
        );
        slot.id = 'slot-id';
        slot.tabIndex = '1';

        let result = tabbable(slot, { getShadowRoot() {} });
        expect(getIdsFromElementsArray(result), 'using `() => {}`').to.eql(
          expected
        );

        result = tabbable(slot, { getShadowRoot: true });
        expect(getIdsFromElementsArray(result), 'using `true`').to.eql(
          expected
        );
      });

      // TODO[ff-inert-support]: FF does not yet (Feb 2023) support the `inert` attribute
      it('should filter un-tabbable elements', { browser: '!firefox' }, () => {
        const expected = [
          'shadow-summary',
          'shadow-details-without-summary',
          'shadow-radio-checked',
        ];
        const { container } = setupFixture(fixtures.shadowDomQuery, {
          window,
          caseId: 'filter-conditions',
        });

        let result = tabbable(container, { getShadowRoot() {} });
        expect(getIdsFromElementsArray(result), 'using `() => {}`').to.eql(
          expected
        );

        result = tabbable(container, { getShadowRoot: true });
        expect(getIdsFromElementsArray(result), 'using `true`').to.eql(
          expected
        );
      });

      // TODO[ff-inert-support]: FF does not yet (Feb 2023) support the `inert` attribute
      it('should filter un-focusable elements', { browser: '!firefox' }, () => {
        const expected = [
          'shadow-summary',
          'shadow-details-without-summary',
          'shadow-radio-unchecked',
          'shadow-radio-checked',
          'shadow-negative-tabindex',
        ];
        const { container } = setupFixture(fixtures.shadowDomQuery, {
          window,
          caseId: 'filter-conditions',
        });

        let result = focusable(container, { getShadowRoot() {} });
        expect(getIdsFromElementsArray(result), 'using `() => {}`').to.eql(
          expected
        );

        result = focusable(container, { getShadowRoot: true });
        expect(getIdsFromElementsArray(result), 'using `true`').to.eql(
          expected
        );
      });

      // NOTE: this test shows that tabbable() and focusable() will not find
      //  query-light-input-slotted whether we give the closed shadow root to look at
      //  or not, because it's slotted into a 'display: none' container inside
      //  the close shadow dom
      it('should not match elements in a non display slot', () => {
        const expected = [];
        const { container } = setupFixture(fixtures.shadowDomQuery, {
          window,
          caseId: 'query-slot-display-none-closed-shadow',
        });

        expect(
          getIdsFromElementsArray(
            focusable(container),
            'focusable no options (shadow support disabled) should not find'
          )
        ).to.eql(expected);

        expect(
          getIdsFromElementsArray(
            focusable(container, {
              getShadowRoot(node) {
                return node.closedShadowRoot;
              },
            }),
            'focusable with options should not find because slot container is hidden'
          )
        ).to.eql(expected);

        expect(
          getIdsFromElementsArray(
            tabbable(container),
            'tabbable no options (shadow support disabled) should not find'
          )
        ).to.eql(expected);

        expect(
          getIdsFromElementsArray(
            tabbable(container, {
              getShadowRoot(node) {
                return node.closedShadowRoot;
              },
            }),
            'tabbable with options should not find because slot container is hidden'
          )
        ).to.eql(expected);
      });
    });

    [false, true].forEach((inertTest) => {
      // TODO[ff-inert-support]: FF does not yet (Feb 2023) support the `inert` attribute
      describe(
        `${inertTest ? 'inertness' : 'activeness'}`,
        { browser: inertTest ? '!firefox' : undefined },
        () => {
          it(
            `should${inertTest ? ' not' : ''} find${
              inertTest ? ' inert' : ''
            } elements inside shadow dom`,
            { browser: '!chrome' },
            () => {
              const expected = inertTest
                ? ['light-before', 'light-after']
                : ['light-before', 'shadow-input', 'light-after'];
              const { container } = setupFixture(fixtures.shadowDomQuery, {
                window,
                caseId: inertTest ? 'inert-shadow-input' : 'shadow-input',
              });

              let result = tabbable(container, { getShadowRoot() {} });
              expect(
                getIdsFromElementsArray(result),
                'using `() => {}`'
              ).to.eql(expected);

              result = tabbable(container, { getShadowRoot: true });
              expect(getIdsFromElementsArray(result), 'using `true`').to.eql(
                expected
              );
            }
          );

          it(`should${inertTest ? ' not' : ''} find${
            inertTest ? ' inert' : ''
          } tabbable host`, () => {
            const expected = inertTest
              ? ['light-before', 'light-after']
              : [
                  'light-before',
                  'tabbable-host',
                  'shadow-input',
                  'light-after',
                ];
            const { container } = setupFixture(fixtures.shadowDomQuery, {
              window,
              caseId: inertTest ? 'inert-tabbable-host' : 'tabbable-host',
            });

            let result = tabbable(container, { getShadowRoot() {} });
            expect(getIdsFromElementsArray(result), 'using `() => {}`').to.eql(
              expected
            );

            result = tabbable(container, { getShadowRoot: true });
            expect(getIdsFromElementsArray(result), 'using `true`').to.eql(
              expected
            );
          });

          // make sure we're not conflicting with valid `scope` attribute on <th> elements
          //  when we're sorting nodes in tab order (we don't test focusable() because
          //  there's no focus order)
          it(`should${inertTest ? ' not' : ''} find${
            inertTest ? ' inert' : ''
          } tabbable scoped headers`, () => {
            const expected = inertTest
              ? []
              : [
                  'header-athlete-col',
                  'header-swim-col',
                  'header-bike-col',
                  'header-run-col',
                ];
            const { container } = setupFixture(fixtures.shadowDomQuery, {
              window,
              caseId: inertTest
                ? 'table-with-inert-tabbable-scoped-headers'
                : 'table-with-tabbable-scoped-headers',
            });

            const result = tabbable(container);
            expect(getIdsFromElementsArray(result), 'tabbable').to.eql(
              expected
            );
          });

          it(`should${
            inertTest ? ' not' : ''
          } find elements inside shadow dom when directly querying the${
            inertTest ? ' inert' : ''
          } element with shadow root`, () => {
            const expected = inertTest ? [] : ['shadow-input'];
            const { container } = setupFixture(fixtures.shadowDomQuery, {
              window,
              caseId: 'shadow-input',
            });
            const shadowElement = container.querySelector('test-shadow');
            shadowElement.inert = inertTest;

            let result = tabbable(shadowElement, { getShadowRoot() {} });
            expect(getIdsFromElementsArray(result), 'using `() => {}`').to.eql(
              expected
            );

            result = tabbable(shadowElement, { getShadowRoot: true });
            expect(getIdsFromElementsArray(result), 'using `true`').to.eql(
              expected
            );
          });

          it(`should${
            inertTest ? ' not' : ''
          } find elements inside shadow dom when directly querying the${
            inertTest ? ' inert' : ''
          } element with shadow root (include container)`, () => {
            const expected = inertTest ? [] : ['shadow-host', 'shadow-input'];
            const { container } = setupFixture(fixtures.shadowDomQuery, {
              window,
              caseId: 'shadow-input',
            });
            const shadowElement = container.querySelector('test-shadow');
            shadowElement.setAttribute('id', 'shadow-host');
            shadowElement.setAttribute('tabindex', 0);
            shadowElement.inert = inertTest;

            let result = tabbable(shadowElement, {
              getShadowRoot() {},
              includeContainer: true,
            });
            expect(getIdsFromElementsArray(result), 'using `() => {}`').to.eql(
              expected
            );

            result = tabbable(shadowElement, {
              getShadowRoot: true,
              includeContainer: true,
            });
            expect(getIdsFromElementsArray(result), 'using `true`').to.eql(
              expected
            );
          });

          // NOTE: the inert attribute on a <slot> is either inherited by the slotted element,
          //  or respected by the browser as an inert ancestor (either way, the slotted element
          //  ends-up inert too)
          it(`should${
            inertTest ? ' ignore inert' : ' sort'
          } slots inside shadow dom`, () => {
            const expected = inertTest
              ? ['light-before', 'shadow-input', 'light-after']
              : [
                  'light-before',
                  'light-slotter-before',
                  'shadow-input',
                  'light-slotter-after',
                  'light-slotter-default',
                  'default-slot-input',
                  'light-after',
                ];
            const { container } = setupFixture(fixtures.shadowDomQuery, {
              window,
              caseId: inertTest
                ? 'light-shadow-with-inert-slots'
                : 'light-shadow-with-slots',
            });

            let result = tabbable(container, { getShadowRoot() {} });
            expect(getIdsFromElementsArray(result), 'using `() => {}`').to.eql(
              expected
            );

            result = tabbable(container, { getShadowRoot: true });
            expect(getIdsFromElementsArray(result), 'using `true`').to.eql(
              expected
            );
          });

          it(`should query nested shadow doms for slots${
            inertTest ? ' (inert test)' : ''
          }`, () => {
            const expected = inertTest
              ? ['shadow-outter-before', 'shadow-inner', 'shadow-outter-after']
              : [
                  'shadow-outter-before',
                  'shadow-inner',
                  'light-slotted-input',
                  'shadow-outter-after',
                ];

            const { container } = setupFixture(fixtures.shadowDomQuery, {
              window,
              caseId: inertTest
                ? 'inert-slotted-through-multiple-shadows'
                : 'slotted-through-multiple-shadows',
            });

            let result = tabbable(container, { getShadowRoot() {} });
            expect(getIdsFromElementsArray(result), 'using `() => {}`').to.eql(
              expected
            );

            result = tabbable(container, { getShadowRoot: true });
            expect(getIdsFromElementsArray(result), 'using `true`').to.eql(
              expected
            );
          });

          it(`should${inertTest ? ' not' : ''} find elements inside${
            inertTest ? ' inert' : ''
          } slot`, () => {
            const expected = inertTest ? [] : ['light-slotter-before'];
            const { container } = setupFixture(fixtures.shadowDomQuery, {
              window,
              caseId: inertTest
                ? 'light-shadow-with-inert-slots'
                : 'light-shadow-with-slots',
            });
            const shadowElement = container.querySelector('test-shadow');
            const slot = shadowElement.shadowRoot.querySelector(
              'slot[name="before"]'
            );

            let result = tabbable(slot, { getShadowRoot() {} });
            expect(getIdsFromElementsArray(result), 'using `() => {}`').to.eql(
              expected
            );

            result = tabbable(slot, { getShadowRoot: true });
            expect(getIdsFromElementsArray(result), 'using `true`').to.eql(
              expected
            );
          });

          it(`should accept shadow root in order to query closed shadows${
            inertTest ? ' (inert test)' : ''
          }`, () => {
            const { container } = setupFixture(fixtures.shadowDomQuery, {
              window,
              caseId: inertTest
                ? 'closed-inert-shadow-input'
                : 'closed-shadow-input',
            });

            const providedShadowRoot = tabbable(container, {
              getShadowRoot(node) {
                return node.closedShadowRoot;
              },
            });
            const noKnowlegeOfShadowRootFn = tabbable(container, {
              getShadowRoot(_node) {
                return false;
              },
            });
            const noKnowlegeOfShadowRootTrue = tabbable(container, {
              getShadowRoot: true,
            });
            const undisclosedShadowRoot = tabbable(container, {
              getShadowRoot(_node) {
                return true;
              },
            });

            expect(
              getIdsFromElementsArray(providedShadowRoot),
              'provided shadow root'
            ).to.eql([
              'light-before',
              ...(inertTest ? [] : ['shadow-input']),
              'light-slotted',
              'light-after',
            ]);
            expect(
              getIdsFromElementsArray(noKnowlegeOfShadowRootFn),
              'no knowledge of shadow root, using `() => false`'
            ).to.eql(['light-slotted', 'light-before', 'light-after']);
            expect(
              getIdsFromElementsArray(noKnowlegeOfShadowRootTrue),
              'no knowledge of shadow root, using `true`'
            ).to.eql(getIdsFromElementsArray(noKnowlegeOfShadowRootFn));
            expect(
              getIdsFromElementsArray(undisclosedShadowRoot),
              'undisclosed shadow root'
            ).to.eql(['light-before', 'light-slotted', 'light-after']);
          });
        }
      );
    });
  });
});

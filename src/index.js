// NOTE: separate `:not()` selectors has broader browser support than the newer
//  `:not([inert], [inert] *)` (Feb 2023)
const candidateSelectors = [
  'input:not([inert]):not([inert] *)',
  'select:not([inert]):not([inert] *)',
  'textarea:not([inert]):not([inert] *)',
  'a[href]:not([inert]):not([inert] *)',
  'area[href]:not([inert]):not([inert] *)',
  'button:not([inert]):not([inert] *)',
  '[tabindex]:not(slot):not([inert]):not([inert] *)',
  'audio[controls]:not([inert]):not([inert] *)',
  'video[controls]:not([inert]):not([inert] *)',
  // 🔺 CAREFUL: only the valid editable states make an element focusable on its own;
  //  an invalid value (e.g. 'bogus', 'inherit') means the element inherits its parent's
  //  state and isn't an editing host. Keep these in sync with `isContentEditable()`.
  '[contenteditable=""]:not([inert]):not([inert] *)',
  '[contenteditable="true" i]:not([inert]):not([inert] *)',
  '[contenteditable="plaintext-only" i]:not([inert]):not([inert] *)',
  'details>summary:first-of-type:not([inert]):not([inert] *)',
  'details:not([inert]):not([inert] *)',
];
const candidateSelector = /* #__PURE__ */ candidateSelectors.join(',');

const NoElement = typeof Element === 'undefined';

const matches = NoElement
  ? function () {}
  : Element.prototype.matches ||
    Element.prototype.msMatchesSelector ||
    Element.prototype.webkitMatchesSelector;

const getRootNode =
  !NoElement && Element.prototype.getRootNode
    ? (element) => element?.getRootNode?.()
    : (element) => element?.ownerDocument;

/**
 * Determines if a node is inert or in an inert ancestor.
 * @param {Node} [node]
 * @param {boolean} [lookUp] If true and `node` is not inert, looks up at ancestors to
 *  see if any of them are inert. If false, only `node` itself is considered.
 * @returns {boolean} True if inert itself or by way of being in an inert ancestor.
 *  False if `node` is falsy.
 */
const isInert = function (node, lookUp = true) {
  // CAREFUL: JSDom does not support inert at all, so we can't use the `HTMLElement.inert`
  //  JS API property; we have to check the attribute instead, and since it's a boolean
  //  attribute, its mere presence makes the element inert, whatever its value (even 'false')
  const inert = !!node?.hasAttribute?.('inert');

  // NOTE: this could also be handled with `node.matches('[inert], :is([inert] *)')`
  //  if it weren't for `matches()` not being a function on shadow roots; the following
  //  code works for any kind of node
  const result =
    inert ||
    (lookUp &&
      node &&
      // closest does not exist on shadow roots, so we fall back to a manual
      // lookup upward, in case it is not defined.
      (typeof node.closest === 'function'
        ? node.closest('[inert]')
        : isInert(node.parentNode)));

  return result;
};

/**
 * Determines if a node is a `<dialog>` that's currently open as a modal.
 * @param {Node} node
 * @returns {boolean} True if `node` is an active modal dialog; false otherwise.
 */
const isActiveModalDialog = function (node) {
  if (node.tagName !== 'DIALOG' || !node.open) {
    return false;
  }

  // CAREFUL: older browsers (e.g. Safari < 15.6, Firefox < 103) don't support the `:modal`
  //  pseudo-class and throw on it, in which case we can't tell a modal dialog from a
  //  non-modal one, so we assume it's non-modal (i.e. it doesn't escape inertness)
  try {
    return matches.call(node, ':modal');
  } catch (err) {
    return false;
  }
};

/**
 * Determines if a node is inert by way of an inert ancestor in the __flat tree__ (i.e. the
 *  tree as rendered, with shadow DOM and slotted content), which includes inert shadow
 *  hosts at any level of nesting, and inert containers of the slot it's assigned to.
 *
 * 💬 An active modal `<dialog>` (opened with `showModal()`) escapes the inertness of its
 *  ancestors, so they're ignored, though the dialog itself and anything inside it can
 *  still be inert.
 * @param {Node} node
 * @returns {boolean} True if `node` or any of its flat tree ancestors, up to the nearest
 *  active modal dialog, is inert; false otherwise.
 */
// NOTE: neither the `[inert] *` candidate selector nor `isInert()`'s `closest()` look past
//  a shadow root or into the slot an element is assigned to, so this walks up the flat
//  tree instead: to the assigned slot if there is one, to the host from a shadow root,
//  and to the parent otherwise.
// CAREFUL: `assignedSlot` is always `null` for a slot in a CLOSED shadow root, so an
//  element slotted into an inert container inside a closed shadow root isn't detected.
const isInInertFlatTree = function (node) {
  let current = node;
  while (current) {
    if (isInert(current, false)) {
      return true;
    }
    if (isActiveModalDialog(current)) {
      return false;
    }

    const next = current.assignedSlot || current.parentNode;
    // a shadow root (document fragment node type) can't be inert, but its host can be
    current = next?.nodeType === 11 && next.host ? next.host : next;
  }
  return false;
};

/**
 * Determines if a node's content is editable.
 * @param {Element} [node]
 * @returns True if it's content-editable; false if it's not or `node` is falsy.
 */
const isContentEditable = function (node) {
  // CAREFUL: JSDom does not support the `HTMLElement.isContentEditable` API so we have
  //  to use the case-insensitive attribute directly: empty, 'true', and 'plaintext-only'
  //  are editable states; `null` (not specified), 'false', and any invalid value are not.
  //  Keep these in sync with the `[contenteditable]` entries in `candidateSelectors`.
  const attValue = node?.getAttribute?.('contenteditable')?.toLowerCase();
  return (
    attValue === '' || attValue === 'true' || attValue === 'plaintext-only'
  );
};

/**
 * @param {Element} el container to check in
 * @param {boolean} includeContainer add container to check
 * @param {(node: Element) => boolean} filter filter candidates
 * @returns {Element[]}
 */
const getCandidates = function (el, includeContainer, filter) {
  // even if `includeContainer=false`, we still have to check it for inertness because
  //  if it's inert (either by itself or via its parent), then all its children are inert
  if (isInert(el)) {
    return [];
  }

  let candidates = Array.prototype.slice.apply(
    el.querySelectorAll(candidateSelector)
  );
  if (includeContainer && matches.call(el, candidateSelector)) {
    candidates.unshift(el);
  }
  candidates = candidates.filter(filter);
  return candidates;
};

/**
 * @callback GetShadowRoot
 * @param {Element} element to check for shadow root
 * @returns {ShadowRoot|boolean} ShadowRoot if available or boolean indicating if a shadowRoot is attached but not available.
 */

/**
 * @callback ShadowRootFilter
 * @param {Element} shadowHostNode the element which contains shadow content
 * @returns {boolean} true if a shadow root could potentially contain valid candidates.
 */

/**
 * @typedef {Object} CandidateScope
 * @property {Element} scopeParent contains inner candidates
 * @property {Element[]} candidates list of candidates found in the scope parent
 */

/**
 * @typedef {Object} IterativeOptions
 * @property {GetShadowRoot|boolean} getShadowRoot true if shadow support is enabled; falsy if not;
 *  if a function, implies shadow support is enabled and either returns the shadow root of an element
 *  or a boolean stating if it has an undisclosed shadow root
 * @property {(node: Element) => boolean} filter filter candidates
 * @property {boolean} flatten if true then result will flatten any CandidateScope into the returned list
 * @property {ShadowRootFilter} shadowRootFilter filter shadow roots;
 */

/**
 * @param {Element[]} elements list of element containers to match candidates from
 * @param {boolean} includeContainer add container list to check
 * @param {IterativeOptions} options
 * @returns {Array.<Element|CandidateScope>}
 */
const getCandidatesIteratively = function (
  elements,
  includeContainer,
  options
) {
  const candidates = [];
  const elementsToCheck = Array.from(elements);
  while (elementsToCheck.length) {
    const element = elementsToCheck.shift();
    if (isInert(element, false)) {
      // no need to look up since we're drilling down
      // anything inside this container will also be inert
      continue;
    }

    if (element.tagName === 'SLOT') {
      // add shadow dom slot scope (slot itself cannot be focusable)
      const assigned = element.assignedElements();
      const content = assigned.length ? assigned : element.children;
      const nestedCandidates = getCandidatesIteratively(content, true, options);
      if (options.flatten) {
        candidates.push(...nestedCandidates);
      } else {
        candidates.push({
          scopeParent: element,
          candidates: nestedCandidates,
        });
      }
    } else {
      // check candidate element
      const validCandidate = matches.call(element, candidateSelector);
      if (
        validCandidate &&
        options.filter(element) &&
        (includeContainer || !elements.includes(element))
      ) {
        candidates.push(element);
      }

      // iterate over shadow content if possible
      const shadowRoot =
        element.shadowRoot ||
        // check for an undisclosed shadow
        (typeof options.getShadowRoot === 'function' &&
          options.getShadowRoot(element));

      // no inert look up because we're already drilling down and checking for inertness
      //  on the way down, so all containers to this root node should have already been
      //  vetted as non-inert
      const validShadowRoot =
        !isInert(shadowRoot, false) &&
        (!options.shadowRootFilter || options.shadowRootFilter(element));

      if (shadowRoot && validShadowRoot) {
        // add shadow dom scope IIF a shadow root node was given; otherwise, an undisclosed
        //  shadow exists, so look at light dom children as fallback BUT create a scope for any
        //  child candidates found because they're likely slotted elements (elements that are
        //  children of the web component element (which has the shadow), in the light dom, but
        //  slotted somewhere _inside_ the undisclosed shadow) -- the scope is created below,
        //  _after_ we return from this recursive call
        const nestedCandidates = getCandidatesIteratively(
          shadowRoot === true ? element.children : shadowRoot.children,
          true,
          options
        );

        if (options.flatten) {
          candidates.push(...nestedCandidates);
        } else {
          candidates.push({
            scopeParent: element,
            candidates: nestedCandidates,
          });
        }
      } else {
        // there's not shadow so just dig into the element's (light dom) children
        //  __without__ giving the element special scope treatment
        elementsToCheck.unshift(...element.children);
      }
    }
  }
  return candidates;
};

/**
 * @private
 * Determines if the node has an explicitly specified `tabindex` attribute.
 * @param {HTMLElement} node
 * @returns {boolean} True if so; false if not.
 */
const hasTabIndex = function (node) {
  return !isNaN(parseInt(node.getAttribute('tabindex'), 10));
};

/**
 * Determine the tab index of a given node.
 * @param {HTMLElement} node
 * @returns {number} Tab order (negative, 0, or positive number).
 * @throws {Error} If `node` is falsy.
 */
const getTabIndex = function (node) {
  if (!node) {
    throw new Error('No node provided');
  }

  if (node.tabIndex < 0) {
    // in Chrome, <details/>, <audio controls/> and <video controls/> elements get a default
    // `tabIndex` of -1 when the 'tabindex' attribute isn't specified in the DOM,
    // yet they are still part of the regular tab order; in FF, they get a default
    // `tabIndex` of 0; since Chrome still puts those elements in the regular tab
    // order, consider their tab index to be 0.
    // Also browsers do not return `tabIndex` correctly for contentEditable nodes;
    // so if they don't have a tabindex attribute specifically set, assume it's 0.
    if (
      (/^(AUDIO|VIDEO|DETAILS)$/.test(node.tagName) ||
        isContentEditable(node)) &&
      !hasTabIndex(node)
    ) {
      return 0;
    }
  }

  return node.tabIndex;
};

/**
 * Determine the tab index of a given node __for sort order purposes__.
 * @param {HTMLElement} node
 * @param {boolean} [isScope] True for a custom element with shadow root or slot that, by default,
 *  has tabIndex -1, but needs to be sorted by document order in order for its content to be
 *  inserted into the correct sort position.
 * @returns {number} Tab order (negative, 0, or positive number).
 */
const getSortOrderTabIndex = function (node, isScope) {
  const tabIndex = getTabIndex(node);

  if (tabIndex < 0 && isScope && !hasTabIndex(node)) {
    return 0;
  }

  return tabIndex;
};

const sortOrderedTabbables = function (a, b) {
  return a.tabIndex === b.tabIndex
    ? a.documentOrder - b.documentOrder
    : a.tabIndex - b.tabIndex;
};

const isInput = function (node) {
  return node.tagName === 'INPUT';
};

const isHiddenInput = function (node) {
  return isInput(node) && node.type === 'hidden';
};

const isDetailsWithSummary = function (node) {
  const r =
    node.tagName === 'DETAILS' &&
    Array.prototype.slice
      .apply(node.children)
      .some((child) => child.tagName === 'SUMMARY');
  return r;
};

const isRadio = function (node) {
  return isInput(node) && node.type === 'radio';
};

const getFormElements = function (form) {
  // NOTE: `form.elements` is a control instead of the collection if the form has a control named
  //  "elements", so we use the getter from the prototype. We get it in here, not on load, because
  //  `HTMLFormElement` isn't defined during SSR.
  return Object.getOwnPropertyDescriptor(
    HTMLFormElement.prototype,
    'elements'
  ).get.call(form);
};

const getCheckedRadio = function (nodes, name, form) {
  for (let i = 0; i < nodes.length; i++) {
    if (
      nodes[i].checked &&
      isRadio(nodes[i]) &&
      nodes[i].name === name &&
      nodes[i].form === form
    ) {
      return nodes[i];
    }
  }
};

const isTabbableRadio = function (node) {
  if (!node.name) {
    return true;
  }
  const nodes = node.form
    ? getFormElements(node.form)
    : getRootNode(node).querySelectorAll('input[type="radio"]');
  const checked = getCheckedRadio(nodes, node.name, node.form);
  return !checked || checked === node;
};

const isNonTabbableRadio = function (node) {
  return isRadio(node) && !isTabbableRadio(node);
};

const isZeroArea = function (node) {
  const { width, height } = node.getBoundingClientRect();
  return width === 0 && height === 0;
};

// A light-DOM image or map may be assigned to a slot inside a dialog.
// Named form controls can mask parentNode or assignedSlot, so bound the walk.
const flatAncestors = function (node) {
  const path = new Set();
  while (node && !path.has(node)) {
    path.add(node);
    const next = node.assignedSlot || node.parentNode;
    node = next?.nodeType === 11 && next.host ? next.host : next;
  }
  return node ? undefined : path;
};

const getBlockingModals = function (doc) {
  // Document order doesn't tell us which modal was opened last. Follow
  // focus into open shadow roots, then back up through the assigned slots.
  let active = doc.activeElement;
  if (active && active !== doc.body && active !== doc.documentElement) {
    while (active.shadowRoot?.activeElement) {
      active = active.shadowRoot.activeElement;
    }
    const path = flatAncestors(active);
    if (path) {
      return Array.from(path).filter(isActiveModalDialog);
    }
  }

  // With no focus, check all reachable dialogs once per search. If several
  // are open, avoid guessing which one is on top.
  const modals = [];
  const roots = [doc];
  while (roots.length) {
    const nodes = roots.pop().querySelectorAll('*');
    for (let i = 0; i < nodes.length; i++) {
      const item = nodes[i];
      if (item.tagName === 'DIALOG' && isActiveModalDialog(item)) {
        modals.push(item);
      }
      if (item.shadowRoot?.nodeType === 11) {
        roots.push(item.shadowRoot);
      }
    }
  }
  return modals;
};

// An area can receive focus without a CSS box of its own. Look up the
// rendered image once per search, even if a map contains many links.
const getAreaImage = function (area, options) {
  const map = area.parentElement;
  const root = getRootNode(area);
  if (
    root?.nodeType !== 9 ||
    map?.tagName !== 'MAP' ||
    !map.name ||
    map.name[0] === '#' ||
    // Browsers disagree on implicit stops inside an editing host, even
    // with contenteditable="false" on an area that has no box.
    (map.isContentEditable && !hasTabIndex(area))
  ) {
    return;
  }

  if (!options.imageMaps) {
    const maps = new Map();
    const images = new Map();
    // Work backwards to keep the first matching map and image. Compare
    // names literally, including characters with meaning in selectors.
    const nodes = root.querySelectorAll('img[usemap], map[name]');
    for (let i = nodes.length - 1; i >= 0; i--) {
      const item = nodes[i];
      if (item.tagName === 'IMG') {
        images.set(item.useMap, item);
      } else {
        maps.set(item.name, item);
      }
    }
    options.imageMaps = { maps, images };
  }
  const lookup = options.imageMaps;
  const image = lookup.images.get('#' + map.name);
  if (!image?.naturalWidth || lookup.maps.get(map.name) !== map) {
    return;
  }
  if (!lookup.modals) {
    lookup.modals = getBlockingModals(root);
  }
  if (lookup.modals.length) {
    const imagePath = flatAncestors(image);
    const mapPath = flatAncestors(map);
    if (
      lookup.modals.some(
        (dialog) => !imagePath?.has(dialog) || !mapPath?.has(dialog)
      )
    ) {
      return;
    }
  }
  return image;
};

const isHidden = function (node, options) {
  const { displayCheck, getShadowRoot } = options;
  if (
    node.tagName === 'AREA' &&
    node.hasAttribute('href') &&
    node.tabIndex >= 0 &&
    node.isConnected &&
    displayCheck !== 'none' &&
    displayCheck !== 'non-zero-area' &&
    !node.getClientRects().length
  ) {
    const image = getAreaImage(node, options);
    // Keep the normal checks for unrelated areas and unloaded images.
    if (image) {
      // The map and image can be assigned to different slots.
      return (
        isInInertFlatTree(node) ||
        isInInertFlatTree(image) ||
        getComputedStyle(image).interactivity === 'inert' ||
        isHidden(image, { displayCheck: 'full-native', getShadowRoot })
      );
    }
  }
  if (displayCheck === 'full-native') {
    if ('checkVisibility' in node) {
      // Chrome >= 105, Edge >= 105, Firefox >= 106, Safari >= 17.4
      // @see https://developer.mozilla.org/en-US/docs/Web/API/Element/checkVisibility#browser_compatibility
      const visible = node.checkVisibility({
        // Checking opacity might be desirable for some use cases, but natively,
        // opacity zero elements _are_ focusable and tabbable.
        checkOpacity: false,
        opacityProperty: false,

        contentVisibilityAuto: true,
        visibilityProperty: true,
        // This is an alias for `visibilityProperty`. Contemporary browsers
        // support both. However, this alias has wider browser support (Chrome
        // >= 105 and Firefox >= 106, vs. Chrome >= 121 and Firefox >= 122), so
        // we include it anyway.
        checkVisibilityCSS: true,
      });
      return !visible;
    }
    // Fall through to manual visibility checks
  }

  // NOTE: visibility will be `undefined` if node is detached from the document
  //  (see notes about this further down), which means we will consider it visible
  //  (this is legacy behavior from a very long way back)
  // NOTE: we check this regardless of `displayCheck="none"` because this is a
  //  _visibility_ check, not a _display_ check
  const { visibility } = getComputedStyle(node);
  if (visibility === 'hidden' || visibility === 'collapse') {
    return true;
  }

  // A closed <details> only displays its first <summary> and its descendants.
  // Walk the flat tree even without getShadowRoot: the <details> may surround
  // the node's assigned slot or a shadow host further up the tree.
  // As in isInInertFlatTree(), assignedSlot can't expose a slot in a closed root.
  let current = node;
  while (current) {
    const next = current.assignedSlot || current.parentNode;
    if (
      next?.localName === 'details' &&
      !next.open &&
      !matches.call(current, 'summary:first-of-type')
    ) {
      return true;
    }
    current = next?.nodeType === 11 && next.host ? next.host : next;
  }

  if (
    !displayCheck ||
    displayCheck === 'full' ||
    // full-native can run this branch when it falls through in case
    // Element#checkVisibility is unsupported
    displayCheck === 'full-native' ||
    displayCheck === 'legacy-full'
  ) {
    if (typeof getShadowRoot === 'function') {
      // figure out if we should consider the node to be in an undisclosed shadow and use the
      //  'non-zero-area' fallback
      const originalNode = node;
      while (node) {
        const parentElement = node.parentElement;
        const rootNode = getRootNode(node);
        if (
          parentElement &&
          !parentElement.shadowRoot &&
          getShadowRoot(parentElement) === true // check if there's an undisclosed shadow
        ) {
          // node has an undisclosed shadow which means we can only treat it as a black box, so we
          //  fall back to a non-zero-area test
          return isZeroArea(node);
        } else if (node.assignedSlot) {
          // iterate up slot
          node = node.assignedSlot;
        } else if (!parentElement && rootNode !== node.ownerDocument) {
          // cross shadow boundary
          node = rootNode.host;
        } else {
          // iterate up normal dom
          node = parentElement;
        }
      }

      node = originalNode;
    }
    // else, `getShadowRoot` might be true, but all that does is enable shadow DOM support
    //  (i.e. it does not also presume that all nodes might have undisclosed shadows); or
    //  it might be a falsy value, which means shadow DOM support is disabled

    // Since we didn't find it sitting in an undisclosed shadow (or shadows are disabled)
    //  now we can just test to see if it would normally be visible or not, provided it's
    //  attached to the main document.
    // NOTE: We must consider case where node is inside a shadow DOM and given directly to
    //  `isTabbable()` or `isFocusable()` -- regardless of `getShadowRoot` option setting.

    if (node.isConnected) {
      // this works wherever the node is: if there's at least one client rect, it's
      //  somehow displayed; it also covers the CSS 'display: contents' case where the
      //  node itself is hidden in place of its contents; and there's no need to search
      //  up the hierarchy either
      return !node.getClientRects().length;
    }

    // Else, the node isn't attached to the document, which means the `getClientRects()`
    //  API will __always__ return zero rects (this can happen, for example, if React
    //  is used to render nodes onto a detached tree, as confirmed in this thread:
    //  https://github.com/facebook/react/issues/9117#issuecomment-284228870)
    //
    // It also means that even window.getComputedStyle(node).display will return `undefined`
    //  because styles are only computed for nodes that are in the document.
    //
    // NOTE: THIS HAS BEEN THE CASE FOR YEARS. It is not new, nor is it caused by tabbable
    //  somehow. Though it was never stated officially, anyone who has ever used tabbable
    //  APIs on nodes in detached containers has actually implicitly used tabbable in what
    //  was later (as of v5.2.0 on Apr 9, 2021) called `displayCheck="none"` mode -- essentially
    //  considering __everything__ to be visible because of the innability to determine styles.
    //
    // v6.0.0: As of this major release, the default 'full' option __no longer treats detached
    //  nodes as visible with the 'none' fallback.__
    if (displayCheck !== 'legacy-full') {
      return true; // hidden
    }
    // else, fallback to 'none' mode and consider the node visible
  } else if (displayCheck === 'non-zero-area') {
    // NOTE: Even though this tests that the node's client rect is non-zero to determine
    //  whether it's displayed, and that a detached node will __always__ have a zero-area
    //  client rect, we don't special-case for whether the node is attached or not. In
    //  this mode, we do want to consider nodes that have a zero area to be hidden at all
    //  times, and that includes attached or not.
    return isZeroArea(node);
  }

  // visible, as far as we can tell, or per current `displayCheck=none` mode, we assume
  //  it's visible
  return false;
};

// form fields (nested) inside a disabled fieldset are not focusable/tabbable
//  unless they are in the _first_ <legend> element of the top-most disabled
//  fieldset
const isDisabledFromFieldset = function (node) {
  if (/^(INPUT|BUTTON|SELECT|TEXTAREA)$/.test(node.tagName)) {
    let parentNode = node.parentElement;
    // check if `node` is contained in a disabled <fieldset>
    while (parentNode) {
      if (parentNode.tagName === 'FIELDSET' && parentNode.disabled) {
        // look for the first <legend> among the children of the disabled <fieldset>
        for (let i = 0; i < parentNode.children.length; i++) {
          const child = parentNode.children.item(i);
          // when the first <legend> (in document order) is found
          if (child.tagName === 'LEGEND') {
            // if its parent <fieldset> is not nested in another disabled <fieldset>,
            // return whether `node` is a descendant of its first <legend>
            return matches.call(parentNode, 'fieldset[disabled] *')
              ? true
              : !child.contains(node);
          }
        }
        // the disabled <fieldset> containing `node` has no <legend>
        return true;
      }
      parentNode = parentNode.parentElement;
    }
  }

  // else, node's tabbable/focusable state should not be affected by a fieldset's
  //  enabled/disabled state
  return false;
};

const isNodeMatchingSelectorFocusable = function (options, node) {
  if (
    node.disabled ||
    isHiddenInput(node) ||
    isHidden(node, options) ||
    // For a details element with a summary, the summary element gets the focus
    isDetailsWithSummary(node) ||
    isDisabledFromFieldset(node)
  ) {
    return false;
  }
  return true;
};

const isNodeMatchingSelectorTabbable = function (options, node) {
  if (
    isNonTabbableRadio(node) ||
    getTabIndex(node) < 0 ||
    !isNodeMatchingSelectorFocusable(options, node)
  ) {
    return false;
  }
  return true;
};

const isShadowRootTabbable = function (shadowHostNode) {
  const tabIndex = parseInt(shadowHostNode.getAttribute('tabindex'), 10);
  if (isNaN(tabIndex) || tabIndex >= 0) {
    return true;
  }
  // If a custom element has an explicit negative tabindex,
  // browsers will not allow tab targeting said element's children.
  return false;
};

/**
 * @param {Array.<Element|CandidateScope>} candidates
 * @returns Element[]
 */
const sortByOrder = function (candidates) {
  const regularTabbables = [];
  const orderedTabbables = [];
  candidates.forEach(function (item, i) {
    const isScope = !!item.scopeParent;
    const element = isScope ? item.scopeParent : item;
    const candidateTabindex = getSortOrderTabIndex(element, isScope);
    const elements = isScope ? sortByOrder(item.candidates) : element;
    if (candidateTabindex === 0) {
      isScope
        ? regularTabbables.push(...elements)
        : regularTabbables.push(element);
    } else {
      orderedTabbables.push({
        documentOrder: i,
        tabIndex: candidateTabindex,
        item: item,
        isScope: isScope,
        content: elements,
      });
    }
  });

  return orderedTabbables
    .sort(sortOrderedTabbables)
    .reduce((acc, sortable) => {
      sortable.isScope
        ? acc.push(...sortable.content)
        : acc.push(sortable.content);
      return acc;
    }, [])
    .concat(regularTabbables);
};

// Keep the image lookup local to one invocation. Callers may reuse or freeze
// their options, and images can be hidden or reassigned between searches.
const searchOptions = function (options) {
  return {
    displayCheck: options?.displayCheck,
    getShadowRoot: options?.getShadowRoot,
    includeContainer: options?.includeContainer,
  };
};

const tabbable = function (container, options) {
  options = searchOptions(options);

  let candidates;
  if (options.getShadowRoot) {
    candidates = getCandidatesIteratively(
      [container],
      options.includeContainer,
      {
        filter: isNodeMatchingSelectorTabbable.bind(null, options),
        flatten: false,
        getShadowRoot: options.getShadowRoot,
        shadowRootFilter: isShadowRootTabbable,
      }
    );
  } else {
    candidates = getCandidates(
      container,
      options.includeContainer,
      isNodeMatchingSelectorTabbable.bind(null, options)
    );
  }
  return sortByOrder(candidates);
};

const focusable = function (container, options) {
  options = searchOptions(options);

  let candidates;
  if (options.getShadowRoot) {
    candidates = getCandidatesIteratively(
      [container],
      options.includeContainer,
      {
        filter: isNodeMatchingSelectorFocusable.bind(null, options),
        flatten: true,
        getShadowRoot: options.getShadowRoot,
      }
    );
  } else {
    candidates = getCandidates(
      container,
      options.includeContainer,
      isNodeMatchingSelectorFocusable.bind(null, options)
    );
  }

  return candidates;
};

const isTabbable = function (node, options) {
  options = searchOptions(options);
  if (!node) {
    throw new Error('No node provided');
  }
  if (
    matches.call(node, candidateSelector) === false ||
    isInInertFlatTree(node)
  ) {
    return false;
  }
  return isNodeMatchingSelectorTabbable(options, node);
};

const focusableCandidateSelector = /* #__PURE__ */ candidateSelectors
  .concat('iframe:not([inert]):not([inert] *)')
  .join(',');

const isFocusable = function (node, options) {
  options = searchOptions(options);
  if (!node) {
    throw new Error('No node provided');
  }
  if (
    matches.call(node, focusableCandidateSelector) === false ||
    isInInertFlatTree(node)
  ) {
    return false;
  }
  return isNodeMatchingSelectorFocusable(options, node);
};

export { tabbable, focusable, isTabbable, isFocusable, getTabIndex };

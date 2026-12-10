import 'prosemirror-view/style/prosemirror.css';
import './markdown-editor.css';
import {baseKeymap, chainCommands, lift, setBlockType, toggleMark, wrapIn} from 'prosemirror-commands';
import {history, redo, undo} from 'prosemirror-history';
import {inputRules, textblockTypeInputRule, wrappingInputRule} from 'prosemirror-inputrules';
import {keymap} from 'prosemirror-keymap';
import {defaultMarkdownParser, defaultMarkdownSerializer, MarkdownParser, schema as markdownSchema} from 'prosemirror-markdown';
import {DOMSerializer, Schema} from 'prosemirror-model';
import {liftListItem, sinkListItem, splitListItem, wrapInList} from 'prosemirror-schema-list';
import {EditorState, Plugin} from 'prosemirror-state';
import {EditorView} from 'prosemirror-view';

function validLink(value) {
  if (!/^(https?:\/\/|mailto:)/i.test(value) || /[\s\u0000-\u001f\u007f]/.test(value)) return false;
  try {
    const url = new URL(value);
    return url.protocol === 'mailto:' ? Boolean(url.pathname) : Boolean(url.hostname);
  } catch {
    return false;
  }
}

const schema = new Schema({
  // Retain Markdown image text and source without loading an external image.
  nodes: markdownSchema.spec.nodes.update('image', {
    ...markdownSchema.spec.nodes.get('image'),
    parseDOM: [],
    toDOM: node => ['span', {class: 'markdown-image'}, node.attrs.alt || 'Image'],
  }),
  marks: markdownSchema.spec.marks.update('link', {
    ...markdownSchema.spec.marks.get('link'),
    parseDOM: [{tag: 'a[href]', getAttrs: element => {
      const href = element.getAttribute('href');
      return validLink(href) ? {href, title: element.getAttribute('title')} : false;
    }}],
    toDOM: ({attrs: {href, title}}) => validLink(href)
      ? ['a', {href, title, target: '_blank', rel: 'noreferrer noopener'}, 0]
      : ['span', 0],
  }),
});
const {nodes, marks} = schema;
const parser = new MarkdownParser(schema, defaultMarkdownParser.tokenizer, defaultMarkdownParser.tokens);
const serializer = DOMSerializer.fromSchema(schema);
const toMarkdown = doc => defaultMarkdownSerializer.serialize(doc, {tightLists: true});

export function markdownHtml(markdown) {
  const content = document.createElement('div');
  content.append(serializer.serializeFragment(parser.parse(markdown).content));
  return content.innerHTML;
}

export function mountMarkdownEditor(host, {
  label, value = '', placeholder, limit, onChange = () => {},
  allowPreview = false, initialMode = 'visual',
}) {
  let markdown = value;
  let visualMarkdown = value;
  let mode;
  let syncingSource = false;
  let sourceTimer;
  const toolbar = document.createElement('div');
  toolbar.className = 'markdown-toolbar';
  toolbar.setAttribute('role', 'group');
  toolbar.setAttribute('aria-label', `${label} formatting`);

  const visualControls = document.createElement('div');
  visualControls.className = 'markdown-controls';
  const stylePicker = document.createElement('select');
  stylePicker.setAttribute('aria-label', 'Text style');
  stylePicker.innerHTML = '<option value="paragraph">Text</option><option value="heading-1">Heading 1</option><option value="heading-2">Heading 2</option><option value="heading-3">Heading 3</option><option value="blockquote">Quote</option><option value="code_block">Code block</option>';
  visualControls.append(stylePicker);
  toolbar.append(visualControls);

  function button(container, label, content, action) {
    const control = document.createElement('button');
    control.type = 'button';
    control.title = label;
    control.setAttribute('aria-label', label);
    control.innerHTML = content;
    if (container === visualControls) control.addEventListener('mousedown', event => event.preventDefault());
    control.addEventListener('click', action);
    container.append(control);
    return control;
  }

  const linkTools = document.createElement('div');
  linkTools.className = 'markdown-link-tools';
  linkTools.hidden = true;
  const linkInput = document.createElement('input');
  linkInput.type = 'text';
  linkInput.inputMode = 'url';
  linkInput.placeholder = 'https://';
  linkInput.setAttribute('aria-label', 'Link URL');
  linkTools.append(linkInput);

  const visual = document.createElement('div');
  visual.className = 'markdown-visual markdown-body';
  const preview = allowPreview ? document.createElement('div') : null;
  if (preview) {
    preview.className = 'markdown-preview markdown-body';
    preview.setAttribute('role', 'region');
    preview.setAttribute('aria-label', `${label} preview`);
    preview.tabIndex = 0;
  }
  const source = document.createElement('textarea');
  source.className = 'markdown-source';
  source.setAttribute('aria-label', `${label} Markdown source`);
  source.placeholder = placeholder;
  source.maxLength = limit;
  source.spellcheck = false;
  source.value = markdown;

  const panes = document.createElement('div');
  panes.className = 'markdown-panes';
  panes.append(visual, source);

  const message = document.createElement('div');
  message.className = 'markdown-message';
  message.setAttribute('role', 'status');
  message.hidden = true;

  function update(value) {
    if (value === markdown) return;
    markdown = value;
    if (mode === 'split' && document.activeElement !== source) source.value = markdown;
    onChange(markdown);
  }

  function report(text = '') {
    message.textContent = text;
    message.hidden = !text;
  }

  function run(command) {
    command(view.state, view.dispatch, view);
    view.focus();
  }

  function changeStyle() {
    const [type, level] = stylePicker.value.split('-');
    const inQuote = activeBlock(nodes.blockquote);
    if (type === 'blockquote') {
      run(inQuote ? lift : wrapIn(nodes.blockquote));
    } else {
      if (inQuote) lift(view.state, view.dispatch);
      run(setBlockType(nodes[type], level ? {level: Number(level)} : null));
    }
    refreshToolbar();
  }
  stylePicker.addEventListener('change', changeStyle);

  function activeBlock(type) {
    const {$from} = view.state.selection;
    for (let depth = $from.depth; depth > 0; depth--) {
      if ($from.node(depth).type === type) return true;
    }
    return false;
  }

  function activeMark(type) {
    const {from, to, empty, $from} = view.state.selection;
    return empty
      ? Boolean(type.isInSet(view.state.storedMarks || $from.marks()))
      : view.state.doc.rangeHasMark(from, to, type);
  }

  const formatting = [
    ['Bold', '<strong>B</strong>', toggleMark(marks.strong), () => activeMark(marks.strong)],
    ['Italic', '<em>I</em>', toggleMark(marks.em), () => activeMark(marks.em)],
    ['Inline code', '<code>&lt;/&gt;</code>', toggleMark(marks.code), () => activeMark(marks.code)],
    ['Bulleted list', '•≡', () => runList(nodes.bullet_list), () => activeBlock(nodes.bullet_list)],
    ['Numbered list', '1≡', () => runList(nodes.ordered_list), () => activeBlock(nodes.ordered_list)],
  ];
  const toggles = formatting.map(([label, content, command, isActive], index) => {
    const action = index < 3 ? () => run(command) : command;
    return [button(visualControls, label, content, action), isActive];
  });
  button(visualControls, 'Add link', 'Link', () => openLink());
  const undoButton = button(visualControls, 'Undo formatting or text', '↶', () => run(undo));
  const redoButton = button(visualControls, 'Redo formatting or text', '↷', () => run(redo));

  function runList(type) {
    run(activeBlock(type) ? liftListItem(nodes.list_item) : wrapInList(type));
  }

  function openLink() {
    linkInput.value = '';
    linkTools.hidden = false;
    linkInput.focus();
    report();
    return true;
  }

  function closeLink() {
    linkTools.hidden = true;
    report();
    view.focus();
  }

  function insertLink() {
    const href = linkInput.value.trim();
    if (!validLink(href)) {
      report('Enter a link that starts with https://, http://, or mailto:.');
      linkInput.focus();
      return;
    }
    const {selection, tr} = view.state;
    const link = marks.link.create({href});
    if (selection.empty) {
      tr.replaceSelectionWith(schema.text(href, [link]), false);
    } else {
      tr.removeMark(selection.from, selection.to, marks.link);
      tr.addMark(selection.from, selection.to, link);
    }
    closeLink();
    view.dispatch(tr.scrollIntoView());
  }

  button(linkTools, 'Insert link', 'Insert', insertLink);
  button(linkTools, 'Cancel link', 'Cancel', closeLink);
  linkInput.addEventListener('keydown', event => {
    if (event.key === 'Enter' || event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      if (event.key === 'Enter') insertLink();
      else closeLink();
    }
  });

  const modes = document.createElement('div');
  modes.className = 'markdown-modes';
  const visualMode = button(modes, 'Visual editor', 'Visual', () => changeMode('visual'));
  const sourceMode = button(modes, 'Markdown source', 'Markdown', () => changeMode('source'));
  const splitMode = button(modes, 'Visual editor and Markdown source', 'Split', () => changeMode('split'));
  const previewMode = preview ? button(modes, 'Preview', 'Preview', () => changeMode('preview')) : null;
  toolbar.append(modes);
  host.replaceChildren(toolbar, linkTools, panes, ...(preview ? [preview] : []), message);
  host.classList.add('markdown-editor');

  function makeState() {
    return EditorState.create({
      schema,
      doc: parser.parse(markdown),
      plugins: [
        new Plugin({filterTransaction(transaction) {
          if (!transaction.docChanged) return true;
          const withinLimit = toMarkdown(transaction.doc).length <= limit;
          report(withinLimit ? '' : `Use up to ${limit.toLocaleString()} characters of Markdown.`);
          return withinLimit;
        }}),
        history(),
        inputRules({rules: [
          textblockTypeInputRule(/^(#{1,6})\s$/, nodes.heading, match => ({level: match[1].length})),
          textblockTypeInputRule(/^```$/, nodes.code_block),
          wrappingInputRule(/^\s*>\s$/, nodes.blockquote),
          wrappingInputRule(/^\s*([-+*])\s$/, nodes.bullet_list),
          wrappingInputRule(/^(\d+)\.\s$/, nodes.ordered_list, match => ({order: Number(match[1])})),
        ]}),
        keymap({
          'Mod-b': toggleMark(marks.strong),
          'Mod-i': toggleMark(marks.em),
          'Mod-k': openLink,
          'Mod-z': undo,
          'Mod-Shift-z': redo,
          'Mod-y': redo,
          'Enter': chainCommands(splitListItem(nodes.list_item), baseKeymap.Enter),
          'Shift-Enter': (state, dispatch) => {
            if (state.selection.$from.parent.type === nodes.code_block) return false;
            dispatch?.(state.tr.replaceSelectionWith(nodes.hard_break.create()).scrollIntoView());
            return true;
          },
          'Tab': sinkListItem(nodes.list_item),
          'Shift-Tab': liftListItem(nodes.list_item),
        }),
        keymap(baseKeymap),
      ],
    });
  }

  const view = new EditorView(visual, {
    state: makeState(),
    attributes: {role: 'textbox', 'aria-label': label, 'aria-multiline': 'true', 'data-placeholder': placeholder},
    dispatchTransaction(transaction) {
      const previous = view.state.doc;
      view.updateState(view.state.apply(transaction));
      if (!previous.eq(view.state.doc)) {
        visualMarkdown = toMarkdown(view.state.doc);
        if (!syncingSource) update(visualMarkdown);
      }
      refreshToolbar();
    },
  });

  function refreshToolbar() {
    const parent = view.state.selection.$from.parent;
    const style = activeBlock(nodes.blockquote) ? 'blockquote' : parent.type.name;
    stylePicker.value = style === 'heading' ? `heading-${Math.min(parent.attrs.level, 3)}` : style;
    for (const [control, isActive] of toggles) control.setAttribute('aria-pressed', String(isActive()));
    undoButton.disabled = !undo(view.state);
    redoButton.disabled = !redo(view.state);
    const {doc} = view.state;
    visual.classList.toggle('is-empty', doc.childCount === 1 && doc.firstChild.type === nodes.paragraph && !doc.firstChild.content.size);
  }

  function changeMode(nextMode, focus = true) {
    if (mode === nextMode) {
      if (focus) focusMode();
      return;
    }
    mode = nextMode;
    if ((mode === 'visual' || mode === 'split') && markdown !== visualMarkdown) {
      view.updateState(makeState());
      visualMarkdown = markdown;
    }
    if (mode === 'source' || mode === 'split') source.value = markdown;
    if (mode === 'preview') {
      preview.innerHTML = markdown.trim() ? markdownHtml(markdown) : '<p class="markdown-preview-empty">No notes yet.</p>';
    }
    const showVisual = mode === 'visual' || mode === 'split';
    const showSource = mode === 'source' || mode === 'split';
    panes.hidden = mode === 'preview';
    panes.classList.toggle('is-split', mode === 'split');
    visual.hidden = !showVisual;
    source.hidden = !showSource;
    if (preview) preview.hidden = mode !== 'preview';
    visualControls.hidden = mode === 'source' || mode === 'preview';
    linkTools.hidden = true;
    visualMode.setAttribute('aria-pressed', String(mode === 'visual'));
    sourceMode.setAttribute('aria-pressed', String(mode === 'source'));
    splitMode.setAttribute('aria-pressed', String(mode === 'split'));
    previewMode?.setAttribute('aria-pressed', String(mode === 'preview'));
    report();
    refreshToolbar();
    if (focus) focusMode();
  }

  function focusMode() {
    if (mode === 'preview') preview.focus();
    else if (mode === 'source') source.focus();
    else view.focus();
  }

  source.addEventListener('input', () => {
    update(source.value);
    if (mode !== 'split') return;
    window.clearTimeout(sourceTimer);
    sourceTimer = window.setTimeout(() => {
      if (mode !== 'split') return;
      const next = parser.parse(markdown);
      syncingSource = true;
      view.dispatch(view.state.tr.replaceWith(0, view.state.doc.content.size, next.content));
      visualMarkdown = markdown;
      syncingSource = false;
      refreshToolbar();
    }, 220);
  });
  changeMode(initialMode === 'markdown' ? 'source' : initialMode, false);

  return {
    get value() { return markdown; },
    focus: focusMode,
    setMode: changeMode,
    destroy: () => {
      window.clearTimeout(sourceTimer);
      view.destroy();
      host.replaceChildren();
    },
  };
}

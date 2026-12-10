// dsh-style-dial · Client 端
// 三个挂载点共用一个 store：
//   1) sidebar.footer.action  —— 左侧栏底部的「文风」入口（点开抽屉）
//   2) shell.overlay          —— 右侧抽屉面板，装着全部控制项
//   3) conversation.composer.dock —— 可选的输入框下方快捷条（默认关闭）

window.__ModuleLoader__.load({
  id: 'dsh-style-dial',
  factory(require) {
    const React = require('react');
    const h = React.createElement;

    const ENDPOINT = '/api/dsh-style-dial';
    const BAR_KEY = 'dsh-style-dial:bar';
    const ZH = String(navigator.language || 'en').toLowerCase().startsWith('zh');

    const T = {
      label: '文风',
      enabled: '启用文风设定',
      bar: '在输入框下方显示快捷条',
      preset: '体裁',
      dials: '语言旋钮',
      flags: '写法开关',
      extra: '补充要求（原样并入提示词）',
      preview: '查看将要注入的提示词',
      reset: '恢复默认',
      close: '关闭',
      loading: '读取中…',
      saveFailed: '保存失败',
      current: '当前',
      placeholder: '例如：不要用第一人称；数据只写我给的；标题别超过 20 字',
      entryHint: '文风旋钮',
      imitate: '文风模仿',
      imitateOn: '照着样本写',
      clear: '清空',
      samplePlaceholder: '粘贴一段别人的文字（他写的、你喜欢的稿子都行）。之后每条回复都照着这个文风写：句长、标点习惯、称呼、语气，只学写法不抄内容。',
    };

    const S = {
      entry: (wide) => ({
        display: 'flex',
        alignItems: 'center',
        justifyContent: wide ? 'flex-start' : 'center',
        gap: '8px',
        width: '100%',
        height: '30px',
        padding: wide ? '0 8px' : '0',
        border: 0,
        borderRadius: '8px',
        background: 'transparent',
        color: 'var(--dsw-alias-label-secondary, #6b7280)',
        font: 'inherit',
        fontSize: '13px',
        cursor: 'pointer',
        textAlign: 'left',
      }),
      entryHover: {
        background: 'var(--dsw-alias-bg-layer-2, rgba(127,127,127,0.14))',
        color: 'var(--dsw-alias-label-primary, #1b1f24)',
      },
      dot: (on) => ({
        width: '6px',
        height: '6px',
        borderRadius: '50%',
        flex: '0 0 auto',
        marginLeft: 'auto',
        background: on ? 'var(--dsw-alias-brand-primary, #4d6bfe)' : 'var(--dsw-alias-state-idle-primary, #9aa0a6)',
      }),
      // shell.overlay 这一层本身是 click-through，占位元素必须自己把 pointer-events 收回来。
      backdrop: { position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.16)', zIndex: 60, pointerEvents: 'auto' },
      drawer: {
        position: 'fixed',
        top: 0,
        right: 0,
        bottom: 0,
        zIndex: 61,
        pointerEvents: 'auto',
        width: 'min(430px, 94vw)',
        display: 'flex',
        flexDirection: 'column',
        background: 'var(--dsw-alias-bg-overlay, #fff)',
        color: 'var(--dsw-alias-label-primary, #1b1f24)',
        borderLeft: '1px solid var(--dsw-alias-border-l2, rgba(127,127,127,0.24))',
        boxShadow: '-18px 0 48px rgba(0,0,0,0.18)',
        fontFamily: 'inherit',
        fontSize: '13px',
        lineHeight: 1.55,
      },
      drawerHead: {
        display: 'flex',
        alignItems: 'center',
        gap: '10px',
        padding: '14px 16px 10px',
        borderBottom: '1px solid var(--dsw-alias-border-l1, rgba(127,127,127,0.18))',
      },
      title: { fontSize: '15px', fontWeight: 600 },
      sub: { fontSize: '11.5px', color: 'var(--dsw-alias-label-secondary, #6b7280)' },
      x: {
        marginLeft: 'auto',
        width: '28px',
        height: '28px',
        border: 0,
        borderRadius: '8px',
        background: 'transparent',
        color: 'var(--dsw-alias-label-secondary, #6b7280)',
        fontSize: '18px',
        lineHeight: 1,
        cursor: 'pointer',
      },
      body: { display: 'flex', flexDirection: 'column', gap: '14px', padding: '14px 16px 18px', overflowY: 'auto' },
      sectionTitle: {
        fontSize: '11px',
        letterSpacing: '.06em',
        textTransform: 'uppercase',
        color: 'var(--dsw-alias-label-secondary, #6b7280)',
        marginBottom: '6px',
      },
      switchRow: {
        display: 'flex',
        alignItems: 'center',
        gap: '8px',
        padding: '8px 10px',
        borderRadius: '10px',
        background: 'var(--dsw-alias-bg-layer-1, rgba(127,127,127,0.06))',
        cursor: 'pointer',
      },
      chips: { display: 'flex', flexWrap: 'wrap', gap: '6px' },
      // 选中态：底色用文字色、文字用底色 —— 两者天然相反，深浅主题都不会糊成一团。
      chip: (on) => ({
        padding: '3px 10px',
        borderRadius: '999px',
        border: '1px solid ' + (on ? 'transparent' : 'var(--dsw-alias-border-l1, rgba(127,127,127,0.24))'),
        background: on ? 'var(--dsw-alias-label-primary, #1b1f24)' : 'transparent',
        color: on ? 'var(--dsw-alias-bg-base, #fff)' : 'inherit',
        font: 'inherit',
        fontWeight: on ? 600 : 400,
        cursor: 'pointer',
      }),
      dialRow: { display: 'flex', flexDirection: 'column', gap: '1px', padding: '2px 0' },
      dialHead: { display: 'flex', alignItems: 'baseline', gap: '6px' },
      dialName: { fontWeight: 600 },
      dialValue: { color: 'var(--dsw-alias-brand-primary, #4d6bfe)', fontVariantNumeric: 'tabular-nums' },
      range: { width: '100%', margin: '2px 0', accentColor: 'var(--dsw-alias-brand-primary, #4d6bfe)' },
      hint: {
        display: 'flex',
        justifyContent: 'space-between',
        fontSize: '11px',
        color: 'var(--dsw-alias-label-secondary, #6b7280)',
      },
      textarea: {
        width: '100%',
        minHeight: '60px',
        resize: 'vertical',
        boxSizing: 'border-box',
        padding: '6px 8px',
        borderRadius: '8px',
        border: '1px solid var(--dsw-alias-border-l1, rgba(127,127,127,0.24))',
        background: 'var(--dsw-alias-bg-base, transparent)',
        color: 'inherit',
        font: 'inherit',
      },
      link: {
        padding: 0,
        border: 0,
        background: 'transparent',
        color: 'var(--dsw-alias-label-secondary, #6b7280)',
        font: 'inherit',
        cursor: 'pointer',
        textDecoration: 'underline',
      },
      preview: {
        whiteSpace: 'pre-wrap',
        wordBreak: 'break-word',
        padding: '8px 10px',
        borderRadius: '8px',
        background: 'var(--dsw-alias-bg-base, rgba(127,127,127,0.08))',
        border: '1px dashed var(--dsw-alias-border-l1, rgba(127,127,127,0.24))',
        fontSize: '11.5px',
        color: 'var(--dsw-alias-label-secondary, #6b7280)',
        maxHeight: '260px',
        overflowY: 'auto',
      },
      error: { color: 'var(--dsw-alias-state-error-primary, #d33)', fontSize: '11.5px' },
      mascot: { flex: '0 0 auto', display: 'block' },
    };

    const DIAL_ORDER = ['formal', 'concise', 'emotion', 'vivid', 'rhythm', 'person'];
    const FLAG_ORDER = ['antiSlop', 'hook', 'headings', 'lists', 'bold', 'cta'];

    // ---------------------------------------------------------------- store
    const store = {
      snap: null,
      draft: null,
      open: false,
      error: null,
      bar: false,
      listeners: new Set(),
      set(partial) {
        Object.assign(this, partial);
        for (const listener of Array.from(this.listeners)) listener();
      },
      sub(listener) {
        this.listeners.add(listener);
        return () => {
          this.listeners.delete(listener);
        };
      },
    };

    try {
      store.bar = window.localStorage.getItem(BAR_KEY) === '1';
    } catch {
      store.bar = false;
    }

    let timer = 0;
    let seq = 0;
    let started = false;

    function load() {
      if (started) return;
      started = true;
      fetch(ENDPOINT, { headers: { accept: 'application/json' } })
        .then((response) => response.json())
        .then((data) => {
          if (!data || data.ok !== true) return;
          store.set({ snap: data, draft: data.state });
        })
        .catch(() => {
          started = false;
        });
    }

    function send(patch, nextDraft) {
      if (!store.draft) return;
      store.set(nextDraft ? { draft: nextDraft } : {});
      clearTimeout(timer);
      const mine = ++seq;
      timer = setTimeout(() => {
        fetch(ENDPOINT, {
          method: 'POST',
          headers: { 'content-type': 'application/json', accept: 'application/json' },
          body: JSON.stringify(patch),
        })
          .then((response) => response.json())
          .then((data) => {
            if (mine !== seq) return;
            if (data && data.ok === true) store.set({ snap: data, draft: data.state, error: null });
            else store.set({ error: String((data && data.error) || T.saveFailed) });
          })
          .catch((failure) => {
            if (mine === seq) store.set({ error: `${T.saveFailed}：${String(failure?.message ?? failure)}` });
          });
      }, 160);
    }

    function setBar(value) {
      try {
        window.localStorage.setItem(BAR_KEY, value ? '1' : '0');
      } catch {
        /* 隐私模式下只丢这一次的显示偏好 */
      }
      store.set({ bar: value });
    }

    function useStore() {
      const [, force] = React.useReducer((n) => n + 1, 0);
      React.useEffect(() => {
        const off = store.sub(() => force());
        load();
        return off;
      }, []);
      return store;
    }

    function DialIcon({ size = 15 }) {
      return h(
        'svg',
        {
          viewBox: '0 0 24 24',
          width: size,
          height: size,
          fill: 'none',
          stroke: 'currentColor',
          strokeWidth: 1.7,
          strokeLinecap: 'round',
          'aria-hidden': true,
          style: S.mascot,
        },
        h('circle', { cx: 12, cy: 12, r: 9 }),
        h('circle', { cx: 12, cy: 12, r: 5.4, strokeOpacity: 0.35, strokeDasharray: '1.4 2.4' }),
        h('path', { d: 'M12 12 L16.3 7.7' }),
        h('circle', { cx: 12, cy: 12, r: 1.5, fill: 'currentColor', stroke: 'none' }),
      );
    }

    // ------------------------------------------------------ 左侧栏入口
    function SidebarEntry({ wide }) {
      const { draft, open } = useStore();
      const [hover, setHover] = React.useState(false);
      const active = Boolean(draft && draft.active);
      const style = { ...S.entry(wide), ...(hover || open ? S.entryHover : null) };
      return h(
        'button',
        {
          type: 'button',
          title: T.entryHint,
          'aria-label': T.entryHint,
          'aria-expanded': open,
          style,
          onMouseEnter: () => setHover(true),
          onMouseLeave: () => setHover(false),
          onClick: () => store.set({ open: !store.open }),
        },
        h(DialIcon, null),
        wide ? h('span', { style: { flex: '0 0 auto' } }, T.label) : null,
        wide && draft ? h('span', { style: S.dot(active) }) : null,
      );
    }

    // ------------------------------------------------------ 抽屉面板
    function Controls({ draft, snap }) {
      const presetChips = h(
        'div',
        null,
        h('div', { style: S.sectionTitle }, T.preset),
        h(
          'div',
          { style: S.chips },
          (snap.presets || []).map((p) =>
            h(
              'button',
              {
                key: p.id,
                type: 'button',
                title: p.tagline,
                style: S.chip(draft.preset === p.id),
                onClick: () => send({ preset: p.id }),
              },
              p.zh,
            ),
          ),
        ),
      );

      const imitation = h(
        'div',
        null,
        h(
          'div',
          { style: { ...S.sectionTitle, display: 'flex', alignItems: 'center', gap: '10px' } },
          h('span', { style: { letterSpacing: '.06em' } }, T.imitate),
          h(
            'label',
            {
              style: {
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
                letterSpacing: 0,
                textTransform: 'none',
                cursor: 'pointer',
                color: 'inherit',
              },
            },
            h('input', {
              type: 'checkbox',
              checked: Boolean(draft.imitate),
              style: { accentColor: 'var(--dsw-alias-brand-primary, #4d6bfe)' },
              onChange: (event) => send({ imitate: event.target.checked }, { ...draft, imitate: event.target.checked }),
            }),
            h('span', null, T.imitateOn),
          ),
          h('div', { style: { flex: '1 1 auto' } }),
          h('span', { style: { letterSpacing: 0, textTransform: 'none' } }, `${(draft.sampleText || '').length} 字`),
          draft.sampleText
            ? h(
                'button',
                {
                  type: 'button',
                  style: { ...S.link, letterSpacing: 0, textTransform: 'none' },
                  onClick: () => send({ sampleText: '', imitate: false }, { ...draft, sampleText: '', imitate: false }),
                },
                T.clear,
              )
            : null,
        ),
        h('textarea', {
          style: { ...S.textarea, minHeight: '92px' },
          value: draft.sampleText || '',
          placeholder: T.samplePlaceholder,
          onChange: (event) => {
            const value = event.target.value;
            send({ sampleText: value }, { ...draft, sampleText: value });
          },
        }),
      );

      const dials = h(
        'div',
        null,
        h('div', { style: S.sectionTitle }, T.dials),
        DIAL_ORDER.map((id) => {
          const meta = (snap.dials || {})[id];
          if (!meta) return null;
          const value = draft.dials[id];
          return h(
            'div',
            { key: id, style: S.dialRow },
            h(
              'div',
              { style: S.dialHead },
              h('span', { style: S.dialName }, meta.zh),
              h('span', { style: S.dialValue }, `${value}/5`),
            ),
            h('input', {
              type: 'range',
              min: 1,
              max: 5,
              step: 1,
              value,
              style: S.range,
              'aria-label': meta.zh,
              onChange: (event) => {
                const next = Number(event.target.value);
                send({ dials: { [id]: next } }, { ...draft, dials: { ...draft.dials, [id]: next } });
              },
            }),
            h('div', { style: S.hint }, h('span', null, meta.low), h('span', null, meta.high)),
          );
        }),
      );

      const flags = h(
        'div',
        null,
        h('div', { style: S.sectionTitle }, T.flags),
        h(
          'div',
          { style: S.chips },
          FLAG_ORDER.map((id) => {
            const meta = (snap.flags || {})[id];
            if (!meta) return null;
            const on = Boolean(draft.flags[id]);
            return h(
              'button',
              {
                key: id,
                type: 'button',
                title: meta.desc,
                style: S.chip(on),
                onClick: () => send({ flags: { [id]: !on } }, { ...draft, flags: { ...draft.flags, [id]: !on } }),
              },
              meta.zh,
            );
          }),
        ),
      );

      const extra = h(
        'div',
        null,
        h('div', { style: S.sectionTitle }, T.extra),
        h('textarea', {
          style: S.textarea,
          value: draft.extra || '',
          placeholder: T.placeholder,
          onChange: (event) => {
            const value = event.target.value;
            send({ extra: value }, { ...draft, extra: value });
          },
        }),
      );

      return h(React.Fragment, null, presetChips, imitation, dials, flags, extra);
    }

    function Drawer() {
      const { draft, snap, open, error, bar } = useStore();
      const [showPreview, setShowPreview] = React.useState(false);

      React.useEffect(() => {
        if (!open) return undefined;
        const onKey = (event) => {
          if (event.key === 'Escape') store.set({ open: false });
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
      }, [open]);

      if (!open) return null;

      const head = h(
        'div',
        { style: S.drawerHead },
        h(DialIcon, { size: 18 }),
        h('div', null, h('div', { style: S.title }, T.label), draft ? h('div', { style: S.sub }, '文风旋钮') : null),
        h('button', { type: 'button', style: S.x, title: T.close, 'aria-label': T.close, onClick: () => store.set({ open: false }) }, '×'),
      );

      if (!draft || !snap) {
        return h(
          React.Fragment,
          null,
          h('div', { style: S.backdrop, onClick: () => store.set({ open: false }) }),
          h('aside', { style: S.drawer, role: 'dialog', 'aria-label': T.entryHint }, head, h('div', { style: S.body }, h('div', { style: S.sub }, T.loading))),
        );
      }

      const body = h(
        'div',
        { style: S.body },
        h(
          'label',
          { style: S.switchRow },
          h('input', {
            type: 'checkbox',
            checked: Boolean(draft.active),
            style: { accentColor: 'var(--dsw-alias-brand-primary, #4d6bfe)' },
            onChange: (event) => send({ active: event.target.checked }, { ...draft, active: event.target.checked }),
          }),
          h('span', null, T.enabled),
        ),
        h(
          'label',
          { style: S.switchRow },
          h('input', {
            type: 'checkbox',
            checked: Boolean(bar),
            style: { accentColor: 'var(--dsw-alias-brand-primary, #4d6bfe)' },
            onChange: (event) => setBar(event.target.checked),
          }),
          h('span', null, T.bar),
        ),
        h(Controls, { draft, snap }),
        h(
          'div',
          { style: { display: 'flex', alignItems: 'center', gap: '10px' } },
          h(
            'button',
            { type: 'button', style: S.link, onClick: () => setShowPreview((v) => !v) },
            `${showPreview ? '▴' : '▾'} ${T.preview}`,
          ),
          h('div', { style: { flex: '1 1 auto' } }),
          h('button', { type: 'button', style: S.link, onClick: () => send({ preset: 'none', extra: '', active: true }) }, T.reset),
        ),
        showPreview ? h('div', { style: S.preview }, snap.directive || '') : null,
        error ? h('div', { style: S.error }, error) : null,
      );

      return h(
        React.Fragment,
        null,
        h('div', { style: S.backdrop, onClick: () => store.set({ open: false }) }),
        h('aside', { style: S.drawer, role: 'dialog', 'aria-modal': 'true', 'aria-label': T.entryHint }, head, body),
      );
    }

    // -------------------------------------------- 可选的输入框下方快捷条
    function ComposerBar() {
      const { draft, snap, bar, open } = useStore();
      const [hover, setHover] = React.useState(false);
      if (!bar) return null;
      const presetZh = draft && snap ? (snap.presets || []).find((p) => p.id === draft.preset) : null;
      const text = !draft ? T.loading : presetZh ? presetZh.zh : draft.preset;
      const suffix = draft && draft.imitate && (draft.sampleText || '').trim() !== '' ? '·模仿中' : '';
      return h(
        'div',
        { style: { display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12.5px', color: 'var(--dsw-alias-label-secondary, #6b7280)' } },
        h(
          'button',
          {
            type: 'button',
            title: T.entryHint,
            onClick: () => store.set({ open: true }),
            onMouseEnter: () => setHover(true),
            onMouseLeave: () => setHover(false),
            style: {
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '2px 9px',
              border: '1px solid var(--dsw-alias-border-l1, rgba(127,127,127,0.24))',
              borderRadius: '999px',
              background: hover ? 'var(--dsw-alias-bg-layer-2, rgba(127,127,127,0.14))' : 'transparent',
              color: 'inherit',
              font: 'inherit',
              cursor: 'pointer',
            },
          },
          h(DialIcon, { size: 13 }),
          h('span', null, `${T.label}·${text}${suffix}`),
          h('span', { style: { opacity: 0.6 } }, open ? '▴' : '▾'),
        ),
      );
    }

    function apply(ctx) {
      ctx.slots.inject('shell.overlay', () =>
        ctx.slots.register({ name: 'shell.overlay', id: 'style-dial-panel', order: 40 }, Drawer),
      );
      ctx.slots.inject('sidebar.footer.action', () =>
        ctx.slots.register({ name: 'sidebar.footer.action', id: 'style-dial-entry', order: 20 }, SidebarEntry),
      );
      ctx.slots.inject('conversation.composer.dock', () =>
        ctx.slots.register({ name: 'conversation.composer.dock', id: 'style-dial', order: 5, label: T.label }, ComposerBar),
      );
    }

    return { inject: ['slots'], apply };
  },
});

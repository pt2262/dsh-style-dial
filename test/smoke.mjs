// 纯函数自测：状态收敛、体裁切换、提示词渲染。不依赖 DSH 运行时。
import assert from 'node:assert/strict';
import { PRESETS, normalize, mergePatch, renderDirective, brief, presetList } from '../lib/style.js';

// 1. 空输入收敛成默认状态
const base = normalize({});
assert.equal(base.preset, 'none');
assert.equal(base.active, true);
assert.equal(Object.keys(base.dials).length, 6);
assert.equal(Object.keys(base.flags).length, 6);

// 2. 非法值被夹住 / 非法体裁退回默认
const clamped = normalize({ preset: '不存在的体裁', dials: { formal: 99, rhythm: -3 } });
assert.equal(clamped.preset, 'none');
assert.equal(clamped.dials.formal, 5);
assert.equal(clamped.dials.rhythm, 1);

// 3. 切体裁会带上该体裁的旋钮与开关
const wechat = mergePatch(base, { preset: 'wechat' });
assert.equal(wechat.preset, 'wechat');
assert.equal(wechat.dials.formal, PRESETS.wechat.dials.formal);
assert.equal(wechat.dials.rhythm, PRESETS.wechat.dials.rhythm);
assert.equal(wechat.flags.headings, true);

// 4. 只改一个旋钮，不动其它字段
const tweaked = mergePatch(wechat, { dials: { formal: 5 } });
assert.equal(tweaked.dials.formal, 5);
assert.equal(tweaked.dials.rhythm, wechat.dials.rhythm);
assert.equal(tweaked.preset, 'wechat');

// 5. 渲染出关键小节
const text = renderDirective(tweaked);
for (const marker of ['文风设定', '体裁：公众号推文', '语言旋钮', '写法规则', '边界']) {
  assert.ok(text.includes(marker), `缺少「${marker}」`);
}
assert.ok(text.includes('正式度 5/5'), '旋钮取值没有出现在提示词里');
assert.ok(text.includes('禁用模板过渡词'), '去 AI 味规则缺失');

// 6. 关掉总开关只剩一行中性说明，且不为空
const off = renderDirective({ ...tweaked, active: false });
assert.equal(off, '文风旋钮未启用：按你惯常的风格与结构写作。');

// 7. 补充要求会被原样并入
const withExtra = mergePatch(tweaked, { extra: '不要用第一人称。' });
assert.ok(renderDirective(withExtra).includes('不要用第一人称。'));

// 8. 十个体裁预设齐全
assert.equal(presetList().length, 11);
for (const id of ['none', 'wechat', 'zhihu', 'xhs', 'news', 'academic', 'official', 'speech', 'essay', 'tech', 'sharp']) {
  assert.ok(PRESETS[id], `缺少预设 ${id}`);
  assert.ok(renderDirective(mergePatch(base, { preset: id })).length > 100, `预设 ${id} 渲染为空`);
}

// 9. brief 摘要可读
assert.ok(brief(wechat).includes('公众号推文'));

console.log('ok: 9 组断言全部通过');

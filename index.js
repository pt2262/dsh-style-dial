// dsh-style-dial · Host 端
// 职责：文风状态持久化、注入系统提示词、暴露 HTTP 路由给输入框面板、注册 writing_style 工具。

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import {
  DIAL_IDS,
  DIALS,
  FLAGS,
  DEFAULT_STATE,
  brief,
  mergePatch,
  normalize,
  presetList,
  renderDirective,
} from './lib/style.js';

export const name = 'dsh-style-dial';
export const inject = ['webServer', 'tools', 'systemPrompt'];

export const ROUTE = '/api/dsh-style-dial';
const MAX_BODY = 64 * 1024;

function home() {
  return process.env.DSH_HOME || path.join(os.homedir(), '.dsh');
}

function stateFile() {
  return path.join(home(), 'style-dial', 'state.json');
}

function readState() {
  try {
    return normalize(JSON.parse(fs.readFileSync(stateFile(), 'utf8')));
  } catch {
    return normalize(DEFAULT_STATE);
  }
}

function writeState(next) {
  const file = stateFile();
  const tmp = `${file}.${process.pid}.tmp`;
  try {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(tmp, `${JSON.stringify(next, null, 2)}\n`, 'utf8');
    fs.renameSync(tmp, file);
    return true;
  } catch {
    try {
      fs.unlinkSync(tmp);
    } catch {
      /* nothing to clean */
    }
    return false;
  }
}

function readBody(req) {
  return new Promise((resolve) => {
    const chunks = [];
    let size = 0;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY) {
        req.destroy();
        resolve({});
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      const text = Buffer.concat(chunks).toString('utf8').trim();
      if (text === '') {
        resolve({});
        return;
      }
      try {
        const parsed = JSON.parse(text);
        resolve(parsed !== null && typeof parsed === 'object' ? parsed : {});
      } catch {
        resolve({});
      }
    });
    req.on('error', () => resolve({}));
  });
}

function snapshot(state, persisted) {
  return {
    ok: true,
    state,
    presets: presetList(),
    dials: DIALS,
    flags: FLAGS,
    directive: renderDirective(state),
    persisted,
  };
}

export function writingStyleTool(getState, setState) {
  const numberOrUndefined = (value) => (typeof value === 'number' ? value : undefined);
  return {
    name: 'writing_style',
    description:
      '读取或切换「文风旋钮」的当前设定。用户可以在输入框下方的面板里点选，也可以用这个工具在对话中调整。' +
      '切换后从下一条回复开始生效。体裁有 wechat(公众号) / zhihu(知乎) / xhs(小红书) / news(新闻通稿) / academic(学术论文) / ' +
      'official(公文总结) / speech(演讲稿) / essay(散文随笔) / tech(技术博客) / sharp(锐评) / none(无体裁约束)。' +
      '旋钮 id：formal(正式度) concise(信息密度) emotion(情绪浓度) vivid(画面感) rhythm(句子节奏) person(人称距离)，取值 1–5。' +
      '开关 id：antiSlop(去AI味) hook(开头钩子) headings(小标题) lists(允许列表) bold(关键句加粗) cta(结尾收一句)。',
    parameters: {
      type: 'object',
      additionalProperties: false,
      properties: {
        action: {
          type: 'string',
          enum: ['get', 'set', 'presets'],
          description: 'get=读当前设定；set=修改；presets=列出全部体裁预设。',
        },
        preset: { type: 'string', description: '体裁预设 id，例如 wechat。' },
        dials: {
          type: 'object',
          additionalProperties: false,
          description: '要修改的旋钮，缺省字段保持不变。',
          properties: Object.fromEntries(
            DIAL_IDS.map((id) => [id, { type: 'integer', minimum: 1, maximum: 5, description: DIALS[id].zh }]),
          ),
        },
        flags: {
          type: 'object',
          additionalProperties: false,
          description: '要修改的开关。',
          properties: Object.fromEntries(Object.keys(FLAGS).map((id) => [id, { type: 'boolean', description: FLAGS[id].zh }])),
        },
        extra: { type: 'string', description: '追加的自然语言要求，例如「不要用第一人称，多用短句」。' },
        active: { type: 'boolean', description: '总开关：false 表示这次不套用文风设定。' },
        imitate: { type: 'boolean', description: '是否启用文风模仿（需要先给 sample）。' },
        sample: { type: 'string', description: '要模仿的样本原文（别人的文字）。只学写法，不照抄内容。' },
      },
      required: ['action'],
    },
    output: {
      schema: {
        type: 'object',
        additionalProperties: true,
        required: ['ok', 'message'],
        properties: {
          ok: { type: 'boolean' },
          message: { type: 'string' },
          directive: { type: 'string' },
        },
      },
      render: (_args, value) => [{ type: 'text', text: String(value?.message ?? '') }],
    },
    async execute(args) {
      const action = String(args?.action ?? 'get');
      if (action === 'presets') {
        const list = presetList().map((p) => `- ${p.id}：${p.zh}（${p.tagline}）`);
        return { ok: true, message: `可用体裁：\n${list.join('\n')}` };
      }
      if (action === 'set') {
        const patch = {
          preset: args?.preset,
          dials: args?.dials && typeof args.dials === 'object'
            ? Object.fromEntries(Object.entries(args.dials).filter(([, v]) => numberOrUndefined(v) !== undefined))
            : undefined,
          flags: args?.flags && typeof args.flags === 'object' ? args.flags : undefined,
          extra: typeof args?.extra === 'string' ? args.extra : undefined,
          active: typeof args?.active === 'boolean' ? args.active : undefined,
          imitate: typeof args?.imitate === 'boolean' ? args.imitate : undefined,
          sampleText: typeof args?.sample === 'string' ? args.sample : undefined,
        };
        // 给了样本但没明说开关，就默认打开模仿。
        if (typeof args?.sample === 'string' && args.sample.trim() !== '' && typeof args?.imitate !== 'boolean') {
          patch.imitate = true;
        }
        const next = mergePatch(getState(), patch);
        const persisted = setState(next);
        const followUp = next.active
          ? '已生效，下一条回复就按这个文风写。'
          : '文风约束已关闭，下一条回复回到默认风格。';
        return {
          ok: true,
          directive: renderDirective(next),
          message: `${followUp}\n当前设定：\n${brief(next)}${persisted ? '' : '\n（注意：状态文件写入失败，本次设定只在内存里有效，重启 DSH 后会丢失。）'}`,
        };
      }
      const current = getState();
      return {
        ok: true,
        directive: renderDirective(current),
        message: `当前设定：\n${brief(current)}\n\n注入给模型的文字：\n${renderDirective(current)}`,
      };
    },
  };
}

export function apply(ctx) {
  let state = readState();
  const getState = () => state;
  const setState = (next) => {
    state = normalize(next);
    return writeState(state);
  };

  ctx.effect(
    () =>
      ctx.systemPrompt.section({
        name: 'writing-style',
        order: 178,
        text: () => renderDirective(getState()),
      }),
    'dsh-style-dial: prompt section',
  );

  ctx.effect(() => ctx.tools.register(writingStyleTool(getState, setState)), 'dsh-style-dial: writing_style');

  ctx.effect(
    () =>
      ctx.webServer.register({
        kind: 'exact',
        path: ROUTE,
        handler: async (req, res) => {
          const send = (status, body) => {
            res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
            res.end(JSON.stringify(body));
          };
          try {
            if (req.method === 'GET') {
              send(200, snapshot(getState(), true));
              return;
            }
            if (req.method === 'POST') {
              const patch = await readBody(req);
              const persisted = setState(mergePatch(getState(), patch));
              send(200, snapshot(getState(), persisted));
              return;
            }
            send(405, { ok: false, error: 'method-not-allowed' });
          } catch (error) {
            send(500, { ok: false, error: String(error?.message ?? error) });
          }
        },
      }),
    'dsh-style-dial: http route',
  );
}

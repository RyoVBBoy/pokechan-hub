"""サーバー（Cloudflare Worker）の組み立て： worker/src/ ＋ サイトの計算部分 → worker/dist/worker.js

サイト（src/js）から、選出の計算に使う関数とデータをそのまま取り出して埋め込む。
サイトの計算を直せば、サーバーの計算も自動で同じになる。
使い方: python3 worker/build.py
"""
import json, os, re

W = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(W)
SRC = os.path.join(W, 'src')
order = json.load(open(os.path.join(ROOT, 'src/js/order.json'), encoding='utf-8'))
s = ''.join(open(os.path.join(ROOT, 'src/js', f), encoding='utf-8').read() for f in order)

# 取り込む関数・定数（この順に並べる）
NAMES = ('PICK LEADN FMTDIR stgM natM calcStats mvObj PROT ABSORB PINCH SKIN WSET WSPD ABIMPL ITEMN ITEMT CH_ITEMS RES_BERRY STI nrm rnd wpick '
         'LF_BIND LF_CHOICE_OK LF_KEY lfId lfAtk lfDrain lfReq liveFit chooseSet buildSet digest MDK mkey WT wtOf MCHG MRECH mvTurnK MSELFKO MFIRST MFAIL MCOND MCOUNT simF varPow fixedDmg hitType '
         'WX_SUPP wxEffK MOHKO PRIO_BLOCK moveUsable SF_SEC SF_POW_ONLY sfOn sfSup MB_REP mbSeq MACC nuOffK nextUseCould pR chM apM stgV disgLoss MEGA MEGAP isStone megaOf megasOf itemFor FORM_WHY resolveForm learnBase MFL mfl REVIEWED_ALWAYS_CRIT reviewedCritical bcalc mhCount hitStep hsInit bhits hitCountDist nextUse useSeq effPri accOf wxPairOptions WX_GAIN asWeatherChoices asWithWeather withWeatherKind withWx estHit0 estHit combos asMatchMatrix analyze effSpd BATTLE_FORM mkMon hitDist dmgRolls koInfo lsOf canLearn pcNature pcLegal').split()
DATA = ['MV', 'LSD', 'ABD', 'MVK', 'ABK', 'ABN']


def stmt_end(i):
    d = 0; q = None; j = i
    while j < len(s):
        c = s[j]
        if q:
            if c == '\\': j += 2; continue
            if c == q: q = None
        elif c in '"\'`': q = c
        elif c in '([{': d += 1
        elif c in ')]}':
            d -= 1
            if d == 0 and c == '}' and s[i:i + 8] == 'function': return j + 1
        elif c == ';' and d == 0: return j + 1
        elif c == '\n' and d == 0 and s[i:i + 8] != 'function': return j
        j += 1
    raise Exception('noend')


def get(name):
    m = re.search(r'(?m)^(?:(?:const |let )?' + re.escape(name) + r'=|function ' + re.escape(name) + r'\()', s)
    if not m:
        m = re.search(r'(?:const |let |;)' + re.escape(name) + r'=', s)
        if not m: raise Exception('サイトに見つかりません: ' + name)
        st = m.start() + (1 if s[m.start()] == ';' else 0)
    else:
        st = m.start()
    t = s[st:stmt_end(st)]
    if not t.startswith(('const', 'let', 'function')): t = 'const ' + t
    return t


def obj(name, pat=None):
    m = re.search(pat or (r'const ' + name + r'=(\{.*?\});\n'), s, re.S)
    if not m: raise Exception('データが見つかりません: ' + name)
    return json.loads(m.group(1))


funcs = '\n'.join(get(n) for n in NAMES)
import hashlib, sys
sys.path.insert(0, W)
import ai_ledger
eng = {k: obj(k) for k in DATA}
eng['MVE'] = obj('MVE', r'MVE=(\{.*?\});')
# 2026/11/24：サイトは起動のときに MV（計算用）の型・威力・命中・分類・優先度・対象を MVU（チャンピオンズの値）で上書きしている（18-import.js）。
# サーバーも同じにする（前はサーバーだけ きりさく 70・スターアサルト 150 など古い値で計算していた）
for k, u in obj('MVU').items():
    m = eng['MV'].get(k)
    if not m or u[2] is None: continue
    m[1], m[2], m[3], m[4], m[5], m[6] = u[0], u[2], u[3], u[1], u[5], u[6]
# 技の名前（変化技も入れた全部の技。MV は攻撃技だけ）：対戦の振り返りで相手が使った「まもる」等も番号にするため
eng['MVN'] = {k: v[0] for k, v in obj('MD').items()}
sp = open(os.path.join(SRC, 'species.txt'), encoding='utf-8').read()
raw, tc = open(os.path.join(SRC, 'chart.txt'), encoding='utf-8').read().split('\n')

# ---- Game Kid/s AI（Stage A）：根拠台帳・計算のリビジョン・計算で名前で特別扱いされるもの ----
_tcd = json.loads(tc.replace("'", '"'))
_nd = json.load(open(os.path.join(W, 'ai-field-sources.json'), encoding='utf-8'))['_names_date']
ledger = ai_ledger.build(s, {**eng, 'MD': obj('MD')}, _tcd, _nd)
# 計算に使う species.txt の種族値・タイプが、台帳（サイトの RAWDATA）と同じか
_spx = {int(l.split(',')[0]): l.split(',') for l in sp.strip().split('\n')}
_chk = 0
for r in ledger['recs']:
    if r['kind'] != 'species' or r['field'] not in ('types', 'stats'): continue
    row = _spx.get(int(r['entityId'][3:]))
    if row is None:
        if int(r['entityId'][3:]) < 10000: raise Exception('AI台帳: species.txt にありません ' + r['entityId'])
        continue   # メガの姿は species.txt ではなく MEGAP（サイトと同じもの）を計算に使う
    v = [_tcd[c] for c in row[2]] if r['field'] == 'types' else [int(x) for x in row[3:9]]
    if v != r['typedValue']: raise Exception('AI台帳: species.txt とサイトのデータが違います ' + r['evidenceId'])
    _chk += 1
CALC_FN = ('mkMon REVIEWED_ALWAYS_CRIT reviewedCritical bcalc bhits hitDist mhCount varPow fixedDmg hitType dmgRolls koInfo ABSORB PINCH SKIN WSET WSPD ABIMPL BATTLE_FORM MCHG MRECH MSELFKO MFIRST MFAIL MCOND MCOUNT disgLoss stgV apM chM pR').split()
calc_src = '\n'.join(get(n) for n in CALC_FN)
engine_rev = 'e' + hashlib.sha256(calc_src.encode()).hexdigest()[:12]
special = sorted(set(re.findall(r"['\"]([a-z][a-z0-9-]{2,30})['\"]", calc_src)) | set(re.findall(r"(?<![\w'\"-])([a-z][a-z0-9-]{2,30})(?=\s*:)", calc_src)))
_ai = open(os.path.join(SRC, 'ai.js'), encoding='utf-8').read()
# B1：確かめたレギュレーションの記録（公式の資料のアドレス・期間・形式）。形が違えば組み立てを止める
_rs = json.load(open(os.environ.get('AI_RULESETS_FILE') or os.path.join(W, 'ai-rulesets.json'), encoding='utf-8'))
_OFF = ('pokemonchampions.jp', 'pokemonchampions.com', 'pokemon.co.jp', 'pokemon.com', 'nintendo.co.jp', 'nintendo.com', 'pokemon-home.com')
if not isinstance(_rs, list): raise Exception('AI: ai-rulesets.json は配列')
for r in _rs:
    for k in ('id', 'game', 'formats', 'start', 'end', 'officialUrl', 'checkedAt', 'seasons', 'legalComplete'):
        if k not in r: raise Exception('AI: ruleset に ' + k + ' がありません: ' + json.dumps(r, ensure_ascii=False))
    h = re.match(r'^https://([^/]+)/', r['officialUrl'])
    if not h or not any(h.group(1) == d or h.group(1).endswith('.' + d) for d in _OFF): raise Exception('AI: ruleset の officialUrl が公式のアドレスではありません: ' + r['officialUrl'])
    # 期間は時差つきの時刻（例 2026-12-02T11:00:00+09:00）。開始を含み終了を含まない
    _iso = r'^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:\d{2})$'
    if not re.match(_iso, r['start']) or not re.match(_iso, r['end']): raise Exception('AI: ruleset の start/end は時差つきの時刻で: ' + r['id'])
    from datetime import datetime
    _s, _e = datetime.fromisoformat(r['start'].replace('Z', '+00:00')), datetime.fromisoformat(r['end'].replace('Z', '+00:00'))
    if not _s < _e: raise Exception('AI: ruleset の start が end より前ではありません: ' + r['id'])
    r['_s'], r['_e'] = _s, _e
    if not r['formats'] or any(f not in ('single', 'double') for f in r['formats']): raise Exception('AI: ruleset の形式が違います')
    if r['legalComplete'] is True and not (isinstance(r.get('legal'), list) and r['legal'] and all(isinstance(n, int) for n in r['legal'])): raise Exception('AI: legalComplete なら legal（番号の一覧）が要ります: ' + r['id'])
for i, a in enumerate(_rs):
    for b in _rs[i + 1:]:
        if a['game'] == b['game'] and set(a['formats']) & set(b['formats']) and a['_s'] < b['_e'] and b['_s'] < a['_e']: raise Exception('AI: ruleset の期間が重なっています: ' + a['id'] + ' ' + b['id'])
for r in _rs: r.pop('_s'); r.pop('_e')
if os.environ.get('AI_RULESETS_CHECK_ONLY'):
    print('AI rulesets OK', len(_rs)); raise SystemExit(0)
_ai = open(os.path.join(SRC, 'ai_fair.js'), encoding='utf-8').read() + '\n' + open(os.path.join(SRC, 'ai_b1.js'), encoding='utf-8').read().replace('__AI_RULESETS__', json.dumps(_rs, ensure_ascii=False, separators=(',', ':'))) + '\n' + _ai
_ok = re.search(r'AI_CALC_ABILITY_OK=new Set\(\[(.*?)\]\)', _ai, re.S).group(1)
_okk = re.findall(r"'([a-z-]+)'", _ok)
_bad = [k for k in _okk if k in special or k not in eng['ABN']]
if _bad: raise Exception('AI: 計算に影響する／存在しない特性が許可表にあります: ' + ' '.join(_bad))
_ai = (_ai.replace('__AI_LEDGER__', json.dumps(ai_ledger.compact(ledger), ensure_ascii=False, separators=(',', ':')))
       .replace('__AI_ENGINE_REV__', engine_rev).replace('__AI_CALC_SPECIAL__', json.dumps(special)))
code = open(os.path.join(SRC, 'worker_src.js'), encoding='utf-8').read()
# サーバーの API の段階。サイトが要る段階（tools/build.mjs の API_MIN）以上でないと、公開の確かめで止める
API_LEVEL = 3
cfgp = os.path.join(ROOT, 'config/public.json')
cfg = json.load(open(cfgp, encoding='utf-8')) if os.path.exists(cfgp) else {}
# 組み立ての種類（2026/12/02 最終点検 4）：WORKER_TARGET=preview は試し公開用。本番の config/public.json は読まず、試し用の Firebase の projectId（PREVIEW_FIREBASE_PROJECT_ID）だけを入れる。
# 試し用の Worker は、外への通信（AI・通知・お知らせなど）を組み立ての段階で止め、本番のサイトの入口を許さない（worker_src.js・replay.js・push.js・auth.js の PREVIEW）。出力先は WORKER_OUT で変えられる
TARGET = os.environ.get('WORKER_TARGET', 'production')
if TARGET not in ('production', 'preview'): raise Exception('WORKER_TARGET は production か preview です: ' + TARGET)
OUT = os.path.join(ROOT, os.environ['WORKER_OUT']) if os.environ.get('WORKER_OUT') else os.path.join(W, 'dist')
prod_pid = ((cfg.get('firebase') or {}).get('projectId') or '').strip()
if TARGET == 'preview':
    fb_pid = os.environ.get('PREVIEW_FIREBASE_PROJECT_ID', '').strip()
    if not re.fullmatch(r'[a-z0-9-]{1,32}-preview', fb_pid): raise Exception('試し公開：PREVIEW_FIREBASE_PROJECT_ID は「〜-preview」の形で必要です')
    if fb_pid == prod_pid or fb_pid == 'pokechan-hub': raise Exception('試し公開：Firebase の projectId が本番と同じです')
else:
    fb_pid = prod_pid
if not re.fullmatch(r'[a-z0-9-]{0,40}', fb_pid): raise Exception('config/public.json の projectId の形が正しくありません')
PRELUDE = ("const WORKER_TARGET='preview',PREVIEW=true;\n"
  "/* 試し公開：外への通信は、ログインの公開鍵（Google）と公開の集計データ（championsbattledata）の読み取り（GET）だけ。AI・通知の窓口・お知らせ・本番のサイトなどへは、組み立ての段階で出さない */\n"
  "const fetch=(i,init)=>{let u;try{u=new URL(String(i&&i.url||i))}catch(e){return Promise.reject(new Error('preview: 通信先が読めません'))}\n"
  "  const m=String((init&&init.method)||(i&&i.method)||'GET').toUpperCase();\n"
  "  if(m!=='GET'||u.protocol!=='https:'||!(u.hostname==='championsbattledata.com'||(u.hostname==='www.googleapis.com'&&u.pathname==='/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com')))return Promise.reject(new Error('preview: 外への通信は止めています（'+u.hostname+'）'));\n"
  "  return globalThis.fetch(i,init)};") if TARGET == 'preview' else "const WORKER_TARGET='production',PREVIEW=false;"
code = (code.replace('__PREVIEW_PRELUDE__', PRELUDE).replace('__COMMUNITY__', open(os.path.join(SRC, 'auth.js'), encoding='utf-8').read() + '\n' + open(os.path.join(SRC, 'community.js'), encoding='utf-8').read() + '\n' + open(os.path.join(SRC, 'social.js'), encoding='utf-8').read() + '\n' + open(os.path.join(SRC, 'dm.js'), encoding='utf-8').read() + '\n' + open(os.path.join(SRC, 'push.js'), encoding='utf-8').read() + '\n' + open(os.path.join(SRC, 'media.js'), encoding='utf-8').read() + '\n' + open(os.path.join(SRC, 'ladder.js'), encoding='utf-8').read() + '\n' + open(os.path.join(SRC, 'collect.js'), encoding='utf-8').read() + '\n' + open(os.path.join(SRC, 'replay.js'), encoding='utf-8').read() + '\n' + open(os.path.join(SRC, 'usage.js'), encoding='utf-8').read() + '\n' + open(os.path.join(SRC, 'hits.js'), encoding='utf-8').read() + '\n' + open(os.path.join(SRC, 'news.js'), encoding='utf-8').read() + '\n' + open(os.path.join(SRC, 'contact.js'), encoding='utf-8').read() + '\n' + open(os.path.join(SRC, 'rankbot.js'), encoding='utf-8').read() + '\n' + open(os.path.join(SRC, 'tips.js'), encoding='utf-8').read() + '\n' + _ai)
        .replace('__ENGDATA__', json.dumps(eng, ensure_ascii=False, separators=(',', ':')))
        .replace('__ENGFUNCS__', funcs)
        .replace('__FIREBASE_PROJECT_ID__', fb_pid)
        .replace('__SPECIES__', sp.replace('`', '')).replace('__RAW__', raw).replace('__TC__', tc))
os.makedirs(OUT, exist_ok=True)
ai_cfg = cfg.get('ai') or {}
audit_hold = True if TARGET == 'preview' else ai_cfg.get('auditHold') is not False
code = code.replace('__AI_ADMIN_PREVIEW__', json.dumps(TARGET != 'preview' and audit_hold and ai_cfg.get('adminPreview') is True))
# G10（2026/12/02）：サーバーの版の印。公開したあと、動いているサーバーがこの版かを /api/version で確かめる（HTTP 200 だけでは版が分からない）
import hashlib
_prod = code.replace('__AI_AUDIT_HOLD__', json.dumps(audit_hold))
if f'WORKER_API={API_LEVEL}' not in _prod: raise Exception('community.js の WORKER_API と build.py の API_LEVEL が違います')
build_id = hashlib.sha256(_prod.encode('utf-8')).hexdigest()[:16]
_prod = _prod.replace('__WORKER_BUILD__', build_id)
code = code.replace('__WORKER_BUILD__', build_id)
open(os.path.join(OUT, 'build.json'), 'w', encoding='utf-8').write(json.dumps({'build': build_id, 'api': API_LEVEL}))
open(os.path.join(OUT, 'worker.js'), 'w', encoding='utf-8').write(_prod)
# テスト用：同じ中身に、AI の内部の関数を取り出す口を付けたもの（公開しない）
if TARGET != 'preview':   # 試し公開の組み立てには、AI の止めを外したテスト用の版を作らない
    open(os.path.join(OUT, 'worker_test.js'), 'w', encoding='utf-8').write(code.replace('__AI_AUDIT_HOLD__', 'false') + '\nexport const __ai={aiLedger,aiLedgerFrom,aiMakeAdapter,aiNorm,aiRoles,aiFindEntities,aiCalc,aiCalcCheck,aiUsage,mediaGoneRetry,acctDelResume,socialCleanup,gemTextForTest:gemText,aiCheckPlan,aiVerify,aiCompose,aiReserve,aiFinish,aiSettle,aiPurge,aiForgetUser,aiHmac,aiDay,aiMonth,aiResets,aiCfg,AI_ADAPTERS,AI_PROVIDERS,MockProvider,aiComposeB1,aiPublicTeams,aiFairPlay,aiFpNext,ladderInit,ladderSig,MDK,MVN,megaOf,isStone,aiRuleset,AI_RULESETS,OpenAIProvider,aiOpenAICall,aiRedact,aiConvLoad,aiConvSave,aiHalt,aiHalted,aiBreaker,aiProviderFor,aiB1Constraints,aiTeamStyles,aiReserveMore,aiCost,aiPrice,AI_LIMITS,AI_OPENAI_URL,AI_PROMPT_VERSION,AI_ENGINE_REV,AI_CALC_SPECIAL,AI_CALC_ABILITY_OK,byNo,mkMon,dmgRolls,koInfo,reviewedCritical,REVIEWED_ALWAYS_CRIT};\n')
open(os.path.join(OUT, 'ai_meta.json'), 'w', encoding='utf-8').write(json.dumps({'dataRevision': ledger['dataRevision'], 'engineRevision': engine_rev, 'records': len(ledger['recs']), 'entities': len(ledger['ents']), 'special': len(special), 'specialList': special}, ensure_ascii=False))
print('AI ledger', len(ledger['recs']), 'records', ledger['dataRevision'], engine_rev)
# dist の中の .js を ES モジュールとして扱う（テストで読み込むため）
open(os.path.join(OUT, 'package.json'), 'w').write('{"type":"module"}\n')
print('worker', len(code.encode()) // 1024, 'KB')

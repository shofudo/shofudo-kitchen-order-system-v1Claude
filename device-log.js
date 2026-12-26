// 通信の記録（原因を調べるためのもの。ホール画面と厨房画面の共通部品）
//
// ・この端末の中（localStorage）だけに残す。どこにも送信しない
// ・最新200件まで。古いものから消える
// ・ログインの鍵、端末ID、注文内容は記録しない（呼び出す側でも渡さないこと）
// ・画面下の「端末ID」を押すと一覧を見られる

const LOG_KEY = 'connectionLog';
const LOG_MAX = 200;
const VIEWER_ID = 'connection-log-viewer';

let pageName = '';

function loadLog() {
    try {
        const saved = JSON.parse(localStorage.getItem(LOG_KEY));
        return Array.isArray(saved) ? saved : [];
    } catch (error) {
        return [];
    }
}

/** 1件記録する。記録に失敗しても、注文の処理は止めない */
export function addLog(text) {
    try {
        const log = loadLog();
        log.push({ time: Date.now(), page: pageName, text });
        localStorage.setItem(LOG_KEY, JSON.stringify(log.slice(-LOG_MAX)));
    } catch (error) {
        console.warn('[記録] 保存できませんでした', error);
    }
}

/**
 * 記録を始める。
 * @param {string} name 画面の名前（「ホール」「厨房」）
 */
export function startDeviceLog(name) {
    pageName = name;
    addLog('画面を開いた');
    document.addEventListener('visibilitychange', () => {
        addLog(document.visibilityState === 'visible' ? '画面が表示された' : '画面が非表示になった');
    });
    window.addEventListener('online', () => addLog('端末のネット接続が戻った'));
    window.addEventListener('offline', () => addLog('端末のネット接続が切れた'));

    const label = document.getElementById('device-uid-label');
    if (label) {
        label.style.cursor = 'pointer';
        label.addEventListener('click', showLogViewer);
    }
}

let lastConnected = null;
/** .info/connected の値を受け取り、変わったときだけ記録する */
export function logConnection(connected) {
    if (connected === lastConnected) return;
    // 画面を開いた直後の「まだつながっていない」は切断ではないので記録しない
    if (connected) {
        addLog(lastConnected === null ? '接続した' : '再接続した');
    } else if (lastConnected === true) {
        addLog('切断した');
    }
    if (connected || lastConnected !== null) lastConnected = connected;
}

function formatTime(time) {
    const d = new Date(time);
    const two = (n) => String(n).padStart(2, '0');
    return `${d.getMonth() + 1}/${d.getDate()} ${two(d.getHours())}:${two(d.getMinutes())}:${two(d.getSeconds())}`;
}

function showLogViewer() {
    document.getElementById(VIEWER_ID)?.remove();
    const viewer = document.createElement('div');
    viewer.id = VIEWER_ID;
    viewer.style.cssText = 'position: fixed; inset: 0; z-index: 100001; background: #fff; color: #222; padding: 16px; display: flex; flex-direction: column; font-family: "Hiragino Sans", "Meiryo", sans-serif;';

    const head = document.createElement('div');
    head.style.cssText = 'display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px; font-size: 18px; font-weight: bold;';
    const title = document.createElement('span');
    title.textContent = '通信の記録（新しい順・最新200件）';
    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.textContent = '✕ 閉じる';
    closeBtn.style.cssText = 'padding: 12px 20px; font-size: 16px; font-weight: bold; border: none; border-radius: 8px; background: #455a64; color: #fff;';
    closeBtn.addEventListener('click', () => viewer.remove());
    head.append(title, closeBtn);

    // 端末IDは、ここからも選択してコピーできるようにする（記録には残さない）
    const uidLine = document.createElement('div');
    uidLine.textContent = document.getElementById('device-uid-label')?.textContent || '';
    uidLine.style.cssText = 'margin-bottom: 10px; font-size: 14px; word-break: break-all; user-select: text; -webkit-user-select: text;';

    const list = document.createElement('div');
    list.style.cssText = 'flex: 1; overflow-y: auto; font-size: 14px; line-height: 1.8; border-top: 1px solid #ccc; user-select: text; -webkit-user-select: text;';
    const log = loadLog().reverse();
    if (log.length === 0) list.textContent = '記録はまだありません';
    log.forEach((item) => {
        const row = document.createElement('div');
        row.textContent = `${formatTime(item.time)}　[${item.page}] ${item.text}`;
        list.appendChild(row);
    });

    viewer.append(head, uidLine, list);
    document.body.appendChild(viewer);
}

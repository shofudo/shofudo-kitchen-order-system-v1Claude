// 端末認証（自動の匿名ログイン ＋ 許可端末の名簿チェック）
//
// 流れ：
//   1. ログイン状態を確認する
//   2. 未ログインなら、裏で自動的に匿名ログインする（画面にログイン操作は出さない）
//   3. ログインできたら、名簿 allowedDevices/{自分のuid} を読む
//   4. true なら、今までどおりの処理（onReady）を開始する
//   5. それ以外なら「未登録端末」の表示を出す
//
// 移行モード（firebase-config.js の DEVICE_CHECK_STRICT = false）のときは、
// 名簿の値が null（未登録）でも「未登録」と表示しつつ、今までどおりの処理を続ける。
// ログインや名簿の確認そのものに失敗したときも、移行モードなら今までどおり続ける。
// 確認が終わらずに待ち続ける場合も、移行モードなら5秒後に今までどおりの処理を始める。

import { getAuth, signInAnonymously, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/12.6.0/firebase-auth.js";
import { ref, onValue } from "https://www.gstatic.com/firebasejs/12.6.0/firebase-database.js";
import { DEVICE_CHECK_STRICT } from "./firebase-config.js";

const NOTICE_ID = 'device-auth-notice';
const UID_LABEL_ID = 'device-uid-label';
// 移行モードで、確認が終わらなくても今までどおりの処理を始めるまでの時間
const FALLBACK_START_MS = 5000;

/**
 * 端末チェックを開始する。
 * @param {object} app       initializeApp() の戻り値
 * @param {object} database  getDatabase() の戻り値
 * @param {Function} onReady チェックを通過したときに1回だけ呼ばれる（今までどおりの処理を開始する）
 */
export function startDeviceCheck(app, database, onReady) {
    let ready = false;
    let signInRequested = false;
    let watchingUid = null;

    function proceed() {
        if (ready) return;
        ready = true;
        try {
            onReady();
        } catch (error) {
            console.error('[端末認証] 開始処理でエラーが発生しました:', error);
        }
    }

    // 移行モードでは、ログインや名簿の確認が「失敗も成功もせずに待ち続ける」場合
    // （通信が切れた状態で画面を開いたときなど）でも、一定時間で今までどおりの処理を始める
    if (!DEVICE_CHECK_STRICT) {
        setTimeout(() => {
            if (ready) return;
            console.warn('[端末認証] 確認が時間内に終わらなかったため、移行モードとして処理を始めます');
            showNotice({
                mode: 'soft',
                reason: watchingUid ? 'check' : 'login',
                uid: watchingUid || '',
                code: '時間切れ'
            });
            proceed();
        }, FALLBACK_START_MS);
    }

    // ログインの準備そのものでエラーが出た場合も、移行モードなら今までどおりの処理を始める
    try {
        startAuthAndCheck();
    } catch (error) {
        console.error('[端末認証] ログインの準備に失敗しました:', error);
        if (DEVICE_CHECK_STRICT) {
            showNotice({ mode: 'block', reason: 'login', code: error.code || error.message });
        } else {
            showNotice({ mode: 'soft', reason: 'login', code: error.code || error.message });
            proceed();
        }
    }

    function startAuthAndCheck() {
    const auth = getAuth(app);

    onAuthStateChanged(auth, (user) => {
        // 未ログイン → 自動で匿名ログイン（1回だけ試す）
        if (!user) {
            if (signInRequested) return;
            signInRequested = true;
            signInAnonymously(auth).catch((error) => {
                console.error('[端末認証] 匿名ログインに失敗しました:', error);
                if (DEVICE_CHECK_STRICT) {
                    showNotice({ mode: 'block', reason: 'login', code: error.code });
                } else {
                    showNotice({ mode: 'soft', reason: 'login', code: error.code });
                    proceed();
                }
            });
            return;
        }

        // ログイン済み → 名簿を確認（同じ端末で二重に確認しない）
        if (watchingUid === user.uid) return;
        watchingUid = user.uid;
        deviceStatus.uid = user.uid;
        setUidLabel(user.uid);
        console.log('[端末認証] この端末のID:', user.uid);

        // 名簿は「監視」する。管理者が名簿に追加した瞬間に、再読み込みなしで使えるようになる
        onValue(ref(database, `allowedDevices/${user.uid}`), (snapshot) => {
            const value = snapshot.val();
            deviceStatus.registered = (value === true);
            if (value === true) {
                hideNotice();
                proceed();
            } else if (value === null && !DEVICE_CHECK_STRICT) {
                showNotice({ mode: 'soft', reason: 'unregistered', uid: user.uid });
                proceed();
            } else {
                showNotice({ mode: 'block', reason: 'unregistered', uid: user.uid });
            }
        }, (error) => {
            console.error('[端末認証] 名簿の確認に失敗しました:', error);
            if (DEVICE_CHECK_STRICT) {
                showNotice({ mode: 'block', reason: 'check', uid: user.uid, code: error.code });
            } else {
                showNotice({ mode: 'soft', reason: 'check', uid: user.uid, code: error.code });
                proceed();
            }
        });
    });
    } // startAuthAndCheck ここまで
}

// ---------- この端末の状態（画面側から問い合わせる用） ----------

// uid：この端末のID（ログインできていなければ null）
// registered：名簿に登録済みなら true、未登録なら false、確認できていなければ null
const deviceStatus = { uid: null, registered: null };

export function getDeviceStatus() {
    return { uid: deviceStatus.uid, registered: deviceStatus.registered };
}

// ---------- 画面表示 ----------

let softNoticeDismissed = false;

function setUidLabel(uid) {
    const label = document.getElementById(UID_LABEL_ID);
    if (label) label.textContent = `端末ID: ${uid}`;
}

function hideNotice() {
    const notice = document.getElementById(NOTICE_ID);
    if (notice) notice.remove();
}

function showNotice({ mode, reason, uid = '', code = '' }) {
    if (mode === 'soft' && softNoticeDismissed) return;
    injectStyles();
    hideNotice();

    const texts = {
        unregistered: {
            title: 'この端末は未登録です',
            block: 'この端末では注文システムを使えません。下の端末IDを管理者に伝えて、登録してもらってください。登録されると、自動で使えるようになります。',
            soft: '移行期間中のため、このまま使えます。下の端末IDを管理者に伝えてください。'
        },
        login: {
            title: '端末のログインに失敗しました',
            block: '通信状態を確認して、再読み込みしてください。',
            soft: '移行期間中のため、このまま使えます。'
        },
        check: {
            title: '端末の登録状況を確認できませんでした',
            block: '通信状態を確認して、再読み込みしてください。',
            soft: '移行期間中のため、このまま使えます。'
        }
    }[reason];

    const notice = document.createElement('div');
    notice.id = NOTICE_ID;
    notice.className = mode === 'block' ? 'device-auth-block' : 'device-auth-soft';
    notice.setAttribute('role', 'alert');

    const card = document.createElement('div');
    card.className = 'device-auth-card';

    const title = document.createElement('div');
    title.className = 'device-auth-title';
    title.textContent = `⚠️ ${texts.title}`;
    card.appendChild(title);

    const message = document.createElement('div');
    message.className = 'device-auth-message';
    message.textContent = texts[mode];
    card.appendChild(message);

    if (uid) {
        const uidBox = document.createElement('div');
        uidBox.className = 'device-auth-uid';
        uidBox.textContent = uid;
        card.appendChild(uidBox);
    }

    if (code) {
        const codeLine = document.createElement('div');
        codeLine.className = 'device-auth-code';
        codeLine.textContent = `エラーコード: ${code}`;
        card.appendChild(codeLine);
    }

    const buttons = document.createElement('div');
    buttons.className = 'device-auth-buttons';

    if (uid) {
        const copyBtn = document.createElement('button');
        copyBtn.type = 'button';
        copyBtn.textContent = '📋 IDをコピー';
        copyBtn.addEventListener('click', () => {
            copyText(uid).then((ok) => {
                copyBtn.textContent = ok ? '✓ コピーしました' : 'コピーできませんでした。IDを長押しして選択してください';
                setTimeout(() => { copyBtn.textContent = '📋 IDをコピー'; }, 2000);
            });
        });
        buttons.appendChild(copyBtn);
    }

    if (mode === 'block') {
        const reloadBtn = document.createElement('button');
        reloadBtn.type = 'button';
        reloadBtn.textContent = '🔄 再読み込み';
        reloadBtn.addEventListener('click', () => location.reload());
        buttons.appendChild(reloadBtn);
    } else {
        const closeBtn = document.createElement('button');
        closeBtn.type = 'button';
        closeBtn.textContent = '✕ 閉じる';
        closeBtn.addEventListener('click', () => {
            softNoticeDismissed = true;
            hideNotice();
        });
        buttons.appendChild(closeBtn);
    }

    card.appendChild(buttons);
    notice.appendChild(card);

    // 移行モードの表示は画面の一番上に差し込む（既存のボタンの上に重ならないようにする）
    // 止める表示は画面全体を覆う
    document.body.insertBefore(notice, document.body.firstChild);
}

export function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
        return navigator.clipboard.writeText(text).then(() => true).catch(() => fallbackCopy(text));
    }
    return Promise.resolve(fallbackCopy(text));
}

function fallbackCopy(text) {
    try {
        const area = document.createElement('textarea');
        area.value = text;
        area.setAttribute('readonly', '');
        area.style.position = 'fixed';
        area.style.opacity = '0';
        document.body.appendChild(area);
        area.select();
        const ok = document.execCommand('copy');
        area.remove();
        return ok;
    } catch (error) {
        return false;
    }
}

function injectStyles() {
    if (document.getElementById('device-auth-style')) return;
    const style = document.createElement('style');
    style.id = 'device-auth-style';
    style.textContent = `
        #${NOTICE_ID}, #${NOTICE_ID} * {
            box-sizing: border-box;
            font-family: 'Hiragino Sans', 'Meiryo', sans-serif;
        }
        .device-auth-block {
            position: fixed;
            inset: 0;
            z-index: 100000;
            background: rgba(0, 0, 0, 0.85);
            display: flex;
            align-items: center;
            justify-content: center;
            padding: 20px;
        }
        .device-auth-block .device-auth-card {
            background: #fff;
            color: #222;
            border-radius: 16px;
            padding: 28px;
            max-width: 720px;
            width: 100%;
            text-align: center;
            border: 4px solid #d32f2f;
        }
        .device-auth-soft .device-auth-card {
            background: #fff3e0;
            color: #5d4037;
            border: 2px solid #ef6c00;
            border-radius: 10px;
            padding: 12px 14px;
            margin: 4px;
            text-align: center;
        }
        .device-auth-title {
            font-size: 22px;
            font-weight: bold;
            color: #d32f2f;
            margin-bottom: 8px;
        }
        .device-auth-soft .device-auth-title {
            font-size: 17px;
            color: #e65100;
        }
        .device-auth-message {
            font-size: 15px;
            line-height: 1.6;
            margin-bottom: 12px;
        }
        .device-auth-soft .device-auth-message {
            font-size: 13px;
            margin-bottom: 8px;
        }
        .device-auth-uid {
            font-family: 'Menlo', 'Consolas', monospace;
            font-size: 26px;
            font-weight: bold;
            letter-spacing: 1px;
            word-break: break-all;
            background: #f5f5f5;
            color: #000;
            border: 2px dashed #999;
            border-radius: 8px;
            padding: 12px;
            margin-bottom: 12px;
            user-select: all;
            -webkit-user-select: all;
        }
        .device-auth-soft .device-auth-uid {
            font-size: 20px;
            padding: 8px;
            margin-bottom: 8px;
        }
        .device-auth-code {
            font-size: 12px;
            color: #777;
            margin-bottom: 10px;
        }
        .device-auth-buttons {
            display: flex;
            gap: 10px;
            justify-content: center;
            flex-wrap: wrap;
        }
        .device-auth-buttons button {
            padding: 10px 20px;
            font-size: 15px;
            font-weight: bold;
            border: none;
            border-radius: 8px;
            background: #3498db;
            color: #fff;
            cursor: pointer;
        }
        .device-auth-soft .device-auth-buttons button {
            padding: 6px 14px;
            font-size: 13px;
        }
    `;
    document.head.appendChild(style);
}

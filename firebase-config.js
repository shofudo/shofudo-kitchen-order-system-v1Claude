// Firebase 接続設定（ホール画面 index.html と厨房画面 kitchen.html の共通設定）
//
// 検証用と本番用を切り替えるときは、このファイルだけを書き換えてください。
// ※ apiKey は公開しても問題のない値です（データの保護はセキュリティルールで行います）。
// ※ このファイルを書き換えたら、sw.js の CACHE_VERSION も必ず上げてください
//    （上げないと、端末に古い設定が残ったままになることがあります）。

// ===== 本番用（restaurant-order-system-8855a） =====
export const firebaseConfig = {
    apiKey: "AIzaSyAoyApbQzAlSYsM1MBDPZ68I5EaJ3M_yE8",
    authDomain: "restaurant-order-system-8855a.firebaseapp.com",
    databaseURL: "https://restaurant-order-system-8855a-default-rtdb.asia-southeast1.firebasedatabase.app",
    projectId: "restaurant-order-system-8855a",
    storageBucket: "restaurant-order-system-8855a.firebasestorage.app",
    messagingSenderId: "695114713080",
    appId: "1:695114713080:web:de13ca2e7e448e92fb380d"
};

// ===== 端末チェックの厳しさ =====
// false（移行モード）：名簿に未登録でも「未登録」と表示しつつ、今までどおり動く
// true            ：名簿に未登録なら「未登録端末」の画面を出して止める
// ※ 最終的にはデータベースのルール側で未登録端末は拒否されるので、
//    false のままでも安全上の問題はありません（表示を整えるための設定です）。
export const DEVICE_CHECK_STRICT = false;
